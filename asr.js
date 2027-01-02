#!/usr/bin/env -S gjs -m
// ASR 语音输入法 —— GJS + GTK4 + WebKitGTK 6.0
// 功能：
//   1. 多 ASR 服务管理：选择/添加/启动/停止/环境安装与卸载，CPU / 内存 / 存储统计
//   2. 录音并实时识别（录音过程中周期性把已录音频送去识别），停止后自动复制文本，可编辑后再复制
//   3. 全局快捷键 + overlay：按快捷键显示不抢焦点的浮窗（录音按钮 + 识别结果），
//      再按一次快捷键关闭并把文本注入到之前的输入框（剪贴板 + ydotool Ctrl+V）

import Adw from 'gi://Adw?version=1';
import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';
import GLib from 'gi://GLib';
import WebKit from 'gi://WebKit?version=6.0';
import System from 'system';

import { PINYIN_GROUPS } from './ui/pinyin-data.js';

// 可选依赖：Wayland layer-shell（gtk4-layer-shell）。没有这个 typelib 时退回普通 Gtk.Window
// （在 Wayland 上会抢键盘/输入法焦点），所以做成动态 import + 运行时检测。
let Gtk4LayerShell = null;
try {
  const mod = await import('gi://Gtk4LayerShell?version=1.0');
  Gtk4LayerShell = mod.default ?? mod;
} catch (e) {
  Gtk4LayerShell = null;
}

const SCRIPT_PATH = GLib.filename_from_uri(import.meta.url)[0];
const APP_DIR = GLib.path_get_dirname(SCRIPT_PATH);
const UI_URI = GLib.filename_to_uri(GLib.build_filenamev([APP_DIR, 'ui', 'index.html']), null);
const OVERLAY_URI = GLib.filename_to_uri(GLib.build_filenamev([APP_DIR, 'ui', 'overlay.html']), null);
const TEMPLATE_DIR = GLib.build_filenamev([APP_DIR, 'template']);
const CONFIG_DIR = GLib.build_filenamev([GLib.get_user_config_dir(), 'asr-app']);
const CONFIG_FILE = GLib.build_filenamev([CONFIG_DIR, 'services.json']);
const APP_DATA_DIR = GLib.build_filenamev([GLib.get_user_data_dir(), 'asr-app']);
const APP_SERVICES_DIR = GLib.build_filenamev([APP_DATA_DIR, 'services']);
const SHARED_MODELS_DIR = GLib.build_filenamev([APP_DATA_DIR, 'models']);
const BUILTIN_PLUGIN_DIR = GLib.build_filenamev([APP_DIR, 'plugins']);
const USER_PLUGIN_DIR = GLib.build_filenamev([APP_DATA_DIR, 'plugins']);
const LLM_DIR = GLib.build_filenamev([APP_DATA_DIR, 'llm']);
const LLM_COMPOSE = GLib.build_filenamev([LLM_DIR, 'docker-compose.yml']);
const LLM_CONTAINER = 'asr-llm';
const LLM_IMAGE = 'ghcr.io/ggml-org/llama.cpp:server';
const LLM_DEFAULT_PORT = 8080;
const LLM_INNER_PORT = 8080;
const LOG_FILE = GLib.build_filenamev([GLib.get_user_cache_dir(), 'asr-app', 'asr-app.log']);
const DOCKER = GLib.getenv('ASR_DOCKER') || '/usr/bin/docker';
const RECORDER = GLib.getenv('ASR_RECORDER') || 'pw-record';
const SAMPLE_RATE = 16000;
const PARTIAL_INTERVAL_MS = 1500;
const MAX_PARTIAL_SECONDS = 45;
const STATS_INTERVAL_MS = 2500;
const DISABLE_INJECT = GLib.getenv('ASR_DISABLE_INJECT') === '1';
const START_OVERLAY = GLib.getenv('ASR_START_OVERLAY') === '1' || ARGV.includes('--overlay');
const APP_ID = 'fan.tux.asr';
const CONTROL_OBJECT_PATH = '/fan/tux/asr/Control';
const CONTROL_IFACE = 'fan.tux.asr.Control';
const OVERLAY_REQUEST_FILE = GLib.build_filenamev([GLib.get_user_runtime_dir(), 'fan.tux.asr-overlay-request']);
// --hidden：开机自启 / 后台常驻，不显示主窗口，只保留快捷键（D-Bus）监听
const HIDDEN = ARGV.includes('--hidden');
const OVERLAY_TOGGLE_SH = GLib.build_filenamev([APP_DIR, 'overlay-toggle.sh']);
const SHORTCUT_SCHEMA = 'org.gnome.settings-daemon.plugins.media-keys';
const SHORTCUT_PATH = '/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings/asr-overlay/';
const SHORTCUT_KEY_SCHEMA = `org.gnome.settings-daemon.plugins.media-keys.custom-keybinding:${SHORTCUT_PATH}`;
const DEFAULT_BINDING = '<Super><Alt>a';
const AI_CONFIG_FILE = GLib.build_filenamev([CONFIG_DIR, 'ai.json']);
const TUXIM_BUS_NAME = 'fan.tux.im';
const TUXIM_OBJECT_PATH = '/fan/tux/im';
const TUXIM_IFACE = 'fan.tux.im.v1';
const TUXIM_STATUS_TIMEOUT_MS = 200;
const TUXIM_COMMIT_TIMEOUT_MS = 500;
const INJECT_METHODS = ['auto', 'ibus', 'clipboard'];
const AUTOSTART_DIR = GLib.build_filenamev([GLib.get_user_config_dir(), 'autostart']);
const AUTOSTART_FILE = GLib.build_filenamev([AUTOSTART_DIR, 'fan.tux.asr.desktop']);
const LEGACY_AUTOSTART_FILE = GLib.build_filenamev([AUTOSTART_DIR, 'local.asrapp.Asr.desktop']);
const HISTORY_FILE = GLib.build_filenamev([APP_DATA_DIR, 'history.jsonl']);
const HISTORY_LIMIT = 100;
const HISTORY_STATS_LIMIT = 30;
const DEFAULT_AI_PROMPT = '请用简洁的中文总结下面这段语音转写内容，保留关键信息，只输出总结结果。';
const DEFAULT_AI = {
  models: [
    { id: 'deepseek', name: 'DeepSeek', base_url: 'https://api.deepseek.com/v1', model: 'deepseek-chat', api_key: '' },
  ],
  activeId: 'cloud:deepseek',
  prompt: DEFAULT_AI_PROMPT,
};

function hostLabel(url) {
  try {
    const m = /^https?:\/\/([^/:]+)/.exec(String(url || ''));
    return m ? m[1] : '';
  } catch (e) {
    return '';
  }
}

function normalizeCloudModel(m, idx) {
  const baseUrl = String((m && m.base_url) || '').trim();
  const model = String((m && m.model) || '').trim();
  const name = String((m && m.name) || '').trim() || hostLabel(baseUrl) || model || `云端模型 ${idx + 1}`;
  const id = String((m && m.id) || '').trim() || `m-${idx + 1}-${Date.now().toString(36)}`;
  return { id, name, base_url: baseUrl, model, api_key: String((m && m.api_key) || '') };
}

function loadAiConfig() {
  try {
    if (GLib.file_test(AI_CONFIG_FILE, GLib.FileTest.EXISTS)) {
      const [ok, data] = GLib.file_get_contents(AI_CONFIG_FILE);
      if (ok && data) {
        const obj = JSON.parse(new TextDecoder().decode(data));
        if (obj && typeof obj === 'object') {
          if (Array.isArray(obj.models)) {
            const models = obj.models.map(normalizeCloudModel).filter(m => m.base_url && m.model);
            const cfg = {
              models,
              activeId: typeof obj.activeId === 'string' ? obj.activeId : '',
              prompt: String(obj.prompt || '').trim() || DEFAULT_AI_PROMPT,
            };
            if (!cfg.activeId) cfg.activeId = models.length ? `cloud:${models[0].id}` : 'local:qwen3-0.6b';
            return cfg;
          }
          // 旧格式 { base_url, api_key, model, prompt } -> 迁移成一条云端模型并设为当前
          const legacyUrl = String(obj.base_url || '').trim();
          const legacyModel = String(obj.model || '').trim();
          if (legacyUrl && legacyModel) {
            const entry = normalizeCloudModel({
              id: 'default',
              name: hostLabel(legacyUrl) || legacyModel,
              base_url: legacyUrl,
              model: legacyModel,
              api_key: obj.api_key || '',
            }, 0);
            const cfg = {
              models: [entry],
              activeId: `cloud:${entry.id}`,
              prompt: String(obj.prompt || '').trim() || DEFAULT_AI_PROMPT,
            };
            saveAiConfig(cfg);
            return cfg;
          }
          return { models: [], activeId: '', prompt: String(obj.prompt || '').trim() || DEFAULT_AI_PROMPT };
        }
      }
    }
  } catch (e) {
    writeLog('ai config load error: ' + e.message);
  }
  return { models: DEFAULT_AI.models.map(m => Object.assign({}, m)), activeId: DEFAULT_AI.activeId, prompt: DEFAULT_AI.prompt };
}

function saveAiConfig(ai) {
  try {
    GLib.mkdir_with_parents(CONFIG_DIR, 0o755);
    GLib.file_set_contents(AI_CONFIG_FILE, JSON.stringify(ai, null, 2));
    spawnSyncQuiet(['chmod', '600', AI_CONFIG_FILE]);
  } catch (e) {
    logErr(e);
  }
}

function aiCloudModels(ai) {
  const cfg = ai || state.ai || loadAiConfig();
  return Array.isArray(cfg.models) ? cfg.models : [];
}

function cloudModelById(ai, id) {
  return aiCloudModels(ai).find(m => m.id === id) || null;
}

function parseActiveRef(ref) {
  const s = String(ref || '');
  if (s.startsWith('cloud:')) return { kind: 'cloud', id: s.slice(6) };
  if (s.startsWith('local:')) return { kind: 'local', id: s.slice(6) };
  return null;
}

/** 解析当前校对 / 总结使用的模型（云端条目或本地 GGUF），统一成 {kind,id,name,base_url,model,api_key}。 */
function activeAiModel() {
  const ai = state.ai || loadAiConfig();
  const ref = parseActiveRef(ai.activeId);
  if (ref && ref.kind === 'cloud') {
    const c = cloudModelById(ai, ref.id);
    if (c) {
      return { kind: 'cloud', id: c.id, name: c.name || c.model || '云端模型', base_url: c.base_url, model: c.model, api_key: c.api_key || '' };
    }
  }
  if (ref && ref.kind === 'local') {
    const m = findLlmModel(ref.id);
    if (m) {
      return { kind: 'local', id: m.id, name: m.name, base_url: llmUrl(), model: m.id, api_key: '' };
    }
  }
  const first = aiCloudModels(ai)[0];
  if (first) {
    return { kind: 'cloud', id: first.id, name: first.name || first.model || '云端模型', base_url: first.base_url, model: first.model, api_key: first.api_key || '' };
  }
  const m = currentLlmModel();
  return { kind: 'local', id: m.id, name: m.name, base_url: llmUrl(), model: m.id, api_key: '' };
}

const VAD_MODEL = {
  id: 'silero-vad',
  name: 'Silero VAD',
  path: 'silero_vad.onnx',
  url: 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/silero_vad.onnx',
  minBytes: 1024,
  sizeBytes: 643854,
};

/* ------------------------------ 模型插件（plugins/index.json） ------------------------------ */

const PLUGIN_API_VERSION = 1;
const PLUGIN_INDEX_URLS = [
  'https://raw.githubusercontent.com/tux-dot-fan/tux-asr/main/plugins/index.json',
  'https://cdn.jsdelivr.net/gh/tux-dot-fan/tux-asr@main/plugins/index.json',
];
const PLUGIN_INDEX_CACHE = GLib.build_filenamev([USER_PLUGIN_DIR, 'index.cache.json']);
const PLUGIN_TYPES = ['sense_voice', 'paraformer', 'whisper', 'transducer'];

let BUILTIN_MODELS = [];
let INSTALLED_PLUGIN_MODELS = [];
let BUILTIN_LLM_MODELS = [];
let INSTALLED_LLM_PLUGIN_MODELS = [];
let PLUGIN_INDEX = null;

function readJsonFile(path) {
  try {
    const [ok, bytes] = GLib.file_get_contents(path);
    if (!ok) return null;
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch (e) {
    return null;
  }
}

function apiCompatible(v) {
  return Number(v) === PLUGIN_API_VERSION;
}

/** 把插件清单（plugins/<id>.json）规整成内部 model 对象；格式或 API 版本不兼容时返回 null。 */
function pluginModelFromManifest(manifest, source, dir) {
  if (!manifest || typeof manifest !== 'object') return null;
  const id = String(manifest.id || '');
  if (!apiCompatible(manifest.apiVersion)) {
    writeLog(`plugin manifest ${id}: unsupported apiVersion ${manifest.apiVersion}`);
    return null;
  }
  if (!/^[a-z0-9][a-z0-9.-]{0,40}$/.test(id) || id.includes('..')) return null;
  const kind = String(manifest.kind || 'asr-model');
  if (kind !== 'asr-model' && kind !== 'llm-model') return null;
  if (kind === 'asr-model' && !PLUGIN_TYPES.includes(manifest.type)) return null;
  if (!Array.isArray(manifest.files) || !manifest.files.length) return null;
  if (kind === 'llm-model' && manifest.files.length !== 1) return null;
  const files = [];
  for (const f of manifest.files) {
    const path = String((f && f.path) || '');
    const url = String((f && f.url) || '');
    if (!path || path.startsWith('/') || path.split('/').includes('..')) return null;
    // LLM 的 GGUF 直接放在 LLM 目录下，只允许单层文件名
    if (kind === 'llm-model' && path.includes('/')) return null;
    if (!/^https?:\/\//.test(url)) return null;
    files.push({
      path,
      url,
      minBytes: Number(f.minBytes) || 1,
      sizeBytes: Number(f.sizeBytes) || Number(f.minBytes) || 0,
      sha256: typeof f.sha256 === 'string' ? f.sha256.toLowerCase() : '',
    });
  }
  let script = null;
  if (manifest.script && typeof manifest.script === 'object' && manifest.script.path) {
    const sp = String(manifest.script.path);
    if (!/^[A-Za-z0-9._-]+$/.test(sp)) return null;
    script = {
      path: sp,
      url: String(manifest.script.url || ''),
      sha256: String(manifest.script.sha256 || '').toLowerCase(),
    };
  }
  const nameObj = manifest.name && typeof manifest.name === 'object' ? manifest.name : { zh: manifest.name, en: manifest.name };
  const descObj = manifest.desc && typeof manifest.desc === 'object' ? manifest.desc : { zh: manifest.desc, en: manifest.desc };
  const zhName = String(nameObj.zh || nameObj.en || id);
  const enName = String(nameObj.en || nameObj.zh || id);
  const zhDesc = String(descObj.zh || '');
  const enDesc = String(descObj.en || '');
  const base = {
    id,
    kind,
    version: String(manifest.version || '0.0.0'),
    apiVersion: Number(manifest.apiVersion),
    capabilities: Array.isArray(manifest.capabilities) ? manifest.capabilities.map(String) : [],
    name: zhName,
    nameEn: enName,
    desc: zhDesc,
    descEn: enDesc,
    files,
    script,
    plugin: { source, version: String(manifest.version || '0.0.0'), dir: dir || '' },
  };
  if (kind === 'llm-model') {
    const f = files[0];
    return Object.assign(base, {
      file: f.path,
      url: f.url,
      sizeBytes: f.sizeBytes,
      minBytes: f.minBytes,
      sha256: f.sha256,
    });
  }
  return Object.assign(base, {
    type: String(manifest.type),
    quantization: String(manifest.quantization || 'int8'),
    hotwords: Boolean(manifest.hotwords),
  });
}

function loadBuiltinModels() {
  const out = [];
  const idx = readJsonFile(GLib.build_filenamev([BUILTIN_PLUGIN_DIR, 'index.json']));
  if (!idx || !apiCompatible(idx.apiVersion) || !Array.isArray(idx.plugins)) {
    writeLog('builtin plugins/index.json missing or incompatible');
    return out;
  }
  for (const entry of idx.plugins) {
    if (!entry || !entry.manifest) continue;
    // 只把 bundled: true 的条目当内置模型；bundled: false 的是在线目录里按需安装的插件
    if (entry.bundled === false) continue;
    const manifest = readJsonFile(GLib.build_filenamev([BUILTIN_PLUGIN_DIR, String(entry.manifest)]));
    const model = pluginModelFromManifest(manifest, 'builtin', BUILTIN_PLUGIN_DIR);
    if (!model) {
      writeLog(`skip builtin plugin: ${entry.id}`);
      continue;
    }
    if (entry.version) {
      model.version = String(entry.version);
      model.plugin.version = model.version;
    }
    out.push(model);
  }
  return out;
}

function loadInstalledPluginModels() {
  const out = [];
  const root = Gio.File.new_for_path(USER_PLUGIN_DIR);
  if (!root.query_exists(null)) return out;
  let en;
  try {
    en = root.enumerate_children('standard::name,standard::type', Gio.FileQueryInfoFlags.NONE, null);
  } catch (e) {
    logErr(e);
    return out;
  }
  let info;
  while ((info = en.next_file(null)) !== null) {
    if (info.get_file_type() !== Gio.FileType.DIRECTORY) continue;
    const id = info.get_name();
    const dir = GLib.build_filenamev([USER_PLUGIN_DIR, id]);
    const manifest = readJsonFile(GLib.build_filenamev([dir, 'plugin.json']));
    const model = pluginModelFromManifest(manifest, 'installed', dir);
    if (!model || model.id !== id) {
      writeLog(`skip installed plugin: ${id}`);
      continue;
    }
    out.push(model);
  }
  en.close(null);
  out.sort((x, y) => x.id.localeCompare(y.id));
  return out;
}

function allModels() {
  return BUILTIN_MODELS.concat(INSTALLED_PLUGIN_MODELS);
}

function allLlmModels() {
  return BUILTIN_LLM_MODELS.concat(INSTALLED_LLM_PLUGIN_MODELS);
}

function defaultModel() {
  return allModels()[0] || null;
}

function defaultLlmModel() {
  return allLlmModels()[0] || null;
}

function reloadPluginModels() {
  const builtinAll = loadBuiltinModels();
  const builtinIds = new Set(builtinAll.map(m => m.id));
  const installedAll = loadInstalledPluginModels().filter(m => !builtinIds.has(m.id));
  BUILTIN_MODELS = builtinAll.filter(m => m.kind === 'asr-model');
  BUILTIN_LLM_MODELS = builtinAll.filter(m => m.kind === 'llm-model');
  INSTALLED_PLUGIN_MODELS = installedAll.filter(m => m.kind === 'asr-model');
  INSTALLED_LLM_PLUGIN_MODELS = installedAll.filter(m => m.kind === 'llm-model');
  if (state && state.pluginHooks) {
    const ids = new Set(allModels().concat(allLlmModels()).map(m => m.id));
    for (const id of Object.keys(state.pluginHooks)) {
      if (!ids.has(id)) delete state.pluginHooks[id];
    }
  }
}

function versionGt(a, b) {
  const pa = String(a || '0').split(/[.-]/).map(x => parseInt(x, 10) || 0);
  const pb = String(b || '0').split(/[.-]/).map(x => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d > 0;
  }
  return false;
}

/** 相对于清单地址解析相对 URL（也接受绝对 URL）。 */
function resolveRelUrl(baseUrl, rel) {
  const r = String(rel || '');
  if (/^https?:\/\//.test(r)) return r;
  return String(baseUrl).replace(/\/[^/]*$/, '/') + r.replace(/^\.?\//, '');
}

function loadPluginIndexCache() {
  const idx = readJsonFile(PLUGIN_INDEX_CACHE);
  if (idx && Array.isArray(idx.plugins) && apiCompatible(idx.apiVersion)) {
    PLUGIN_INDEX = {
      ok: false,
      fromCache: true,
      error: '',
      fetchedAt: 0,
      url: PLUGIN_INDEX_URLS[0],
      plugins: idx.plugins,
      updated: idx.updated || '',
    };
  }
}

async function fetchPluginIndex() {
  if (state.pluginFetching) return;
  state.pluginFetching = true;
  let lastErr = '';
  const tmp = GLib.build_filenamev([GLib.get_tmp_dir(), `asr-plugin-index-${GLib.get_monotonic_time()}.json`]);
  try {
    for (const url of PLUGIN_INDEX_URLS) {
      const r = await runCommand(['curl', '-fsSL', '--max-time', '12', '-o', tmp, url]);
      if (r.exitCode !== 0) {
        lastErr = lastLine(r.stderr || r.stdout) || `curl exit ${r.exitCode}`;
        continue;
      }
      const idx = readJsonFile(tmp);
      if (!idx || !Array.isArray(idx.plugins)) {
        lastErr = '清单格式不正确';
        continue;
      }
      if (!apiCompatible(idx.apiVersion)) {
        lastErr = `清单 API 版本不兼容（v${idx.apiVersion}）`;
        continue;
      }
      PLUGIN_INDEX = {
        ok: true,
        fromCache: false,
        error: '',
        fetchedAt: Date.now(),
        url,
        plugins: idx.plugins,
        updated: idx.updated || '',
      };
      try {
        GLib.mkdir_with_parents(USER_PLUGIN_DIR, 0o755);
        GLib.file_set_contents(PLUGIN_INDEX_CACHE, JSON.stringify(idx));
      } catch (e) {
        /* ignore cache write errors */
      }
      writeLog(`plugin index: ${idx.plugins.length} entries from ${url}`);
      break;
    }
    if (!PLUGIN_INDEX || !PLUGIN_INDEX.ok) {
      const base = PLUGIN_INDEX || { plugins: [], updated: '' };
      PLUGIN_INDEX = {
        ok: false,
        fromCache: Boolean(base.plugins && base.plugins.length),
        error: lastErr || '无法获取插件清单',
        fetchedAt: Date.now(),
        url: PLUGIN_INDEX_URLS[0],
        plugins: base.plugins || [],
        updated: base.updated || '',
      };
    }
  } finally {
    try {
      Gio.File.new_for_path(tmp).delete(null);
    } catch (e) {
      /* ignore */
    }
    state.pluginFetching = false;
  }
  await refreshStats();
}

function pluginEntries() {
  const builtinIds = new Set(allModels().concat(allLlmModels()).map(m => m.id));
  const installed = new Map();
  for (const m of INSTALLED_PLUGIN_MODELS) installed.set(m.id, m);
  for (const m of INSTALLED_LLM_PLUGIN_MODELS) installed.set(m.id, m);
  const out = [];
  const seen = new Set();
  const remote = PLUGIN_INDEX && Array.isArray(PLUGIN_INDEX.plugins) ? PLUGIN_INDEX.plugins : [];
  for (const e of remote) {
    if (!e || typeof e !== 'object') continue;
    const id = String(e.id || '');
    if (!id || builtinIds.has(id) || seen.has(id)) continue;
    seen.add(id);
    const inst = installed.get(id) || null;
    const desc = e.description && typeof e.description === 'object' ? e.description : { zh: e.description || '', en: e.description || '' };
    out.push({
      id,
      kind: String(e.kind || 'asr-model'),
      name: String(e.name || id),
      version: String(e.version || '0.0.0'),
      desc: String(desc.zh || ''),
      descEn: String(desc.en || ''),
      sizeBytes: Number(e.sizeBytes) || 0,
      capabilities: Array.isArray(e.capabilities) ? e.capabilities.map(String) : [],
      apiVersion: Number(e.apiVersion) || 0,
      compatible: apiCompatible(e.apiVersion),
      installed: Boolean(inst),
      installedVersion: inst ? inst.version : '',
      updatable: Boolean(inst) && versionGt(e.version, inst.version),
      inIndex: true,
      busy: state.busy.has('plugin:' + id),
    });
  }
  for (const [id, m] of installed) {
    if (seen.has(id)) continue;
    out.push({
      id,
      kind: m.kind || 'asr-model',
      name: m.name,
      version: m.version,
      desc: m.desc,
      descEn: m.descEn,
      sizeBytes: m.kind === 'llm-model' ? (m.sizeBytes || 0) : modelTotalBytes(m),
      capabilities: m.capabilities || [],
      apiVersion: m.apiVersion,
      compatible: true,
      installed: true,
      installedVersion: m.version,
      updatable: false,
      inIndex: false,
      busy: state.busy.has('plugin:' + id),
    });
  }
  return out;
}

/* ------------------------------ 插件脚本钩子（可选） ------------------------------ */

function pluginCtx(m) {
  return {
    apiVersion: PLUGIN_API_VERSION,
    modelId: m ? m.id : '',
    modelsDir: SHARED_MODELS_DIR,
    pluginDir: m && m.plugin ? m.plugin.dir : '',
    appDir: APP_DIR,
    log: msg => writeLog(`[plugin ${m ? m.id : '?'}] ${msg}`),
    services: state.config ? state.config.services : [],
  };
}

async function loadPluginHook(modelOrId) {
  const m = typeof modelOrId === 'string' ? findModel(modelOrId) : modelOrId;
  if (!m || !m.plugin || m.plugin.source !== 'installed') return null;
  const dir = GLib.build_filenamev([USER_PLUGIN_DIR, m.id]);
  let script = m.script;
  if (!script || !script.path) {
    // 没在清单里声明也可以直接放一个 plugin.js（约定文件名）
    if (!GLib.file_test(GLib.build_filenamev([dir, 'plugin.js']), GLib.FileTest.EXISTS)) return null;
    script = { path: 'plugin.js', url: '', sha256: '' };
  }
  const scriptPath = GLib.build_filenamev([dir, script.path]);
  if (!GLib.file_test(scriptPath, GLib.FileTest.EXISTS)) return null;
  if (state.pluginHooks && state.pluginHooks[m.id]) return state.pluginHooks[m.id];
  const uri = GLib.filename_to_uri(scriptPath, null);
  let mod;
  try {
    mod = await import(`${uri}?t=${Date.now()}`);
  } catch (e) {
    throw new Error(`插件脚本加载失败（${m.id}）：${e.message || e}`);
  }
  if (!mod || mod.apiVersion !== PLUGIN_API_VERSION) {
    throw new Error(`插件脚本 API 版本不兼容（${m.id}）：${mod && mod.apiVersion}`);
  }
  if (!state.pluginHooks) state.pluginHooks = {};
  state.pluginHooks[m.id] = mod;
  return mod;
}

async function preloadPluginHooks() {
  for (const m of INSTALLED_PLUGIN_MODELS) {
    if (!m.script) continue;
    try {
      await loadPluginHook(m);
    } catch (e) {
      logErr(e);
      writeLog(`[plugin ${m.id}] ${e.message || e}`);
    }
  }
}

async function sha256Hex(path) {
  const r = await runCommand(['sha256sum', path]);
  if (r.exitCode !== 0) throw new Error(`sha256sum 失败：${lastLine(r.stderr || r.stdout)}`);
  return (r.stdout || '').trim().split(/\s+/)[0].toLowerCase();
}

async function verifySha256(path, expected, label) {
  if (!expected) return;
  const got = await sha256Hex(path);
  if (got !== String(expected).toLowerCase()) {
    throw new Error(`sha256 校验失败：${label}`);
  }
}

async function installPlugin(id) {
  const modelId = String(id || '');
  if (!modelId || state.busy.has('plugin:' + modelId)) return;
  const idx = PLUGIN_INDEX;
  const entry = idx && Array.isArray(idx.plugins) ? idx.plugins.find(p => p && p.id === modelId) : null;
  if (!entry) {
    sendToUI({ type: 'toast', text: '插件清单里没有这个插件' });
    return;
  }
  if (!apiCompatible(entry.apiVersion)) {
    sendToUI({ type: 'toast', text: `插件需要更新的应用（API v${entry.apiVersion}）` });
    return;
  }
  const log = msg => {
    writeLog(`[plugin ${modelId}] ${msg}`);
    sendToUI({ type: 'log', text: msg });
  };
  state.busy.add('plugin:' + modelId);
  sendBusy();
  const baseUrl = (idx && idx.url) || PLUGIN_INDEX_URLS[0];
  try {
    log(`安装插件：${entry.name || modelId} v${entry.version || '?'}`);
    const dir = GLib.build_filenamev([USER_PLUGIN_DIR, modelId]);
    GLib.mkdir_with_parents(dir, 0o755);
    const manifestUrl = resolveRelUrl(baseUrl, String(entry.manifest || `${modelId}.json`));
    const tmp = GLib.build_filenamev([dir, 'plugin.json.part']);
    const r = await runCommand(['curl', '-fsSL', '--max-time', '20', '-o', tmp, manifestUrl]);
    if (r.exitCode !== 0) throw new Error(`下载清单失败：${lastLine(r.stderr || r.stdout) || r.exitCode}`);
    if (entry.manifestSha256) await verifySha256(tmp, entry.manifestSha256, '插件清单');
    const manifest = readJsonFile(tmp);
    if (!manifest || manifest.id !== modelId) throw new Error('插件清单无效（id 不匹配）');
    const model = pluginModelFromManifest(manifest, 'installed', dir);
    if (!model) throw new Error('插件清单不兼容或格式错误');
    if (model.script) {
      if (!model.script.url) throw new Error('插件脚本缺少 url');
      const sp = GLib.build_filenamev([dir, model.script.path]);
      const sr = await runCommand(['curl', '-fsSL', '--max-time', '20', '-o', sp, resolveRelUrl(manifestUrl, model.script.url)]);
      if (sr.exitCode !== 0) throw new Error(`下载插件脚本失败：${lastLine(sr.stderr || sr.stdout) || sr.exitCode}`);
      if (model.script.sha256) await verifySha256(sp, model.script.sha256, '插件脚本');
      log('插件脚本已下载，加载时会校验 API 版本');
    }
    Gio.File.new_for_path(tmp).move(
      Gio.File.new_for_path(GLib.build_filenamev([dir, 'plugin.json'])),
      Gio.FileCopyFlags.OVERWRITE,
      null,
      null,
    );
    reloadPluginModels();
    if (state.pluginHooks) delete state.pluginHooks[modelId];
    await refreshStats();
    if (model.kind === 'llm-model') await llmDownloadModel(modelId);
    else await downloadModel(modelId);
    const installedModel = findModel(modelId) || findLlmModel(modelId) || model;
    if (model.script) {
      const hook = await loadPluginHook(installedModel);
      if (hook && typeof hook.onInstall === 'function') {
        await hook.onInstall(pluginCtx(installedModel));
        log('插件 onInstall 完成');
      }
    }
  } catch (e) {
    log('插件安装失败：' + (e.message || e));
    sendToUI({ type: 'toast', text: '插件安装失败：' + (e.message || e) });
  } finally {
    state.busy.delete('plugin:' + modelId);
    sendBusy();
    await refreshStats();
  }
}

async function uninstallPlugin(id) {
  const modelId = String(id || '');
  if (!modelId || state.busy.has('plugin:' + modelId)) return;
  const m = findModel(modelId) || findLlmModel(modelId);
  if (!m || !m.plugin || m.plugin.source !== 'installed') {
    sendToUI({ type: 'toast', text: '只能卸载已安装的插件' });
    return;
  }
  if (!state.config) return;
  if (m.kind === 'llm-model') {
    if (state.config.llm && state.config.llm.model === modelId) {
      sendToUI({ type: 'toast', text: '该模型是当前选择的本地 LLM，请先切换再卸载' });
      return;
    }
  } else {
    const used = state.config.services.filter(s => (s.model || 'sense-voice') === modelId);
    if (used.length) {
      sendToUI({ type: 'toast', text: `插件正被服务「${used.map(s => s.name).join('、')}」使用，请先切换模型` });
      return;
    }
  }
  const log = msg => {
    writeLog(`[plugin ${modelId}] ${msg}`);
    sendToUI({ type: 'log', text: msg });
  };
  state.busy.add('plugin:' + modelId);
  sendBusy();
  try {
    const hook = state.pluginHooks && state.pluginHooks[modelId];
    if (hook && typeof hook.onUninstall === 'function') await hook.onUninstall(pluginCtx(m));
    if (m.kind === 'llm-model') {
      await runCommand(['rm', '-f', llmModelPath(m)]);
    } else {
      const dirs = new Set();
      for (const f of m.files) dirs.add(GLib.path_get_dirname(f.path));
      for (const d of dirs) {
        if (!d || d === '.' || d.includes('..') || d.startsWith('/')) continue;
        await runCommand(['rm', '-rf', GLib.build_filenamev([SHARED_MODELS_DIR, d])]);
      }
    }
    await runCommand(['rm', '-rf', GLib.build_filenamev([USER_PLUGIN_DIR, modelId])]);
    if (state.pluginHooks) delete state.pluginHooks[modelId];
    reloadPluginModels();
    log('插件已卸载');
    sendToUI({ type: 'toast', text: `插件已卸载：${m.name}` });
  } catch (e) {
    log('插件卸载失败：' + (e.message || e));
    sendToUI({ type: 'toast', text: '插件卸载失败：' + (e.message || e) });
  } finally {
    state.busy.delete('plugin:' + modelId);
    sendBusy();
    await refreshStats();
  }
}

/* ------------------------------ 基础工具 ------------------------------ */

function writeLog(msg) {
  try {
    GLib.mkdir_with_parents(GLib.path_get_dirname(LOG_FILE), 0o755);
    const file = Gio.File.new_for_path(LOG_FILE);
    const stream = file.append_to(Gio.FileCreateFlags.NONE, null);
    stream.write_all(`${new Date().toISOString()} ${msg}\n`, null);
    stream.close(null);
  } catch (e) {
    /* 忽略日志写入失败 */
  }
}

function logErr(e) {
  const msg = `${e && e.message ? e.message : e}`;
  printerr(`[asr] ${msg}`);
  if (e && e.stack) printerr(e.stack);
  writeLog(`ERROR ${msg}${e && e.stack ? '\n' + e.stack : ''}`);
}

function lastLine(text) {
  const lines = String(text || '').trim().split('\n').filter(Boolean);
  return lines.length ? lines[lines.length - 1] : '未知错误';
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch (e) {
    return null;
  }
}

function sleep(ms) {
  return new Promise(resolve => {
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
      resolve();
      return GLib.SOURCE_REMOVE;
    });
  });
}

function fileSize(path) {
  try {
    const info = Gio.File.new_for_path(path).query_info('standard::size', Gio.FileQueryInfoFlags.NONE, null);
    return info.get_size();
  } catch (e) {
    return 0;
  }
}

/** 执行命令并收集 stdout/stderr（异步，不阻塞 UI）。 */
function runCommand(argv) {
  return new Promise(resolve => {
    let proc;
    try {
      proc = Gio.Subprocess.new(argv, Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE);
    } catch (e) {
      resolve({ exitCode: -1, stdout: '', stderr: e.message });
      return;
    }
    proc.communicate_utf8_async(null, null, (p, res) => {
      try {
        const [, stdout, stderr] = p.communicate_utf8_finish(res);
        resolve({ exitCode: p.get_exit_status(), stdout: stdout || '', stderr: stderr || '' });
      } catch (e) {
        resolve({ exitCode: -1, stdout: '', stderr: e.message });
      }
    });
  });
}

/** 静默执行命令（不需要输出）；用于会 fork 到后台保持存活的工具（如 wl-copy）。 */
function runQuiet(argv) {
  return new Promise(resolve => {
    let proc;
    try {
      proc = Gio.Subprocess.new(argv, Gio.SubprocessFlags.STDOUT_SILENCE | Gio.SubprocessFlags.STDERR_SILENCE);
    } catch (e) {
      resolve({ exitCode: -1, stdout: '', stderr: e.message });
      return;
    }
    proc.wait_async(null, (p, res) => {
      try {
        p.wait_finish(res);
        resolve({ exitCode: p.get_exit_status(), stdout: '', stderr: '' });
      } catch (e) {
        resolve({ exitCode: -1, stdout: '', stderr: e.message });
      }
    });
  });
}

/** 执行命令并把输出逐行回调（合并 stderr）。用于展示构建/安装进度。 */
function runCommandStream(argv, onLine) {
  return new Promise(resolve => {
    let proc;
    try {
      proc = Gio.Subprocess.new(argv, Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_MERGE);
    } catch (e) {
      resolve({ exitCode: -1 });
      return;
    }
    const input = new Gio.DataInputStream({ base_stream: proc.get_stdout_pipe() });
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      proc.wait_async(null, (p, res) => {
        try {
          p.wait_finish(res);
        } catch (e) {
          /* ignore */
        }
        resolve({ exitCode: p.get_exit_status() });
      });
    };
    const readNext = () => {
      input.read_line_async(GLib.PRIORITY_DEFAULT, null, (s, res) => {
        try {
          const [line] = s.read_line_finish_utf8(res);
          if (line === null) {
            finish();
            return;
          }
          if (line.trim() && onLine) onLine(line);
          readNext();
        } catch (e) {
          finish();
        }
      });
    };
    readNext();
  });
}

/* ------------------------------ 依赖检查与引导（Docker / ydotool） ------------------------------ */

function readOsRelease() {
  try {
    const [ok, bytes] = GLib.file_get_contents('/etc/os-release');
    if (!ok) return {};
    const text = new TextDecoder().decode(bytes);
    const out = {};
    for (const line of text.split('\n')) {
      const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
      if (m) out[m[1]] = m[2].replace(/^"|"$/g, '');
    }
    return out;
  } catch (e) {
    return {};
  }
}

function detectDistro() {
  const os = readOsRelease();
  const id = (os.ID || '').toLowerCase();
  const like = (os.ID_LIKE || '').toLowerCase();
  const all = `${id} ${like}`;
  let family = 'unknown';
  if (/\b(debian|ubuntu|linuxmint|pop|zorin|kali|deepin|raspbian|elementary|devuan)\b/.test(all)) family = 'debian';
  else if (/\b(fedora|rhel|centos|rocky|almalinux|ol|nobara)\b/.test(all)) family = 'fedora';
  else if (/\b(arch|manjaro|endeavouros|garuda)\b/.test(all)) family = 'arch';
  return { id, name: os.PRETTY_NAME || id || 'Linux', family };
}

function hasProgram(name) {
  return Boolean(GLib.find_program_in_path(name));
}

/** ydotoold 用户守护进程的 socket 路径（可通过 YDOTOOL_SOCKET 覆盖）。 */
function ydotoolSocketPath() {
  return GLib.getenv('YDOTOOL_SOCKET') || GLib.build_filenamev([GLib.get_user_runtime_dir(), '.ydotool_socket']);
}

function ydotoolSocketOk() {
  try {
    return GLib.file_test(ydotoolSocketPath(), GLib.FileTest.EXISTS);
  } catch (e) {
    return false;
  }
}

/** 当前桌面用户名（pkexec 提权时仍用它把用户加进 docker 组）。 */
function currentUserName() {
  return String(GLib.get_user_name() || 'user').replace(/[^A-Za-z0-9._-]/g, '');
}

/** 各发行版家族的安装/修复命令：script 给 pkexec 跑（不带 sudo），manual 显示给用户复制。 */
function depPlan(distro, user) {
  const u = user || 'user';
  if (distro.family === 'debian') {
    return {
      dockerInstall: {
        script: 'export DEBIAN_FRONTEND=noninteractive; apt-get update; '
          + 'apt-get install -y docker.io || apt-get install -y docker-ce; '
          + 'apt-get install -y docker-compose-v2 || apt-get install -y docker-compose-plugin || true; '
          + `systemctl enable --now docker; usermod -aG docker ${u}; `
          + `setfacl -m u:${u}:rw /var/run/docker.sock || true`,
        manual: 'sudo apt-get install -y docker.io docker-compose-v2 && sudo systemctl enable --now docker && '
          + `sudo usermod -aG docker ${u}`,
      },
      composeInstall: {
        script: 'apt-get install -y docker-compose-v2 || apt-get install -y docker-compose-plugin',
        manual: 'sudo apt-get install -y docker-compose-v2',
      },
      daemonStart: { script: 'systemctl enable --now docker', manual: 'sudo systemctl enable --now docker' },
      permissionFix: {
        script: `usermod -aG docker ${u}; setfacl -m u:${u}:rw /var/run/docker.sock || true`,
        manual: `sudo usermod -aG docker ${u}   # 然后注销重新登录（或让 docker.sock 对当前用户可写）`,
      },
      ydotoolInstall: {
        script: 'export DEBIAN_FRONTEND=noninteractive; '
          + 'if ! command -v ydotool >/dev/null 2>&1; then apt-get update; apt-get install -y ydotool; fi; '
          + `usermod -aG input ${u}; `
          + `printf '%s\\n' 'KERNEL=="uinput", SUBSYSTEM=="misc", GROUP="input", MODE="0660", TAG+="uaccess"' > /etc/udev/rules.d/99-tux-asr-uinput.rules; `
          + 'udevadm control --reload-rules || true; udevadm trigger --action=change /dev/uinput || true',
        manual: `sudo apt-get install -y ydotool\nsudo usermod -aG input ${u}\n# 注销重新登录后运行：\nsystemctl --user enable --now ydotool.service`,
      },
    };
  }
  if (distro.family === 'fedora') {
    return {
      dockerInstall: {
        script: 'dnf install -y moby-engine docker-compose || dnf install -y docker-ce docker-compose-plugin || true; '
          + `systemctl enable --now docker; usermod -aG docker ${u}; `
          + `setfacl -m u:${u}:rw /var/run/docker.sock || true`,
        manual: 'sudo dnf install -y moby-engine docker-compose && sudo systemctl enable --now docker && '
          + `sudo usermod -aG docker ${u}`,
      },
      composeInstall: { script: 'dnf install -y docker-compose', manual: 'sudo dnf install -y docker-compose' },
      daemonStart: { script: 'systemctl enable --now docker', manual: 'sudo systemctl enable --now docker' },
      permissionFix: {
        script: `usermod -aG docker ${u}; setfacl -m u:${u}:rw /var/run/docker.sock || true`,
        manual: `sudo usermod -aG docker ${u}   # 然后注销重新登录`,
      },
      ydotoolInstall: {
        script: 'if ! command -v ydotool >/dev/null 2>&1; then dnf install -y ydotool; fi; '
          + `usermod -aG input ${u}; `
          + `printf '%s\\n' 'KERNEL=="uinput", SUBSYSTEM=="misc", GROUP="input", MODE="0660", TAG+="uaccess"' > /etc/udev/rules.d/99-tux-asr-uinput.rules; `
          + 'udevadm control --reload-rules || true; udevadm trigger --action=change /dev/uinput || true',
        manual: `sudo dnf install -y ydotool\nsudo usermod -aG input ${u}\n# 注销重新登录后运行：\nsystemctl --user enable --now ydotool.service`,
      },
    };
  }
  if (distro.family === 'arch') {
    return {
      dockerInstall: {
        script: 'pacman -S --noconfirm docker docker-compose; '
          + `systemctl enable --now docker; usermod -aG docker ${u}; `
          + `setfacl -m u:${u}:rw /var/run/docker.sock || true`,
        manual: 'sudo pacman -S docker docker-compose && sudo systemctl enable --now docker && '
          + `sudo usermod -aG docker ${u}`,
      },
      composeInstall: { script: 'pacman -S --noconfirm docker-compose', manual: 'sudo pacman -S docker-compose' },
      daemonStart: { script: 'systemctl enable --now docker', manual: 'sudo systemctl enable --now docker' },
      permissionFix: {
        script: `usermod -aG docker ${u}; setfacl -m u:${u}:rw /var/run/docker.sock || true`,
        manual: `sudo usermod -aG docker ${u}   # 然后注销重新登录`,
      },
      ydotoolInstall: {
        script: 'if ! command -v ydotool >/dev/null 2>&1; then pacman -S --noconfirm ydotool; fi; '
          + `usermod -aG input ${u}; `
          + `printf '%s\\n' 'KERNEL=="uinput", SUBSYSTEM=="misc", GROUP="input", MODE="0660", TAG+="uaccess"' > /etc/udev/rules.d/99-tux-asr-uinput.rules; `
          + 'udevadm control --reload-rules || true; udevadm trigger --action=change /dev/uinput || true',
        manual: `sudo pacman -S --noconfirm ydotool\nsudo usermod -aG input ${u}\n# 注销重新登录后运行：\nsystemctl --user enable --now ydotool.service`,
      },
    };
  }
  return null;
}

/**
 * 检查运行依赖：
 *  docker.reason: missing（没装）/ daemon（服务没跑）/ permission（当前用户无权访问）/ compose（缺插件）/ ok
 *  canAuto: 能弹 pkexec 授权窗口自动执行（未知发行版或缺 pkexec 时为 false，只给命令）
 */
async function checkDeps() {
  const distro = state.distro || (state.distro = detectDistro());
  const user = currentUserName();
  const plan = depPlan(distro, user);
  const pkexecOk = hasProgram('pkexec');
  const docker = {
    ok: false,
    binary: GLib.file_test(DOCKER, GLib.FileTest.IS_EXECUTABLE),
    daemon: false,
    compose: false,
    reason: 'missing',
    detail: '',
    cmd: '',
    canAuto: false,
  };
  if (!docker.binary) {
    docker.reason = 'missing';
    docker.cmd = plan ? plan.dockerInstall.manual : 'Install Docker Engine: https://docs.docker.com/engine/install/';
    docker.canAuto = Boolean(plan && pkexecOk);
  } else {
    const info = await runCommand([DOCKER, 'info', '--format', '{{.ServerVersion}}']);
    if (info.exitCode !== 0) {
      const err = `${info.stderr || ''}\n${info.stdout || ''}`;
      docker.detail = (err.split('\n').map(l => l.trim()).filter(Boolean)[0] || '').slice(0, 200);
      if (/permission denied/i.test(err)) {
        docker.reason = 'permission';
        docker.cmd = plan ? plan.permissionFix.manual : `sudo usermod -aG docker ${user}`;
        docker.canAuto = Boolean(plan && pkexecOk);
      } else {
        docker.reason = 'daemon';
        docker.cmd = plan ? plan.daemonStart.manual : 'sudo systemctl enable --now docker';
        docker.canAuto = Boolean(plan && pkexecOk);
      }
    } else {
      docker.daemon = true;
      const comp = await runCommand([DOCKER, 'compose', 'version']);
      docker.compose = comp.exitCode === 0;
      if (docker.compose) {
        docker.ok = true;
        docker.reason = 'ok';
      } else {
        docker.reason = 'compose';
        docker.cmd = plan ? plan.composeInstall.manual : 'Install the Docker Compose v2 plugin';
        docker.canAuto = Boolean(plan && pkexecOk);
      }
    }
  }
  const ydBin = hasProgram('ydotool');
  const ydSock = ydBin && ydotoolSocketOk();
  const ydotool = {
    ok: ydBin && ydSock,
    binary: ydBin,
    daemon: ydSock,
    reason: !ydBin ? 'missing' : (ydSock ? 'ok' : 'daemon'),
    detail: ydBin && !ydSock ? 'ydotoold 未运行或缺少 /dev/uinput 权限' : '',
    canAuto: Boolean(plan && pkexecOk),
    cmd: plan ? plan.ydotoolInstall.manual : 'Install ydotool',
  };
  const audio = { ok: hasProgram('pw-record') };
  return {
    docker,
    ydotool,
    audio,
    distro: { id: distro.id, name: distro.name, family: distro.family },
    user,
    busy: state.depsBusy,
    busyTarget: state.depsBusyTarget,
  };
}

/** 通过 pkexec 弹管理员授权窗口，安装/修复 Docker 或 ydotool；输出流到「日志」页。 */
async function runDepsFix(target) {
  if (state.depsBusy) return;
  const distro = state.distro || (state.distro = detectDistro());
  const user = currentUserName();
  const plan = depPlan(distro, user);
  if (!plan) {
    sendToUI({ type: 'toast', text: '未识别的发行版，请按提示命令手动安装' });
    return;
  }
  if (!hasProgram('pkexec')) {
    sendToUI({ type: 'toast', text: '缺少 pkexec（无法弹出管理员授权窗口），请按命令手动执行' });
    return;
  }
  const deps = await checkDeps();
  let step = null;
  if (target === 'ydotool') {
    if (!deps.ydotool.ok) step = plan.ydotoolInstall;
  } else {
    if (deps.docker.reason === 'missing') step = plan.dockerInstall;
    else if (deps.docker.reason === 'daemon') step = plan.daemonStart;
    else if (deps.docker.reason === 'permission') step = plan.permissionFix;
    else if (deps.docker.reason === 'compose') step = plan.composeInstall;
  }
  if (!step) {
    refreshStats().catch(logErr);
    return;
  }
  state.depsBusy = true;
  state.depsBusyTarget = target;
  const needInstall = target === 'ydotool' && !deps.ydotool.binary;
  sendToUI({ type: 'log', text: target === 'ydotool' ? (needInstall ? '安装 ydotool（需要管理员授权）…' : '修复 ydotool 权限并启动 ydotoold（需要管理员授权）…') : '安装 / 修复 Docker 依赖（需要管理员授权）…' });
  refreshStats().catch(logErr);
  const r = await runCommandStream(['pkexec', '/bin/sh', '-c', step.script], line => {
    sendToUI({ type: 'log', text: '  ' + line });
  });
  state.depsBusy = false;
  state.depsBusyTarget = '';
  if (r.exitCode === 0) {
    if (target === 'ydotool') {
      // pkexec 已经把用户名加入 input 组并写入 uaccess udev 规则；现在以当前用户启动 ydotoold
      await runCommand(['systemctl', '--user', 'reset-failed', 'ydotool.service']);
      await runCommand(['systemctl', '--user', 'enable', '--now', 'ydotool.service']);
      await sleep(700);
      sendToUI({
        type: 'toast',
        text: ydotoolSocketOk()
          ? 'ydotool 已就绪（ydotoold 已启动）'
          : 'ydotool 权限已修复，如果仍提示失败请注销重新登录一次',
      });
    } else {
      sendToUI({ type: 'toast', text: 'Docker 安装/修复完成' });
    }
  } else {
    sendToUI({
      type: 'toast',
      text: target === 'ydotool'
        ? (needInstall ? 'ydotool 安装失败（详见日志）' : '修复 ydotool 失败（详见日志）')
        : 'Docker 安装/修复失败（详见日志）；也可以按提示命令在终端手动执行',
    });
  }
  refreshStats().catch(logErr);
}

/** 把 s16le / 16kHz / 单声道 PCM 包装成 WAV。 */
function buildWav(pcm) {
  const dataLen = pcm.length - (pcm.length % 2);
  const out = new Uint8Array(44 + dataLen);
  const dv = new DataView(out.buffer);
  const writeStr = (off, s) => {
    for (let i = 0; i < s.length; i++) out[off + i] = s.charCodeAt(i);
  };
  writeStr(0, 'RIFF');
  dv.setUint32(4, 36 + dataLen, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, 1, true);
  dv.setUint32(24, SAMPLE_RATE, true);
  dv.setUint32(28, SAMPLE_RATE * 2, true);
  dv.setUint16(32, 2, true);
  dv.setUint16(34, 16, true);
  writeStr(36, 'data');
  dv.setUint32(40, dataLen, true);
  out.set(pcm.subarray(0, dataLen), 44);
  return out;
}

/* ------------------------------ 配置与服务注册表 ------------------------------ */

function slugify(name) {
  return String(name || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function defaultConfig() {
  const dir = GLib.getenv('ASR_SERVICE_DIR') || GLib.build_filenamev([APP_SERVICES_DIR, 'sherpa-asr']);
  return {
    active: 'sherpa-asr',
    shortcut: { binding: DEFAULT_BINDING },
    inject: { restoreClipboard: true, method: 'auto' },
    wizard: { completed: false },
    correct: { enabled: false },
    replacements: [],
    replacementsFuzzy: true,
    vad: { threshold: 0.5, min_silence_duration: 0.4, min_speech_duration: 0.25, max_speech_duration: 20, auto_gain: false },
    llm: { model: 'qwen3-0.6b', port: LLM_DEFAULT_PORT },
    services: [
      {
        id: 'sherpa-asr',
        name: 'SenseVoiceSmall（默认）',
        dir,
        container: GLib.getenv('ASR_CONTAINER') || 'sherpa-asr',
        image: GLib.getenv('ASR_IMAGE') || 'sherpa-asr:local',
        url: (GLib.getenv('ASR_SERVICE_URL') || 'http://127.0.0.1:8100').replace(/\/+$/, ''),
        port: 8100,
        modelsDir: SHARED_MODELS_DIR,
        model: 'sense-voice',
        builtin: true,
      },
    ],
  };
}

function loadConfig() {
  if (GLib.file_test(CONFIG_FILE, GLib.FileTest.EXISTS)) {
    try {
      const [ok, data] = GLib.file_get_contents(CONFIG_FILE);
      if (ok && data) {
        const obj = JSON.parse(new TextDecoder().decode(data));
        if (obj && Array.isArray(obj.services)) {
          if (!obj.shortcut) obj.shortcut = { binding: DEFAULT_BINDING };
          obj.vad = Object.assign(
            { threshold: 0.5, min_silence_duration: 0.4, min_speech_duration: 0.25, max_speech_duration: 20, auto_gain: false },
            obj.vad || {}
          );
          obj.inject = Object.assign({ restoreClipboard: true, method: 'auto' }, obj.inject || {});
          if (!INJECT_METHODS.includes(obj.inject.method)) obj.inject.method = 'auto';
          obj.wizard = Object.assign({ completed: false }, obj.wizard || {});
          obj.correct = Object.assign({ enabled: false }, obj.correct || {});
          if (!Array.isArray(obj.replacements)) obj.replacements = [];
          if (typeof obj.replacementsFuzzy !== 'boolean') obj.replacementsFuzzy = true;
          obj.llm = Object.assign({ model: 'qwen3-0.6b', port: LLM_DEFAULT_PORT }, obj.llm || {});
          {
            const lp = Number(obj.llm.port);
            obj.llm.port = Number.isInteger(lp) && lp >= 1024 && lp <= 65535 ? lp : LLM_DEFAULT_PORT;
          }
          for (const s of obj.services) {
            if (!s.model) s.model = 'sense-voice';
          }
          return obj;
        }
      }
    } catch (e) {
      writeLog('config load error: ' + e.message);
    }
  }
  const cfg = defaultConfig();
  saveConfig(cfg);
  return cfg;
}

function saveConfig(cfg) {
  try {
    GLib.mkdir_with_parents(CONFIG_DIR, 0o755);
    GLib.file_set_contents(CONFIG_FILE, JSON.stringify(cfg || state.config, null, 2));
  } catch (e) {
    logErr(e);
  }
}

/* ---------- 开机自启动（XDG autostart，后台隐藏启动） ---------- */

function autostartEnabled() {
  return GLib.file_test(AUTOSTART_FILE, GLib.FileTest.EXISTS);
}

/** 旧应用 ID 的 autostart 文件迁移到 fan.tux.asr.desktop（内容仍指向 launch.sh，无需改写）。 */
function migrateLegacyAutostart() {
  try {
    if (GLib.file_test(AUTOSTART_FILE, GLib.FileTest.EXISTS)) {
      if (GLib.file_test(LEGACY_AUTOSTART_FILE, GLib.FileTest.EXISTS)) GLib.unlink(LEGACY_AUTOSTART_FILE);
      return;
    }
    if (!GLib.file_test(LEGACY_AUTOSTART_FILE, GLib.FileTest.EXISTS)) return;
    const [ok, bytes] = GLib.file_get_contents(LEGACY_AUTOSTART_FILE);
    if (!ok || !bytes) return;
    GLib.file_set_contents(AUTOSTART_FILE, bytes);
    GLib.unlink(LEGACY_AUTOSTART_FILE);
    writeLog('migrated autostart file local.asrapp.Asr.desktop -> fan.tux.asr.desktop');
  } catch (e) {
    logErr(e);
  }
}

function setAutostart(enabled) {
  try {
    if (enabled) {
      GLib.mkdir_with_parents(AUTOSTART_DIR, 0o755);
      const exec = `"${GLib.build_filenamev([APP_DIR, 'launch.sh'])}" --hidden`;
      const content =
        [
          '[Desktop Entry]',
          'Type=Application',
          'Name=ASR Voice Input',
          'Name[zh_CN]=ASR 语音输入法',
          'Comment=Start the offline voice input method in the background so the shortcut works immediately',
          'Comment[zh_CN]=后台启动离线语音输入法，让全局快捷键随时可用',
          `Exec=${exec}`,
          'Icon=asr',
          'Terminal=false',
          'NoDisplay=true',
          'X-GNOME-Autostart-enabled=true',
          '',
        ].join('\n');
      GLib.file_set_contents(AUTOSTART_FILE, content);
    } else {
      for (const f of [AUTOSTART_FILE, LEGACY_AUTOSTART_FILE]) {
        if (GLib.file_test(f, GLib.FileTest.EXISTS)) Gio.File.new_for_path(f).delete(null);
      }
    }
    writeLog(`autostart set to ${enabled}`);
    return true;
  } catch (e) {
    logErr(e);
    return false;
  }
}

function findService(id) {
  return state.config.services.find(s => s.id === id) || null;
}

function getActiveService() {
  const cfg = state.config;
  if (!cfg || !cfg.services.length) return null;
  return cfg.services.find(s => s.id === cfg.active) || cfg.services[0];
}

/* ---------- 替换词典 / 热词（字面替换 + 近音匹配） ---------- */

let pinyinCharMap = null;

function buildPinyinMap() {
  if (pinyinCharMap) return pinyinCharMap;
  pinyinCharMap = new Map();
  for (const [py, chars] of Object.entries(PINYIN_GROUPS)) {
    for (const c of chars) {
      const list = pinyinCharMap.get(c);
      if (list) {
        if (!list.includes(py)) list.push(py);
      } else {
        pinyinCharMap.set(c, [py]);
      }
    }
  }
  return pinyinCharMap;
}

/** 每个字的可选读音（无声调）数组；含非词表字符时返回 null。 */
function pinyinChoices(str) {
  const map = buildPinyinMap();
  const out = [];
  for (const ch of String(str || '')) {
    const r = map.get(ch);
    if (!r) return null;
    out.push(r);
  }
  return out.length ? out : null;
}

/** 候选汉字串是否与目标读音序列同音（任一方有多音字都算命中）。 */
function soundsLike(chars, target) {
  if (chars.length !== target.length) return false;
  for (let i = 0; i < chars.length; i++) {
    const r = pinyinCharMap.get(chars[i]);
    if (!r || !target[i].some(p => r.includes(p))) return false;
  }
  return true;
}

function parseReplacementLines(text) {
  const rules = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    let idx = -1;
    let sepLen = 1;
    for (const sep of ['=>', '->', '＝>', '→']) {
      const i = line.indexOf(sep);
      if (i >= 0 && (idx < 0 || i < idx)) {
        idx = i;
        sepLen = sep.length;
      }
    }
    if (idx < 0) {
      // 只写一个词 = 热词：任何同音写法都会被改成它
      rules.push({ from: line, to: line, hotword: true });
      continue;
    }
    const from = line.slice(0, idx).trim();
    const to = line.slice(idx + sepLen).trim();
    if (from) rules.push({ from, to });
  }
  return rules;
}

function replacementsToText(rules) {
  return (rules || [])
    .map(r => (r.hotword || r.from === r.to ? r.from : `${r.from} => ${r.to}`))
    .join('\n');
}

function applyReplacements(text) {
  const rules = (state.config && state.config.replacements) || [];
  const fuzzy = !state.config || state.config.replacementsFuzzy !== false;
  let out = String(text || '');
  if (!rules.length) return out;
  // 1) 字面替换
  for (const r of rules) {
    if (!r || !r.from || r.hotword || r.from === r.to) continue;
    out = out.split(r.from).join(r.to ?? '');
  }
  if (!fuzzy) return out;
  // 2) 近音替换：把同音（无声调）的汉字片段改成词表里的写法
  for (const r of rules) {
    if (!r || !r.to) continue;
    if (!r.hotword && (!r.from || r.from === r.to)) continue;
    const src = r.hotword ? r.to : r.from;
    const srcPy = pinyinChoices(src);
    if (!srcPy) continue; // 源词不是纯汉字（英文/符号）不做近音
    const n = srcPy.length;
    if (n > 12) continue;
    const chars = [...out];
    let changed = false;
    let i = 0;
    while (i + n <= chars.length) {
      const win = chars.slice(i, i + n);
      if (win.join('') === r.to) {
        i += n;
        continue;
      }
      if (soundsLike(win, srcPy)) {
        chars.splice(i, n, ...String(r.to));
        changed = true;
        i += n;
      } else {
        i += 1;
      }
    }
    if (changed) out = chars.join('');
  }
  return out;
}

/* ---------- 转写历史（本地 JSONL） ---------- */

let historyCache = null;

function loadHistory() {
  if (historyCache) return historyCache;
  historyCache = [];
  try {
    if (GLib.file_test(HISTORY_FILE, GLib.FileTest.EXISTS)) {
      const [ok, data] = GLib.file_get_contents(HISTORY_FILE);
      if (ok && data) {
        for (const line of new TextDecoder().decode(data).split('\n')) {
          const t = line.trim();
          if (!t) continue;
          try {
            const e = JSON.parse(t);
            if (e && typeof e.text === 'string' && e.text) historyCache.push(e);
          } catch (err) {
            /* 跳过损坏的行 */
          }
        }
      }
    }
  } catch (e) {
    writeLog('history load error: ' + e.message);
  }
  return historyCache;
}

function saveHistory() {
  try {
    GLib.mkdir_with_parents(APP_DATA_DIR, 0o755);
    const list = (historyCache || []).slice(-HISTORY_LIMIT);
    historyCache = list;
    const body = list.map(e => JSON.stringify(e)).join('\n') + (list.length ? '\n' : '');
    // 原子写：先写临时文件再重命名
    const tmp = HISTORY_FILE + '.tmp';
    GLib.file_set_contents(tmp, body);
    Gio.File.new_for_path(tmp).move(
      Gio.File.new_for_path(HISTORY_FILE),
      Gio.FileCopyFlags.OVERWRITE,
      null,
      null
    );
  } catch (e) {
    logErr(e);
  }
}

function historyForUI() {
  return loadHistory().slice(-HISTORY_STATS_LIMIT).reverse();
}

function addHistory(text, meta = {}) {
  const t = String(text || '').trim();
  if (!t) return;
  const list = loadHistory();
  const last = list[list.length - 1];
  if (last && last.text === t) {
    last.ts = Date.now();
    saveHistory();
  } else {
    list.push({
      ts: Date.now(),
      text: t,
      source: meta.source || 'panel',
      duration: meta.duration || 0,
    });
    saveHistory();
  }
  sendToUI({ type: 'history', items: historyForUI() });
}

function clearHistory() {
  historyCache = [];
  saveHistory();
  sendToUI({ type: 'history', items: [] });
  sendToUI({ type: 'toast', text: '历史已清空' });
}

/* ---------- 模型库 ---------- */

function findModel(id) {
  return allModels().find(m => m.id === id) || null;
}

function modelTotalBytes(m) {
  return m.files.reduce((a, f) => a + (f.sizeBytes || f.minBytes || 0), 0);
}

function modelFileInstalled(f) {
  return fileSize(GLib.build_filenamev([SHARED_MODELS_DIR, f.path])) >= (f.minBytes || 1);
}

function modelInstalled(m) {
  return Boolean(m) && m.files.every(modelFileInstalled);
}

function spawnSyncQuiet(argv) {
  try {
    const p = Gio.Subprocess.new(argv, Gio.SubprocessFlags.STDOUT_SILENCE | Gio.SubprocessFlags.STDERR_SILENCE);
    p.wait(null);
    return p.get_exit_status();
  } catch (e) {
    return -1;
  }
}

/** 旧版把模型放在各服务自己的 models/ 目录，迁移到共享模型库（用硬链接，不额外占空间）。 */
function migrateLegacyModels(cfg) {
  let changed = false;
  const legacyDirs = new Set();
  for (const s of cfg.services) {
    if (!s.model) {
      s.model = 'sense-voice';
      changed = true;
    }
    if (s.modelsDir && s.modelsDir !== SHARED_MODELS_DIR) legacyDirs.add(s.modelsDir);
    if (s.builtin) legacyDirs.add(GLib.build_filenamev([s.dir, 'models']));
    if (s.modelsDir !== SHARED_MODELS_DIR) {
      s.modelsDir = SHARED_MODELS_DIR;
      changed = true;
    }
  }
  const rels = ['sense-voice/model.int8.onnx', 'sense-voice/tokens.txt', 'silero_vad.onnx'];
  for (const legacyDir of legacyDirs) {
    for (const rel of rels) {
      const src = GLib.build_filenamev([legacyDir, rel]);
      const dst = GLib.build_filenamev([SHARED_MODELS_DIR, rel]);
      if (!GLib.file_test(src, GLib.FileTest.EXISTS) || GLib.file_test(dst, GLib.FileTest.EXISTS)) continue;
      GLib.mkdir_with_parents(GLib.path_get_dirname(dst), 0o755);
      const code = spawnSyncQuiet(['ln', src, dst]);
      if (code !== 0) {
        try {
          Gio.File.new_for_path(src).copy(Gio.File.new_for_path(dst), Gio.FileCopyFlags.NONE, null, null);
        } catch (e) {
          logErr(e);
          continue;
        }
      }
      writeLog(`迁移模型文件：${src} -> ${dst}`);
      changed = true;
    }
  }
  if (changed) saveConfig(cfg);
  return changed;
}

function templateHash() {
  try {
    const [ok1, a] = GLib.file_get_contents(GLib.build_filenamev([TEMPLATE_DIR, 'app.py']));
    const [ok2, d] = GLib.file_get_contents(GLib.build_filenamev([TEMPLATE_DIR, 'Dockerfile']));
    if (!ok1 || !ok2) return '';
    const text = new TextDecoder().decode(a) + '\n--\n' + new TextDecoder().decode(d);
    return GLib.compute_checksum_for_string(GLib.ChecksumType.SHA256, text, -1);
  } catch (e) {
    return '';
  }
}

function buildHashPath(svc) {
  return GLib.build_filenamev([svc.dir, '.build-hash']);
}

function currentBuildHash(svc) {
  try {
    const [ok, data] = GLib.file_get_contents(buildHashPath(svc));
    return ok ? new TextDecoder().decode(data).trim() : '';
  } catch (e) {
    return '';
  }
}

function writeBuildHash(svc) {
  try {
    GLib.file_set_contents(buildHashPath(svc), templateHash());
  } catch (e) {
    /* ignore */
  }
}

/** 某个模型对应的容器环境变量（镜像里 app.py 根据这些变量加载对应模型）。 */
function modelEnv(svc) {
  const m = findModel(svc.model) || defaultModel();
  const vad = (state.config && state.config.vad) || {};
  const env = [
    ['ASR_MODEL_TYPE', m.type],
    ['ASR_VAD_FILE', `/models/${VAD_MODEL.path}`],
    ['ASR_VAD_THRESHOLD', String(vad.threshold ?? 0.5)],
    ['ASR_VAD_MIN_SILENCE', String(vad.min_silence_duration ?? 0.4)],
    ['ASR_VAD_MIN_SPEECH', String(vad.min_speech_duration ?? 0.25)],
    ['ASR_VAD_MAX_SPEECH', String(vad.max_speech_duration ?? 20)],
    ['ASR_AUTO_GAIN', vad.auto_gain ? '1' : '0'],
    ['SHERPA_THREADS', '4'],
    ['MAX_UPLOAD_MB', '200'],
  ];
  const fileFor = re => m.files.find(f => re.test(f.path));
  if (m.type === 'whisper') {
    const enc = fileFor(/encoder/);
    const dec = fileFor(/decoder/);
    const tok = fileFor(/tokens/);
    env.push(['ASR_ENCODER_FILE', `/models/${enc.path}`]);
    env.push(['ASR_DECODER_FILE', `/models/${dec.path}`]);
    env.push(['ASR_TOKENS_FILE', `/models/${tok.path}`]);
    env.push(['ASR_LANGUAGE', 'zh']);
  } else if (m.type === 'transducer') {
    const enc = fileFor(/encoder/);
    const dec = fileFor(/decoder/);
    const join = fileFor(/joiner/);
    const tok = fileFor(/tokens/);
    env.push(['ASR_ENCODER_FILE', `/models/${enc.path}`]);
    env.push(['ASR_DECODER_FILE', `/models/${dec.path}`]);
    env.push(['ASR_JOINER_FILE', `/models/${join.path}`]);
    env.push(['ASR_TOKENS_FILE', `/models/${tok.path}`]);
    env.push(['ASR_HOTWORDS_FILE', `/models/${GLib.path_get_dirname(enc.path)}/hotwords.txt`]);
    env.push(['ASR_HOTWORDS_SCORE', String((state.config && state.config.hotwordsScore) || 1.5)]);
  } else {
    const mdl = fileFor(/model\./);
    const tok = fileFor(/tokens/);
    env.push(['ASR_MODEL_FILE', `/models/${mdl.path}`]);
    env.push(['ASR_TOKENS_FILE', `/models/${tok.path}`]);
  }
  // 插件脚本可以同步返回额外环境变量（例如自定义解码参数）
  if (m.plugin && state.pluginHooks && state.pluginHooks[m.id]) {
    const hook = state.pluginHooks[m.id];
    if (typeof hook.env === 'function') {
      try {
        const extra = hook.env(pluginCtx(m));
        if (extra && typeof extra === 'object') {
          for (const [k, v] of Object.entries(extra)) {
            if (/^[A-Z][A-Z0-9_]*$/.test(k) && v !== undefined && v !== null) {
              env.push([k, String(v)]);
            }
          }
        }
      } catch (e) {
        logErr(e);
        writeLog(`[plugin ${m.id}] env hook failed: ${e.message || e}`);
      }
    }
  }
  return env;
}

function composeYaml(svc) {
  const envLines = modelEnv(svc).map(([k, v]) => `      ${k}: "${v}"`).join('\n');
  // 默认服务沿用原来的 compose 服务名，避免与已有容器（project+service 标签）冲突
  const serviceName = svc.builtin ? svc.container : 'asr';
  return `services:
  ${serviceName}:
    build: .
    image: ${svc.image}
    container_name: ${svc.container}
    restart: unless-stopped
    security_opt:
      - apparmor=unconfined
    ports:
      - "127.0.0.1:${svc.port}:8100"
    volumes:
      - "${SHARED_MODELS_DIR}:/models:ro"
    environment:
${envLines}
    deploy:
      resources:
        limits:
          memory: 4G
    healthcheck:
      test:
        - CMD
        - python
        - -c
        - "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8100/health', timeout=3)"
      interval: 30s
      timeout: 5s
      retries: 3
      start_period: 20s
`;
}

function ensureServiceFiles(svc) {
  GLib.mkdir_with_parents(svc.dir, 0o755);
  for (const f of ['app.py', 'Dockerfile']) {
    const src = GLib.build_filenamev([TEMPLATE_DIR, f]);
    const dst = GLib.build_filenamev([svc.dir, f]);
    Gio.File.new_for_path(src).copy(Gio.File.new_for_path(dst), Gio.FileCopyFlags.OVERWRITE, null, null);
  }
  const compose = GLib.build_filenamev([svc.dir, 'docker-compose.yml']);
  GLib.file_set_contents(compose, composeYaml(svc));
  return compose;
}

function getDownloadCtrl(id) {
  if (!state.downloads[id]) {
    state.downloads[id] = { paused: false, canceled: false, proc: null, last: null };
  }
  return state.downloads[id];
}

function cleanupDownloadCtrl(id) {
  delete state.downloads[id];
}

/** 可被暂停/取消跟踪的命令（返回 stdout/stderr）。 */
function runTracked(argv, ctrl) {
  return new Promise(resolve => {
    let proc;
    try {
      proc = Gio.Subprocess.new(argv, Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE);
    } catch (e) {
      resolve({ exitCode: -1, stdout: '', stderr: e.message });
      return;
    }
    ctrl.proc = proc;
    proc.communicate_utf8_async(null, null, (p, res) => {
      try {
        const [, stdout, stderr] = p.communicate_utf8_finish(res);
        if (ctrl.proc === proc) ctrl.proc = null;
        resolve({ exitCode: p.get_exit_status(), stdout: stdout || '', stderr: stderr || '' });
      } catch (e) {
        if (ctrl.proc === proc) ctrl.proc = null;
        resolve({ exitCode: -1, stdout: '', stderr: e.message });
      }
    });
  });
}

async function ensureFilesGeneric(baseDir, files, log, progress, ctrl) {
  ctrl = ctrl || getDownloadCtrl('download');
  ctrl.baseDir = baseDir;
  const pending = files.filter(f =>
    fileSize(GLib.build_filenamev([baseDir, f.path])) < (f.minBytes || 1)
  );
  const report = info => {
    if (progress) progress(info);
  };
  try {
    for (const f of files) {
      const dest = GLib.build_filenamev([baseDir, f.path]);
      GLib.mkdir_with_parents(GLib.path_get_dirname(dest), 0o755);
      if (fileSize(dest) >= (f.minBytes || 1)) {
        log(`已存在：${f.path}`);
        continue;
      }
      if (ctrl.canceled) throw new Error('cancelled');
      const idx = pending.indexOf(f);
      log(`下载 ${f.path} …`);
      const part = dest + '.part';
      const total = f.sizeBytes || 0;
      let lastSize = fileSize(part);
      let lastTime = GLib.get_monotonic_time();
      let speedEma = 0;
      let timer = 0;
      if (progress) {
        timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 400, () => {
          const size = fileSize(part);
          const now = GLib.get_monotonic_time();
          const dt = (now - lastTime) / 1e6;
          const inst = dt > 0 ? Math.max(0, (size - lastSize) / dt) : 0;
          if (inst > 0) speedEma = speedEma > 0 ? speedEma * 0.6 + inst * 0.4 : inst;
          lastSize = size;
          lastTime = now;
          const info = {
            file: f.path, index: idx, count: pending.length,
            downloaded: size, total, speed: speedEma, paused: ctrl.paused,
          };
          ctrl.last = info;
          report(info);
          return GLib.SOURCE_CONTINUE;
        });
      }
      try {
        let fresh = false;
        while (!ctrl.canceled) {
          if (ctrl.paused) {
            await sleep(250);
            continue;
          }
          const resumable = fileSize(part) > 0;
          const argv = ['curl', '-L', '--fail', '--silent', '--show-error'];
          if (resumable) argv.push('-C', '-');
          argv.push('-o', part, f.url);
          const r = await runTracked(argv, ctrl);
          if (ctrl.canceled) break;
          if (ctrl.paused) continue;
          if (r.exitCode === 0) break;
          // 续传失败（例如服务器不支持 Range）时删掉 .part 重试一次
          if (resumable && !fresh) {
            fresh = true;
            try {
              Gio.File.new_for_path(part).delete(null);
            } catch (e) {
              /* ignore */
            }
            lastSize = 0;
            speedEma = 0;
            lastTime = GLib.get_monotonic_time();
            continue;
          }
          throw new Error(`下载失败 ${f.path}: ${lastLine(r.stderr || r.stdout)}`);
        }
        if (ctrl.canceled) throw new Error('cancelled');
      } finally {
        if (timer) {
          GLib.source_remove(timer);
          timer = 0;
        }
      }
      if (fileSize(part) < (f.minBytes || 1)) throw new Error(`下载文件过小：${f.path}（${fileSize(part)} bytes）`);
      if (f.sha256) {
        try {
          await verifySha256(part, f.sha256, f.path);
        } catch (e) {
          try {
            Gio.File.new_for_path(part).delete(null);
          } catch (x) {
            /* ignore */
          }
          throw e;
        }
      }
      Gio.File.new_for_path(part).move(Gio.File.new_for_path(dest), Gio.FileCopyFlags.OVERWRITE, null, null);
      log(`完成：${f.path}`);
    }
    report({ done: true });
  } catch (e) {
    if (ctrl.canceled) {
      for (const f of files) {
        try {
          Gio.File.new_for_path(GLib.build_filenamev([baseDir, f.path + '.part'])).delete(null);
        } catch (x) {
          /* ignore */
        }
      }
      report({ done: true, canceled: true });
      throw new Error('cancelled');
    }
    report({ done: true, error: true });
    throw e;
  }
}

async function ensureModelFiles(m, log, progress, ctrl) {
  if (!m) return;
  const files = m.files.slice();
  files.push(VAD_MODEL);
  return ensureFilesGeneric(SHARED_MODELS_DIR, files, log, progress, ctrl || getDownloadCtrl(m.id));
}

async function ensureLlmFiles(m, log, progress, ctrl) {
  if (!m) return;
  return ensureFilesGeneric(LLM_DIR, [{
    path: m.file,
    url: m.url,
    sizeBytes: m.sizeBytes,
    minBytes: m.minBytes,
    sha256: m.sha256 || '',
  }], log, progress, ctrl || getDownloadCtrl(m.id));
}

function pauseModelDownload(id) {
  const ctrl = state.downloads[id];
  if (!ctrl) return;
  ctrl.paused = !ctrl.paused;
  if (ctrl.paused && ctrl.proc) {
    try {
      ctrl.proc.send_signal(15);
    } catch (e) {
      logErr(e);
    }
  }
  if (ctrl.last) {
    const baseDir = ctrl.baseDir || SHARED_MODELS_DIR;
    const part = GLib.build_filenamev([baseDir, ctrl.last.file + '.part']);
    const kind = allLlmModels().some(m => m.id === id) ? 'llm-model' : 'asr-model';
    sendToUI({ type: 'progress', id, kind, ...ctrl.last, paused: ctrl.paused, downloaded: fileSize(part) });
  }
  sendToUI({ type: 'toast', text: ctrl.paused ? '已暂停下载' : '继续下载' });
}

function cancelModelDownload(id) {
  const ctrl = state.downloads[id];
  if (!ctrl) return;
  ctrl.canceled = true;
  ctrl.paused = false;
  if (ctrl.proc) {
    try {
      ctrl.proc.send_signal(15);
    } catch (e) {
      logErr(e);
    }
  }
  sendToUI({ type: 'toast', text: '正在取消下载…' });
}

/* ------------------------------ 本地 LLM（llama.cpp + GGUF） ------------------------------ */

function findLlmModel(id) {
  return allLlmModels().find(m => m.id === id) || null;
}

function currentLlmModel() {
  const id = (state.config && state.config.llm && state.config.llm.model) || 'qwen3-0.6b';
  return findLlmModel(id) || defaultLlmModel() || {
    id: 'qwen3-0.6b',
    name: 'Qwen3-0.6B（Q4_K_M）',
    nameEn: 'Qwen3-0.6B (Q4_K_M)',
    file: 'Qwen3-0.6B-Q4_K_M.gguf',
    url: '',
    sizeBytes: 0,
    minBytes: 1,
    sha256: '',
    desc: '',
    descEn: '',
    version: '',
    kind: 'llm-model',
    files: [],
    plugin: { source: 'builtin', version: '', dir: '' },
  };
}

function llmModelPath(m) {
  return GLib.build_filenamev([LLM_DIR, m.file]);
}

function llmModelInstalled(m) {
  return Boolean(m) && fileSize(llmModelPath(m)) >= m.minBytes;
}

function llmPort() {
  const p = Number(state.config && state.config.llm && state.config.llm.port);
  return Number.isInteger(p) && p >= 1024 && p <= 65535 ? p : LLM_DEFAULT_PORT;
}

function llmUrl() {
  return `http://127.0.0.1:${llmPort()}/v1`;
}

function llmHealthUrl() {
  return `http://127.0.0.1:${llmPort()}/health`;
}

function ensureLlmCompose() {
  GLib.mkdir_with_parents(LLM_DIR, 0o755);
  const m = currentLlmModel();
  const yaml = `services:
  llm:
    image: ${LLM_IMAGE}
    container_name: ${LLM_CONTAINER}
    restart: unless-stopped
    security_opt:
      - apparmor=unconfined
    ports:
      - "127.0.0.1:${llmPort()}:${LLM_INNER_PORT}"
    volumes:
      - "${LLM_DIR}:/models:ro"
    command: ["-m", "/models/${m.file}", "--host", "0.0.0.0", "--port", "${LLM_INNER_PORT}", "-c", "8192", "-t", "6", "-ngl", "0", "--alias", "${m.id}"]
`;
  GLib.file_set_contents(LLM_COMPOSE, yaml);
  return LLM_COMPOSE;
}

function llmLog(msg) {
  writeLog(`[llm] ${msg}`);
  sendToUI({ type: 'log', text: msg });
}

function llmStreamOnLine(line) {
  const text = line.length > 300 ? line.slice(0, 300) + '…' : line;
  writeLog(`[llm] ${text}`);
  sendToUI({ type: 'log', text: '  ' + text });
}

async function llmInstallEnv() {
  if (state.busy.size) {
    sendToUI({ type: 'toast', text: '有任务进行中，请稍候' });
    return;
  }
  state.busy.add('llm:env');
  sendBusy();
  const m = currentLlmModel();
  const ctrl = getDownloadCtrl(m.id);
  try {
    llmLog(`安装本地 LLM 环境：${m.name}`);
    const compose = ensureLlmCompose();
    await ensureLlmFiles(m, llmLog, info => sendToUI({ type: 'progress', id: m.id, kind: 'llm-model', ...info }), ctrl);
    llmLog('拉取 llama.cpp 镜像（首次需要下载镜像）…');
    let r = await runCommandStream([DOCKER, 'compose', '-f', compose, 'pull'], llmStreamOnLine);
    if (r.exitCode !== 0) throw new Error('拉取镜像失败，请查看日志');
    llmLog('启动容器…');
    r = await runCommandStream([DOCKER, 'compose', '-f', compose, 'up', '-d', '--force-recreate'], llmStreamOnLine);
    if (r.exitCode !== 0) throw new Error('启动失败，请查看日志');
    llmLog('本地 LLM 环境安装完成');
    sendToUI({ type: 'toast', text: '本地 LLM 环境已就绪' });
  } catch (e) {
    if (e.message === 'cancelled') {
      llmLog('已取消下载');
      sendToUI({ type: 'toast', text: '已取消下载' });
    } else {
      llmLog('安装失败：' + (e.message || e));
      sendToUI({ type: 'toast', text: '安装失败：' + (e.message || e) });
    }
  } finally {
    cleanupDownloadCtrl(m.id);
  }
  state.busy.delete('llm:env');
  sendBusy();
  await refreshStats();
}

async function llmUninstallEnv() {
  if (state.busy.size) {
    sendToUI({ type: 'toast', text: '有任务进行中，请稍候' });
    return;
  }
  state.busy.add('llm:env');
  sendBusy();
  try {
    llmLog('卸载本地 LLM 环境（容器、镜像与模型文件）…');
    await runCommand([DOCKER, 'rm', '-f', LLM_CONTAINER]);
    await runCommand([DOCKER, 'image', 'rm', '-f', LLM_IMAGE]);
    await runCommand(['rm', '-rf', LLM_DIR]);
    llmLog('本地 LLM 环境已卸载');
    sendToUI({ type: 'toast', text: '本地 LLM 已卸载（含模型文件）' });
  } catch (e) {
    llmLog('卸载失败：' + (e.message || e));
  }
  state.busy.delete('llm:env');
  sendBusy();
  await refreshStats();
}

async function llmStart() {
  if (state.busy.size) {
    sendToUI({ type: 'toast', text: '有任务进行中，请稍候' });
    return;
  }
  const m = currentLlmModel();
  if (!llmModelInstalled(m)) {
    sendToUI({ type: 'toast', text: '模型尚未下载，请先下载模型' });
    return;
  }
  state.busy.add('llm:env');
  sendBusy();
  try {
    const compose = ensureLlmCompose();
    llmLog(`启动本地 LLM（${m.name}）…`);
    // 用 compose up -d：容器不存在时创建，已存在但停止时启动，compose 配置变化时重建
    const r = await runCommandStream([DOCKER, 'compose', '-f', compose, 'up', '-d'], llmStreamOnLine);
    if (r.exitCode !== 0) throw new Error(`compose up 失败（退出码 ${r.exitCode}），请查看日志`);
    // 等容器进入 running 并加载完模型（最多 30 秒）
    let status = '';
    let healthy = false;
    for (let i = 0; i < 30; i++) {
      const st = await runCommand([DOCKER, 'inspect', '-f', '{{.State.Status}}', LLM_CONTAINER]);
      status = st.exitCode === 0 ? st.stdout.trim() : '';
      if (status === 'exited' || status === 'dead') break;
      if (status === 'running') {
        const h = await runCommand(['curl', '-s', '--max-time', '2', llmHealthUrl()]);
        const hj = h.exitCode === 0 ? parseJson(h.stdout) : null;
        if (hj && hj.status === 'ok') {
          healthy = true;
          break;
        }
      }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    if (status === 'running') {
      llmLog(healthy ? '本地 LLM 已就绪' : '容器已运行，模型仍在加载');
      sendToUI({ type: 'toast', text: healthy ? '本地 LLM 已启动' : '本地 LLM 容器已启动，模型加载中…' });
    } else {
      // 容器没起来：把最近 30 行容器日志写进应用日志，方便排查
      const logs = await runCommand([DOCKER, 'logs', '--tail', '30', LLM_CONTAINER]);
      const out = `${logs.stdout || ''}${logs.stderr || ''}`.trim();
      if (out) for (const line of out.split('\n').slice(-30)) llmLog('  ' + line);
      throw new Error(`容器未运行（状态：${status || '不存在'}）`);
    }
  } catch (e) {
    llmLog('启动失败：' + (e.message || e));
    sendToUI({ type: 'toast', text: '启动失败：' + (e.message || e) });
  } finally {
    state.busy.delete('llm:env');
    sendBusy();
    await refreshStats();
  }
}

async function llmStop() {
  const r = await runCommand([DOCKER, 'stop', LLM_CONTAINER]);
  if (r.exitCode === 0) sendToUI({ type: 'toast', text: '本地 LLM 已停止' });
  else sendToUI({ type: 'toast', text: '停止失败：' + lastLine(r.stderr || r.stdout) });
  await refreshStats();
}

async function llmSetPort(rawPort) {
  if (state.busy.size) {
    sendToUI({ type: 'toast', text: '有任务进行中，请稍候' });
    return;
  }
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    sendToUI({ type: 'toast', text: '端口无效，请输入 1024–65535 之间的数字' });
    return;
  }
  const oldPort = llmPort();
  if (port === oldPort) {
    sendToUI({ type: 'toast', text: `端口未变化（${port}）` });
    return;
  }
  const conflict = (state.config.services || []).find(s => Number(s.port) === port);
  if (conflict) {
    sendToUI({ type: 'toast', text: `端口 ${port} 已被 ASR 服务「${conflict.name}」使用` });
    return;
  }
  const ss = await runCommand(['ss', '-ltnH', `sport = :${port}`]);
  if (ss.exitCode === 0 && ss.stdout.trim()) {
    sendToUI({ type: 'toast', text: `端口 ${port} 已被占用，请换一个端口` });
    return;
  }
  state.config.llm = state.config.llm || { model: 'qwen3-0.6b' };
  state.config.llm.port = port;
  saveConfig();
  ensureLlmCompose();
  state.busy.add('llm:env');
  sendBusy();
  try {
    const st = await runCommand([DOCKER, 'inspect', '-f', '{{.State.Status}}', LLM_CONTAINER]);
    if (st.exitCode === 0) {
      llmLog(`本地 LLM 端口改为 ${port}，重建容器…`);
      const r = await runCommandStream([DOCKER, 'compose', '-f', LLM_COMPOSE, 'up', '-d', '--force-recreate'], llmStreamOnLine);
      if (r.exitCode !== 0) throw new Error(`重建容器失败（退出码 ${r.exitCode}），请查看日志`);
      llmLog(`已保存端口 ${port}，容器已重建`);
      sendToUI({ type: 'toast', text: `已保存端口 ${port}，容器已重建` });
    } else {
      sendToUI({ type: 'toast', text: `已保存端口 ${port}（容器尚未创建，下次启动生效）` });
    }
  } catch (e) {
    llmLog('保存端口失败：' + (e.message || e));
    sendToUI({ type: 'toast', text: '保存端口失败：' + (e.message || e) });
  } finally {
    state.busy.delete('llm:env');
    sendBusy();
    await refreshStats();
  }
}

async function llmSelectModel(id) {
  const m = findLlmModel(id);
  if (!m) return;
  if (state.busy.size) {
    sendToUI({ type: 'toast', text: '有任务进行中，请稍候' });
    return;
  }
  if (!llmModelInstalled(m)) {
    sendToUI({ type: 'toast', text: '该模型尚未下载，请先点「下载」' });
    return;
  }
  state.config.llm = state.config.llm || { model: 'qwen3-0.6b' };
  state.config.llm.model = id;
  saveConfig();
  {
    const ai = state.ai || loadAiConfig();
    ai.activeId = `local:${id}`;
    state.ai = ai;
    saveAiConfig(ai);
  }
  ensureLlmCompose();
  state.busy.add('llm:env');
  sendBusy();
  try {
    const st = await runCommand([DOCKER, 'inspect', '-f', '{{.State.Status}}', LLM_CONTAINER]);
    if (st.exitCode === 0) {
      llmLog(`切换本地 LLM 模型为 ${m.name}并重启容器…`);
      const r = await runCommandStream([DOCKER, 'compose', '-f', LLM_COMPOSE, 'up', '-d', '--force-recreate'], llmStreamOnLine);
      if (r.exitCode !== 0) throw new Error('重启失败，请查看日志');
    }
    llmLog(`已选择模型：${m.name}`);
    sendToUI({ type: 'toast', text: `已切换到 ${m.name}` });
  } catch (e) {
    llmLog('切换失败：' + (e.message || e));
    sendToUI({ type: 'toast', text: '切换失败：' + (e.message || e) });
  }
  state.busy.delete('llm:env');
  sendBusy();
  await refreshStats();
}

async function llmDownloadModel(id) {
  const m = findLlmModel(id);
  if (!m || state.busy.has('llm:model:' + id)) return;
  if (llmModelInstalled(m)) {
    sendToUI({ type: 'toast', text: '模型已下载' });
    return;
  }
  state.busy.add('llm:model:' + id);
  sendBusy();
  const log = msg => {
    writeLog(`[llm ${id}] ${msg}`);
    sendToUI({ type: 'log', text: msg });
  };
  const ctrl = getDownloadCtrl(id);
  log(`下载本地 LLM 模型：${m.name}`);
  try {
    await ensureLlmFiles(m, log, info => sendToUI({ type: 'progress', id, kind: 'llm-model', ...info }), ctrl);
    log('模型下载完成');
    sendToUI({ type: 'toast', text: `${m.name} 下载完成` });
  } catch (e) {
    if (ctrl.canceled) {
      log('已取消下载');
      sendToUI({ type: 'toast', text: '已取消下载' });
    } else {
      log('下载失败：' + (e.message || e));
      sendToUI({ type: 'toast', text: '下载失败：' + (e.message || e) });
    }
  } finally {
    cleanupDownloadCtrl(id);
  }
  state.busy.delete('llm:model:' + id);
  sendBusy();
  await refreshStats();
}

async function llmDeleteModel(id) {
  const m = findLlmModel(id);
  if (!m || state.busy.size) return;
  if ((state.config.llm && state.config.llm.model) === id) {
    sendToUI({ type: 'toast', text: '该模型是当前使用的本地模型，请先切换再删除' });
    return;
  }
  {
    const ai = state.ai || loadAiConfig();
    if (ai.activeId === `local:${id}`) {
      sendToUI({ type: 'toast', text: '该模型是当前校对模型，请先切换到其它模型再删除' });
      return;
    }
  }
  state.busy.add('llm:model:' + id);
  sendBusy();
  const log = msg => {
    writeLog(`[llm ${id}] ${msg}`);
    sendToUI({ type: 'log', text: msg });
  };
  try {
    await runCommand(['rm', '-f', llmModelPath(m)]);
    log(`已删除模型文件：${m.file}`);
    sendToUI({ type: 'toast', text: `${m.name} 已删除` });
  } catch (e) {
    log('删除失败：' + (e.message || e));
  }
  state.busy.delete('llm:model:' + id);
  sendBusy();
  await refreshStats();
}


/* ------------------------------ 状态 ------------------------------ */

const state = {
  config: null,
  window: null,
  webview: null,
  overlay: null,
  overlayLayerShell: false,
  overlayView: null,
  views: new Set(),
  readyViews: new Set(),
  uiReady: false,
  statsTimer: 0,
  statsBusy: false,
  recording: false,
  transcribing: false,
  session: 0,
  recorder: null,
  pcmPath: null,
  wavPath: null,
  partialTimer: 0,
  partialBusy: false,
  partialPaused: false,
  errorNotified: false,
  serviceRunning: false,
  recordingService: null,
  lastText: '',
  stopPromise: null,
  quitting: false,
  backgroundHintShown: false,
  controlExport: null,
  overlayClosing: false,
  ai: null,
  downloads: {},
  busy: new Set(),
  distro: null,
  depsBusy: false,
  depsBusyTarget: '',
  pluginFetching: false,
  pluginHooks: {},
  pluginInited: false,
  tuximBusConn: null,
  tuximPresent: false,
  tuximWatch: 0,
  tuximWatchInit: false,
};

/* ------------------------------ WebKit 桥接 ------------------------------ */

function sendToView(view, message) {
  if (!view) return;
  if (typeof view.sendOverlayMessage === 'function') {
    view.sendOverlayMessage(message);
    return;
  }
  const json = JSON.stringify(message).replace(/</g, '\\u003c');
  const script = `window.__asrNative && window.__asrNative(${json});`;
  view.evaluate_javascript(script, -1, null, null, null, (v, res) => {
    try {
      v.evaluate_javascript_finish(res);
    } catch (e) {
      /* 页面可能正在卸载，忽略 */
    }
  });
}

function sendToUI(message) {
  for (const view of state.readyViews) sendToView(view, message);
}

function sendBusy() {
  sendToUI({ type: 'busy', busy: [...state.busy] });
}

async function setClipboard(text) {
  // Wayland 下用 wl-copy 更可靠（Gdk 剪贴板在某些情况下对 wl-paste 不可见）。
  // wl-copy 会 fork 一个后台进程持有剪贴板，所以用静默方式启动并等父进程退出。
  const r = await runQuiet(['wl-copy', String(text)]);
  if (r.exitCode === 0) {
    await sleep(60);
    return;
  }
  const display = Gdk.Display.get_default();
  if (display) display.get_clipboard().set(text);
}

/** 读取当前剪贴板的文本内容（用于注入后还原）；读不到或内容太大时返回 null。 */
const CLIPBOARD_RESTORE_MAX_CHARS = 200000;

async function getClipboardText() {
  try {
    const r = await runCommand(['wl-paste', '--no-newline']);
    if (r.exitCode !== 0) return null;
    const text = r.stdout ?? '';
    if (text.length > CLIPBOARD_RESTORE_MAX_CHARS) return null;
    return text;
  } catch (e) {
    return null;
  }
}

function notify(title, body) {
  runCommand([
    'notify-send', '-a', 'ASR 语音输入法', '-i', GLib.build_filenamev([APP_DIR, 'asr.svg']), title, body,
  ]).catch(logErr);
}

function cleanupTempFiles() {
  for (const p of [state.pcmPath, state.wavPath]) {
    if (!p) continue;
    try {
      Gio.File.new_for_path(p).delete(null);
    } catch (e) {
      /* ignore */
    }
  }
  state.pcmPath = null;
  state.wavPath = null;
}

/* ------------------------------ 服务统计 ------------------------------ */

async function refreshStats() {
  if (state.statsBusy) return;
  state.statsBusy = true;
  try {
    const cfg = state.config;
    const active = getActiveService();

    let deps = null;
    try {
      deps = await checkDeps();
    } catch (e) {
      logErr(e);
      deps = { docker: { ok: false, reason: 'missing', binary: false, daemon: false, compose: false, detail: '', cmd: '', canAuto: false }, ydotool: { ok: true, canAuto: false, cmd: '' }, busy: false, busyTarget: '' };
    }

    const [ps, imgs] = await Promise.all([
      runCommand([DOCKER, 'ps', '-a', '--format', '{{.Names}}\t{{.State}}']),
      runCommand([DOCKER, 'images', '--format', '{{.Repository}}:{{.Tag}}']),
    ]);
    const containerStates = {};
    for (const line of (ps.stdout || '').trim().split('\n')) {
      const [n, st] = line.split('\t');
      if (n) containerStates[n] = (st || '').trim();
    }
    const imageSet = new Set((imgs.stdout || '').trim().split('\n').map(s => s.trim()).filter(Boolean));

    let service = null;
    let storage = null;
    if (active) {
      const [inspect, stats, health, models, image, df] = await Promise.all([
        runCommand([DOCKER, 'inspect', '-f', '{{.State.Status}}', active.container]),
        runCommand([DOCKER, 'stats', '--no-stream', '--format', '{{json .}}', active.container]),
        runCommand(['curl', '-s', '--max-time', '2', `${active.url}/health`]),
        runCommand(['du', '-sb', SHARED_MODELS_DIR]),
        runCommand([DOCKER, 'image', 'inspect', '-f', '{{.Size}}', active.image]),
        runCommand(['df', '-B1', '--output=avail', active.dir]),
      ]);
      const stateStr = inspect.exitCode === 0 ? inspect.stdout.trim() : 'missing';
      const healthJson = health.exitCode === 0 ? parseJson(health.stdout) : null;
      const healthy = Boolean(healthJson && healthJson.status === 'ok');
      state.serviceRunning = stateStr === 'running' && healthy;
      const statsJson = stats.exitCode === 0 ? parseJson(stats.stdout.trim()) : null;
      service = {
        id: active.id,
        state: stateStr,
        running: stateStr === 'running',
        healthy,
        cpu: statsJson ? statsJson.CPUPerc : null,
        memUsage: statsJson ? statsJson.MemUsage : null,
        memPerc: statsJson ? statsJson.MemPerc : null,
        netIO: statsJson ? statsJson.NetIO : null,
        blockIO: statsJson ? statsJson.BlockIO : null,
        pids: statsJson ? statsJson.PIDs : null,
        url: active.url,
        container: active.container,
        model: active.model || 'sense-voice',
        modelName: (findModel(active.model) || defaultModel() || { name: '—' }).name,
        loadedModelType: healthJson ? healthJson.model_type || null : null,
        loadedModel: healthJson ? healthJson.model || null : null,
      };
      const modelsBytes = parseInt((models.stdout || '').split(/\s+/)[0], 10);
      const imageBytes = parseInt((image.stdout || '').trim(), 10);
      const dfLines = (df.stdout || '').trim().split('\n');
      const diskFreeBytes = parseInt(dfLines[dfLines.length - 1], 10);
      storage = {
        modelsBytes: Number.isFinite(modelsBytes) ? modelsBytes : null,
        imageBytes: Number.isFinite(imageBytes) ? imageBytes : null,
        diskFreeBytes: Number.isFinite(diskFreeBytes) ? diskFreeBytes : null,
      };
    } else {
      state.serviceRunning = false;
    }

    const kbs = await readCustomKeybindings();
    const shortcutInstalled = Array.isArray(kbs) ? kbs.includes(SHORTCUT_PATH) : false;
    let shortcutBinding = cfg.shortcut ? cfg.shortcut.binding : DEFAULT_BINDING;
    if (shortcutInstalled) {
      const b = await runCommand(['gsettings', 'get', SHORTCUT_KEY_SCHEMA, 'binding']);
      if (b.exitCode === 0) {
        try {
          shortcutBinding = GLib.Variant.parse(new GLib.VariantType('s'), b.stdout.trim(), null, null).deepUnpack();
        } catch (e) {
          /* 忽略 */
        }
      }
    }

    const services = cfg.services.map(s => {
      const st = containerStates[s.container] || 'missing';
      return {
        id: s.id,
        name: s.name,
        port: s.port,
        url: s.url,
        container: s.container,
        image: s.image,
        builtin: Boolean(s.builtin),
        active: s.id === cfg.active,
        containerState: st,
        running: st === 'running',
        imageExists: imageSet.has(s.image),
        dirExists: GLib.file_test(s.dir, GLib.FileTest.EXISTS),
        installed: imageSet.has(s.image) || st === 'running',
        model: s.model || 'sense-voice',
      };
    });

    const models = allModels().map(m => ({
      id: m.id,
      name: m.name,
      nameEn: m.nameEn || m.name,
      type: m.type,
      quantization: m.quantization || '',
      desc: m.desc || '',
      descEn: m.descEn || '',
      version: m.version || '',
      hotwords: Boolean(m.hotwords),
      capabilities: m.capabilities || [],
      source: m.plugin ? m.plugin.source : 'builtin',
      hasScript: Boolean(m.script),
      totalBytes: modelTotalBytes(m),
      installed: modelInstalled(m),
      selected: Boolean(active && (active.model || 'sense-voice') === m.id),
      usedBy: cfg.services
        .filter(s => (s.model || 'sense-voice') === m.id)
        .map(s => s.name),
      files: m.files.map(f => ({
        path: f.path,
        sizeBytes: f.sizeBytes || f.minBytes,
        installed: modelFileInstalled(f),
      })),
    }));
    const vad = {
      installed: fileSize(GLib.build_filenamev([SHARED_MODELS_DIR, VAD_MODEL.path])) >= VAD_MODEL.minBytes,
      sizeBytes: VAD_MODEL.sizeBytes,
    };

    const llmModel = currentLlmModel();
    const llmSt = containerStates[LLM_CONTAINER] || 'missing';
    const llmHealth = llmSt === 'running'
      ? await runCommand(['curl', '-s', '--max-time', '2', llmHealthUrl()])
      : null;
    const llmHealthJson = llmHealth && llmHealth.exitCode === 0 ? parseJson(llmHealth.stdout) : null;
    const llmHealthy = Boolean(llmHealthJson && llmHealthJson.status === 'ok');
    const llm = {
      container: LLM_CONTAINER,
      image: LLM_IMAGE,
      url: llmUrl(),
      port: llmPort(),
      containerState: llmSt,
      running: llmSt === 'running',
      healthy: llmHealthy,
      imageExists: imageSet.has(LLM_IMAGE),
      installed: imageSet.has(LLM_IMAGE) || llmSt === 'running',
      model: llmModel.id,
      modelName: llmModel.name,
      modelInstalled: llmModelInstalled(llmModel),
      models: allLlmModels().map(m => ({
        id: m.id,
        name: m.name,
        nameEn: m.nameEn || m.name,
        file: m.file,
        desc: m.desc || '',
        descEn: m.descEn || '',
        version: m.version || '',
        source: m.plugin ? m.plugin.source : 'builtin',
        totalBytes: m.sizeBytes || m.minBytes || 0,
        installed: llmModelInstalled(m),
        selected: llmModel.id === m.id,
      })),
    };

    sendToUI({
      type: 'stats',
      service,
      storage,
      services,
      models,
      vad,
      llm,
      deps,
      plugins: {
        apiVersion: PLUGIN_API_VERSION,
        indexUrl: PLUGIN_INDEX ? PLUGIN_INDEX.url : PLUGIN_INDEX_URLS[0],
        indexUrls: PLUGIN_INDEX_URLS,
        ok: Boolean(PLUGIN_INDEX && PLUGIN_INDEX.ok),
        fromCache: Boolean(PLUGIN_INDEX && PLUGIN_INDEX.fromCache),
        error: PLUGIN_INDEX ? PLUGIN_INDEX.error || '' : '',
        fetchedAt: PLUGIN_INDEX ? PLUGIN_INDEX.fetchedAt || 0 : 0,
        fetching: Boolean(state.pluginFetching),
        entries: pluginEntries(),
      },
      vadSettings: cfg.vad,
      ai: (() => {
        const aiCfg = state.ai || loadAiConfig();
        const activeAi = activeAiModel();
        return {
          activeId: aiCfg.activeId || '',
          prompt: aiCfg.prompt || DEFAULT_AI_PROMPT,
          active: activeAi ? {
            kind: activeAi.kind,
            id: activeAi.id,
            name: activeAi.name || activeAi.model || '',
            base_url: activeAi.base_url || '',
            model: activeAi.model || '',
            has_key: Boolean(activeAi.api_key),
          } : null,
          models: aiCloudModels(aiCfg).map(m => ({
            id: m.id,
            name: m.name || '',
            base_url: m.base_url || '',
            model: m.model || '',
            has_key: Boolean(m.api_key),
          })),
          // 兼容旧字段
          base_url: activeAi ? activeAi.base_url : '',
          model: activeAi ? activeAi.model : '',
          has_key: Boolean(activeAi && activeAi.api_key),
        };
      })(),
      shortcut: { installed: shortcutInstalled, binding: shortcutBinding },
      inject: { restoreClipboard: !cfg.inject || cfg.inject.restoreClipboard !== false, method: injectMethod(), tuximPresent: Boolean(state.tuximPresent) },
      overlay: (() => {
        const wayland = Boolean(GLib.getenv('WAYLAND_DISPLAY')) || String(GLib.getenv('XDG_SESSION_TYPE') || '').toLowerCase() === 'wayland';
        const helper = overlayHelperConfigured();
        const layerShell = overlayLayerShellAvailable();
        const mode = state.overlay ? state.overlay.mode : (helper ? 'x11-helper' : (layerShell ? 'layer-shell' : 'gtk-window'));
        const fam = deps && deps.distro ? deps.distro.family : '';
        const cmd = fam === 'fedora'
          ? 'sudo dnf install xorg-x11-server-Xwayland'
          : fam === 'arch'
            ? 'sudo pacman -S xorg-xwayland'
            : 'sudo apt install xwayland';
        return {
          wayland,
          mode,
          helper,
          layerShell,
          focusSafe: mode === 'x11-helper' || mode === 'layer-shell',
          cmd,
        };
      })(),
      correct: { enabled: Boolean(cfg.correct && cfg.correct.enabled) },
      wizard: { completed: Boolean(cfg.wizard && cfg.wizard.completed) },
      autostart: { enabled: autostartEnabled() },
      history: historyForUI(),
      replacementsText: replacementsToText(cfg.replacements),
      replacementsCount: (cfg.replacements || []).length,
      replacementsFuzzy: cfg.replacementsFuzzy !== false,
      busy: [...state.busy],
    });
  } finally {
    state.statsBusy = false;
  }
}

/* ------------------------------ 服务启停 / 选择 / 添加 ------------------------------ */

async function startService(id) {
  const svc = findService(id || state.config.active);
  if (!svc) return;
  if (state.recording) cancelRecording();
  sendToUI({ type: 'toast', text: `正在启动 ${svc.name}…` });
  await syncHotwordsFile(svc);
  const compose = GLib.build_filenamev([svc.dir, 'docker-compose.yml']);
  const r = await runCommand([DOCKER, 'compose', '-f', compose, 'up', '-d']);
  if (r.exitCode === 0) sendToUI({ type: 'toast', text: `${svc.name} 已启动` });
  else sendToUI({ type: 'toast', text: '启动失败：' + lastLine(r.stderr || r.stdout) });
  await refreshStats();
}

async function stopService(id) {
  const svc = findService(id || state.config.active);
  if (!svc) return;
  if (state.recording) cancelRecording();
  sendToUI({ type: 'toast', text: `正在停止 ${svc.name}…` });
  const r = await runCommand([DOCKER, 'stop', svc.container]);
  if (r.exitCode === 0) sendToUI({ type: 'toast', text: `${svc.name} 已停止` });
  else sendToUI({ type: 'toast', text: '停止失败：' + lastLine(r.stderr || r.stdout) });
  await refreshStats();
}

function selectService(id) {
  if (!findService(id)) return;
  if (state.recording) cancelRecording();
  state.config.active = id;
  saveConfig();
  refreshStats().catch(logErr);
}

function addService(payload) {
  const cfg = state.config;
  const cleanName = String(payload.name || '').trim();
  const p = parseInt(payload.port, 10);
  if (!cleanName) {
    sendToUI({ type: 'toast', text: '请输入服务名称' });
    return;
  }
  if (!Number.isInteger(p) || p < 1024 || p > 65535) {
    sendToUI({ type: 'toast', text: '端口需为 1024-65535 的整数' });
    return;
  }
  if (cfg.services.some(s => s.port === p)) {
    sendToUI({ type: 'toast', text: `端口 ${p} 已被其他服务占用` });
    return;
  }
  let id = slugify(cleanName);
  if (!id || cfg.services.some(s => s.id === id)) id = 'svc-' + Date.now().toString(36);
  while (cfg.services.some(s => s.id === id)) id += '-' + Math.floor(Math.random() * 100);
  const svc = {
    id,
    name: cleanName,
    dir: GLib.build_filenamev([APP_SERVICES_DIR, id]),
    container: `asr-${id}`,
    image: `asr-${id}:local`,
    url: `http://127.0.0.1:${p}`,
    port: p,
    modelsDir: SHARED_MODELS_DIR,
    model: (getActiveService() && getActiveService().model) || 'sense-voice',
    builtin: false,
  };
  try {
    ensureServiceFiles(svc);
  } catch (e) {
    sendToUI({ type: 'toast', text: '创建服务目录失败：' + (e.message || e) });
    return;
  }
  cfg.services.push(svc);
  cfg.active = id;
  saveConfig();
  sendToUI({ type: 'toast', text: `已添加服务「${cleanName}」，请点击「安装环境」` });
  refreshStats().catch(logErr);
}

/* ------------------------------ 环境安装 / 卸载 ------------------------------ */

/* ---------- 模型下载 / 删除 / 选择 ---------- */

/** 支持解码期热词的模型：把词典里的纯汉字词条写入模型目录下的 hotwords.txt。 */
function collectDecodingHotwords() {
  const rules = (state.config && state.config.replacements) || [];
  const words = [];
  for (const r of rules) {
    const w = r.hotword ? r.from : r.to;
    if (!w) continue;
    const clean = String(w).replace(/\s+/g, '');
    if (!clean || !/^[\u4e00-\u9fff]+$/.test(clean)) continue; // cjkchar 热词只收纯汉字
    if (clean.length > 12) continue;
    if (!words.includes(clean)) words.push(clean);
  }
  return words.slice(0, 200);
}

async function syncHotwordsFile(svcArg) {
  const svc = svcArg || getActiveService();
  if (!svc) return;
  const m = findModel(svc.model);
  if (!m || !m.hotwords || !m.files || !m.files.length) return;
  const dir = GLib.build_filenamev([SHARED_MODELS_DIR, GLib.path_get_dirname(m.files[0].path)]);
  if (!GLib.file_test(dir, GLib.FileTest.IS_DIR)) return; // 模型还没下载
  try {
    const words = collectDecodingHotwords();
    const path = GLib.build_filenamev([dir, 'hotwords.txt']);
    const next = words.join('\n') + (words.length ? '\n' : '');
    let prev = '';
    try {
      const [ok, data] = GLib.file_get_contents(path);
      if (ok && data) prev = new TextDecoder().decode(data);
    } catch (e) {
      /* 文件还不存在 */
    }
    if (prev === next) return;
    GLib.file_set_contents(path, next);
    writeLog(`hotwords synced: ${words.length} words -> ${path}`);
  } catch (e) {
    logErr(e);
  }
}

async function applyServiceRuntime(svc, log) {
  if (state.recording) cancelRecording();
  await syncHotwordsFile(svc);
  const compose = ensureServiceFiles(svc);
  const onLine = line => {
    const text = line.length > 300 ? line.slice(0, 300) + '…' : line;
    writeLog(`[apply ${svc.id}] ${text}`);
    sendToUI({ type: 'log', text: '  ' + text });
  };
  if (currentBuildHash(svc) !== templateHash()) {
    log('服务代码已更新，构建镜像…');
    const r = await runCommandStream([DOCKER, 'compose', '-f', compose, 'build'], onLine);
    if (r.exitCode !== 0) throw new Error('构建失败，请查看日志');
    writeBuildHash(svc);
  }
  log('应用配置并重启服务…');
  const r = await runCommandStream([DOCKER, 'compose', '-f', compose, 'up', '-d', '--force-recreate'], onLine);
  if (r.exitCode !== 0) throw new Error('启动失败，请查看日志');
}

async function applyVadSettings(payload) {
  if (state.busy.size) {
    sendToUI({ type: 'toast', text: '有任务进行中，请稍候' });
    return;
  }
  const num = (v, def) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : def;
  };
  const threshold = num(payload.threshold, 0.5);
  const minSilence = num(payload.min_silence_duration, 0.4);
  const minSpeech = num(payload.min_speech_duration, 0.25);
  const maxSpeech = num(payload.max_speech_duration, 20);
  if (threshold < 0.01 || threshold > 0.99) {
    sendToUI({ type: 'toast', text: 'VAD 阈值需在 0.01 ~ 0.99 之间' });
    return;
  }
  if (minSilence < 0.05 || minSilence > 5) {
    sendToUI({ type: 'toast', text: '静音最短时长需在 0.05 ~ 5 秒之间' });
    return;
  }
  if (minSpeech < 0.05 || minSpeech > 5) {
    sendToUI({ type: 'toast', text: '语音最短时长需在 0.05 ~ 5 秒之间' });
    return;
  }
  if (maxSpeech < 1 || maxSpeech > 60) {
    sendToUI({ type: 'toast', text: '语音最长时长需在 1 ~ 60 秒之间' });
    return;
  }
  state.config.vad = {
    threshold,
    min_silence_duration: minSilence,
    min_speech_duration: minSpeech,
    max_speech_duration: maxSpeech,
    auto_gain: Boolean(payload.auto_gain),
  };
  saveConfig();
  state.busy.add('vad');
  sendBusy();
  const log = msg => {
    writeLog(`[vad] ${msg}`);
    sendToUI({ type: 'log', text: msg });
  };
  log(`保存 VAD 设置：threshold=${threshold}，min_silence=${minSilence}，min_speech=${minSpeech}，max_speech=${maxSpeech}，auto_gain=${state.config.vad.auto_gain}`);
  try {
    for (const svc of state.config.services) {
      ensureServiceFiles(svc);
      const st = await runCommand([DOCKER, 'inspect', '-f', '{{.State.Status}}', svc.container]);
      const running = st.exitCode === 0 && st.stdout.trim() === 'running';
      if (running) {
        log(`重启 ${svc.name} 以应用设置…`);
        await applyServiceRuntime(svc, log);
      }
    }
    log('VAD 设置已应用');
    sendToUI({ type: 'toast', text: 'VAD 设置已保存并应用' });
  } catch (e) {
    log('应用失败：' + (e.message || e));
    sendToUI({ type: 'toast', text: '应用失败：' + (e.message || e) });
  }
  state.busy.delete('vad');
  sendBusy();
  await refreshStats();
}

/* ---------- 通用 LLM 对话（智能纠错复用 AI 总结的接口配置） ---------- */

const DEFAULT_CORRECT_PROMPT =
  '你是语音识别（ASR）文本的校对器。输入是一段 ASR 转写文本（可能中英混合）。' +
  '只做一件事：找出明显的同音字、近音字、专有名词或术语错写并改正；其它一律保持原样。\n' +
  '规则：\n' +
  '1) 只允许替换个别错误的字或词；不要改写句子、不要调整语序、不要增删内容、不要换近义词或“润色”。\n' +
  '2) 保留原文的标点、空格、数字和英文大小写；原文没有标点就不要自己加标点，模型已给出的标点照抄。\n' +
  '3) 拿不准的地方不要改；如果原文没有明显错误，原样输出、一字不改。\n' +
  '4) 不要解释、不要编号、不要输出引号或“修正后：”之类的前缀，只输出最终文本。\n' +
  '5) 保持原文语言（中文用简体）。\n' +
  '如果提供了词汇表，只有读音相同或相近时才改成词汇表中的写法；读音不接近不要强行替换。';

/** 把用户词典里的目标词收集成词汇表（给纠错提示用）。 */
function hotwordVocabulary() {
  const rules = (state.config && state.config.replacements) || [];
  const words = [];
  for (const r of rules) {
    const w = r.hotword ? r.from : r.to;
    if (w && !words.includes(w)) words.push(w);
  }
  return words.slice(0, 100);
}

/** OpenAI 兼容 chat/completions 调用，返回 assistant 文本。 */
async function aiChat(systemPrompt, userText, timeoutSec = 30, temperature = 0.1) {
  const provider = activeAiModel();
  if (!provider || !provider.base_url || !provider.model) throw new Error('未配置 AI 模型');
  if (provider.kind === 'local') {
    const m = findLlmModel(provider.id);
    if (!m || !llmModelInstalled(m)) throw new Error('本地模型尚未下载，请先在「AI 校正」里下载');
    const st = await runCommand([DOCKER, 'inspect', '-f', '{{.State.Status}}', LLM_CONTAINER]);
    if (st.exitCode !== 0 || st.stdout.trim() !== 'running') {
      throw new Error('本地 LLM 未启动，请先在「AI 校正」里启动本地运行环境');
    }
  } else if (!provider.api_key) {
    throw new Error('当前云端模型还没有填写 API Key');
  }
  const base = String(provider.base_url).replace(/\/+$/, '');
  const url = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
  const body = JSON.stringify({
    model: provider.model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userText },
    ],
    temperature,
    stream: false,
  });
  const tmp = GLib.get_tmp_dir();
  const bodyPath = GLib.build_filenamev([tmp, `asr-chat-${Date.now()}.json`]);
  const respPath = bodyPath.replace(/\.json$/, '.resp');
  GLib.file_set_contents(bodyPath, body);
  let r;
  try {
    r = await runCommand([
      'curl', '-sS', '--max-time', String(timeoutSec),
      '-o', respPath, '-w', '%{http_code}',
      '-H', 'Content-Type: application/json',
      '-H', `Authorization: Bearer ${provider.api_key || ''}`,
      '--data-binary', `@${bodyPath}`,
      url,
    ]);
  } finally {
    try {
      Gio.File.new_for_path(bodyPath).delete(null);
    } catch (e) {
      /* ignore */
    }
  }
  let respText = '';
  try {
    const [ok, data] = GLib.file_get_contents(respPath);
    if (ok && data) respText = new TextDecoder().decode(data);
  } catch (e) {
    /* ignore */
  }
  try {
    Gio.File.new_for_path(respPath).delete(null);
  } catch (e) {
    /* ignore */
  }
  if (r.exitCode !== 0) throw new Error(lastLine(r.stderr) || 'curl 请求失败');
  const httpCode = parseInt((r.stdout || '').trim(), 10);
  let data = null;
  try {
    data = JSON.parse(respText);
  } catch (e) {
    /* ignore */
  }
  if (httpCode < 200 || httpCode >= 300) {
    const msg = (data && data.error && (data.error.message || data.error)) || `HTTP ${httpCode}`;
    throw new Error(String(msg));
  }
  if (data && data.error) throw new Error(data.error.message || String(data.error));
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') throw new Error('AI 返回格式异常');
  return content;
}

/** 带上限的字符级编辑距离（超过 cap 提前返回 cap+1），用于判断纠错是否改动过大。 */
function editDistanceCapped(a, b, cap) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  const prev = new Array(b.length + 1);
  const cur = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i;
    let rowMin = cur[0];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (cur[j] < rowMin) rowMin = cur[j];
    }
    if (rowMin > cap) return cap + 1;
    for (let j = 0; j <= b.length; j++) prev[j] = cur[j];
  }
  return prev[b.length];
}

const CORRECT_REFUSAL_RE =
  /^(抱歉|对不起|作为(一个)?(AI|人工智能|语言模型)|我无法|无法(完成|提供)|以下(是|为)修正|说明[:：]|注[:：])/;

/**
 * 转写智能纠错：只接受“最小改动”的结果。
 * 返回 { text, skipped }：skipped 为 '' 表示采用（或 text 为空表示放弃），
 * 否则为 'too-large' | 'refusal' | 'empty' 之一。
 */
async function aiCorrect(text) {
  const vocab = hotwordVocabulary();
  const sys =
    DEFAULT_CORRECT_PROMPT + (vocab.length ? `\n\n词汇表（优先使用这些写法）：${vocab.join('、')}` : '');
  const out = await aiChat(sys, text, 25);
  let fixed = String(out || '').trim();
  fixed = fixed.replace(/^```[a-zA-Z]*\s*\n?/, '').replace(/```\s*$/, '').trim();
  fixed = fixed.replace(/^(修正后|纠错后|结果)[:：]\s*/, '').trim();
  if (fixed.length > 1 && ((fixed.startsWith('"') && fixed.endsWith('"')) || (fixed.startsWith('“') && fixed.endsWith('”')))) {
    fixed = fixed.slice(1, -1).trim();
  }
  if (!fixed) return { text: '', skipped: 'empty' };
  if (CORRECT_REFUSAL_RE.test(fixed) || (/\n\s*\n/.test(fixed) && fixed.length > text.length * 1.5)) {
    writeLog(`智能纠错已放弃（模型返回说明文字）：${fixed.slice(0, 80)}`);
    return { text: '', skipped: 'refusal' };
  }
  // 改动过大就放弃：长度变化超过 50% 或字符编辑距离超过 max(4, 20% 原文长度)
  const maxEdits = Math.max(4, Math.ceil(text.length * 0.2));
  if (
    fixed.length > text.length * 1.5 + 5 ||
    fixed.length < text.length * 0.5 - 5 ||
    editDistanceCapped(text, fixed, maxEdits) > maxEdits
  ) {
    writeLog(`智能纠错已放弃（改动过大，保留原文）：${text.slice(0, 40)} -> ${fixed.slice(0, 40)}`);
    return { text: '', skipped: 'too-large' };
  }
  return { text: fixed, skipped: '' };
}

/* ---------- AI 总结 ---------- */

function saveAiSettings(payload) {
  const ai = state.ai || loadAiConfig();
  if (payload && typeof payload.prompt === 'string') {
    ai.prompt = payload.prompt.trim() || DEFAULT_AI_PROMPT;
  }
  state.ai = ai;
  saveAiConfig(ai);
  sendToUI({ type: 'toast', text: 'AI 设置已保存' });
  refreshStats().catch(logErr);
}

function saveCloudModel(payload) {
  const ai = state.ai || loadAiConfig();
  const id = String((payload && payload.id) || '').trim();
  const baseUrl = String((payload && payload.base_url) || '').trim();
  const model = String((payload && payload.model) || '').trim();
  const name = String((payload && payload.name) || '').trim();
  const keyInput = String((payload && payload.api_key) || '').trim();
  if (!/^https?:\/\//.test(baseUrl)) {
    sendToUI({ type: 'toast', text: '请填写正确的 Base URL（http:// 或 https:// 开头）' });
    return;
  }
  if (!model) {
    sendToUI({ type: 'toast', text: '请填写模型名' });
    return;
  }
  if (id) {
    const entry = cloudModelById(ai, id);
    if (!entry) {
      sendToUI({ type: 'toast', text: '找不到要编辑的云端模型' });
      return;
    }
    entry.name = name || entry.name || hostLabel(baseUrl) || model;
    entry.base_url = baseUrl;
    entry.model = model;
    if (keyInput) entry.api_key = keyInput;
    saveAiConfig(ai);
    sendToUI({ type: 'toast', text: `已保存云端模型：${entry.name}` });
  } else {
    const entry = normalizeCloudModel({ id: `m-${Date.now().toString(36)}`, name, base_url: baseUrl, model, api_key: keyInput }, aiCloudModels(ai).length);
    ai.models = aiCloudModels(ai).concat([entry]);
    if (!ai.activeId) ai.activeId = `cloud:${entry.id}`;
    saveAiConfig(ai);
    sendToUI({ type: 'toast', text: `已添加云端模型：${entry.name}` });
  }
  refreshStats().catch(logErr);
}

function deleteCloudModel(id) {
  const ai = state.ai || loadAiConfig();
  const entry = cloudModelById(ai, id);
  if (!entry) return;
  if (ai.activeId === `cloud:${id}`) {
    sendToUI({ type: 'toast', text: '当前正在使用这个模型，请先切换到其它模型再删除' });
    return;
  }
  ai.models = aiCloudModels(ai).filter(m => m.id !== id);
  saveAiConfig(ai);
  sendToUI({ type: 'toast', text: `已删除云端模型：${entry.name}` });
  refreshStats().catch(logErr);
}

async function selectAiModel(ref) {
  if (state.busy.size) {
    sendToUI({ type: 'toast', text: '有任务进行中，请稍候' });
    return;
  }
  const parsed = parseActiveRef(ref);
  if (!parsed) return;
  if (parsed.kind === 'local') {
    await llmSelectModel(parsed.id);
    return;
  }
  const ai = state.ai || loadAiConfig();
  const entry = cloudModelById(ai, parsed.id);
  if (!entry) {
    sendToUI({ type: 'toast', text: '找不到这个云端模型' });
    return;
  }
  ai.activeId = `cloud:${entry.id}`;
  state.ai = ai;
  saveAiConfig(ai);
  sendToUI({ type: 'toast', text: `已切换到 ${entry.name || entry.model}` });
  await refreshStats();
}

async function aiSummarize(text) {
  const content = String(text || '').trim();
  if (!content) {
    sendToUI({ type: 'toast', text: '文本框为空，没有可总结的内容' });
    return;
  }
  if (state.busy.size) {
    sendToUI({ type: 'toast', text: '有任务进行中，请稍候' });
    return;
  }
  const ai = state.ai || loadAiConfig();
  const provider = activeAiModel();
  if (provider && provider.kind === 'cloud' && !provider.api_key) {
    sendToUI({ type: 'toast', text: '当前云端模型还没有填写 API Key，请先在「AI 校正」里编辑' });
    return;
  }
  state.busy.add('ai');
  sendBusy();
  try {
    const result = (await aiChat(ai.prompt || DEFAULT_AI_PROMPT, content, 180, 0.3)).trim();
    await setClipboard(result);
    sendToUI({ type: 'ai:result', text: result });
    sendToUI({ type: 'ai:done', ok: true });
    sendToUI({ type: 'toast', text: 'AI 总结完成，已复制到剪贴板' });
  } catch (e) {
    writeLog('[ai] ERROR ' + (e.message || e));
    sendToUI({ type: 'ai:done', ok: false });
    sendToUI({ type: 'toast', text: 'AI 总结失败：' + (e.message || e) });
  }
  state.busy.delete('ai');
  sendBusy();
}

async function selectModel(modelId) {
  const m = findModel(modelId);
  if (!m) return;
  const svc = getActiveService();
  if (!svc) {
    sendToUI({ type: 'toast', text: '请先添加或选择一个 ASR 服务' });
    return;
  }
  if (state.busy.size) {
    sendToUI({ type: 'toast', text: '有任务进行中，请稍候' });
    return;
  }
  if (!modelInstalled(m)) {
    sendToUI({ type: 'toast', text: '该模型尚未下载，请先点「下载」' });
    return;
  }
  if ((svc.model || 'sense-voice') === modelId && state.serviceRunning) {
    sendToUI({ type: 'toast', text: '当前服务已在使用该模型' });
    return;
  }
  state.busy.add('model:' + modelId);
  sendBusy();
  const log = msg => {
    writeLog(`[model ${modelId}] ${msg}`);
    sendToUI({ type: 'log', text: msg });
  };
  try {
    svc.model = modelId;
    saveConfig();
    log(`切换 ${svc.name} 的模型为 ${m.name}`);
    await applyServiceRuntime(svc, log);
    log('模型切换完成');
  } catch (e) {
    log('切换失败：' + (e.message || e));
  }
  state.busy.delete('model:' + modelId);
  sendBusy();
  await refreshStats();
}

async function downloadModel(modelId) {
  const m = findModel(modelId);
  if (!m || state.busy.has('model:' + modelId)) return;
  const vadOk = fileSize(GLib.build_filenamev([SHARED_MODELS_DIR, VAD_MODEL.path])) >= VAD_MODEL.minBytes;
  if (modelInstalled(m) && vadOk) {
    sendToUI({ type: 'toast', text: '模型已下载' });
    return;
  }
  state.busy.add('model:' + modelId);
  sendBusy();
  const log = msg => {
    writeLog(`[model ${modelId}] ${msg}`);
    sendToUI({ type: 'log', text: msg });
  };
  log(`下载模型：${m.name}`);
  const progress = info => sendToUI({ type: 'progress', id: modelId, kind: 'asr-model', ...info });
  const ctrl = getDownloadCtrl(modelId);
  try {
    await ensureModelFiles(m, log, progress, ctrl);
    log('模型下载完成');
    sendToUI({ type: 'toast', text: `${m.name} 下载完成` });
  } catch (e) {
    if (ctrl.canceled) {
      log('已取消下载');
      sendToUI({ type: 'toast', text: '已取消下载' });
    } else {
      log('下载失败：' + (e.message || e));
      sendToUI({ type: 'toast', text: '下载失败：' + (e.message || e) });
    }
  } finally {
    cleanupDownloadCtrl(modelId);
  }
  state.busy.delete('model:' + modelId);
  sendBusy();
  await refreshStats();
}

async function deleteModel(modelId) {
  const m = findModel(modelId);
  if (!m || state.busy.has('model:' + modelId)) return;
  const used = state.config.services.filter(s => (s.model || 'sense-voice') === modelId);
  if (used.length) {
    sendToUI({
      type: 'toast',
      text: `模型正被服务「${used.map(s => s.name).join('、')}」使用，请先切换模型`,
    });
    return;
  }
  state.busy.add('model:' + modelId);
  sendBusy();
  const log = msg => {
    writeLog(`[model ${modelId}] ${msg}`);
    sendToUI({ type: 'log', text: msg });
  };
  try {
    const dirs = new Set();
    for (const f of m.files || []) {
      const d = GLib.path_get_dirname(f.path);
      if (d && d !== '.' && !d.includes('..') && !d.startsWith('/')) dirs.add(d);
    }
    if (!dirs.size) dirs.add(m.id);
    for (const d of dirs) {
      const dir = GLib.build_filenamev([SHARED_MODELS_DIR, d]);
      await runCommand(['rm', '-rf', dir]);
      log(`已删除模型文件：${dir}`);
    }
    sendToUI({ type: 'toast', text: `${m.name} 已删除` });
  } catch (e) {
    log('删除失败：' + (e.message || e));
  }
  state.busy.delete('model:' + modelId);
  sendBusy();
  await refreshStats();
}

async function installEnvironment(svcId) {
  const svc = findService(svcId);
  if (!svc || state.busy.has('env:' + svcId)) return;
  state.busy.add('env:' + svcId);
  sendBusy();
  const log = msg => {
    writeLog(`[install ${svcId}] ${msg}`);
    sendToUI({ type: 'log', text: msg });
  };
  log(`开始安装环境：${svc.name}`);
  const m = findModel(svc.model) || defaultModel();
  const ctrl = getDownloadCtrl(m.id);
  try {
    if (state.recording && state.recordingService && state.recordingService.id === svcId) cancelRecording();
    const compose = ensureServiceFiles(svc);
    log(`服务目录：${svc.dir}`);
    log(`当前模型：${m.name}`);
    await ensureModelFiles(m, log, info => sendToUI({ type: 'progress', id: m.id, kind: 'llm-model', ...info }), ctrl);
    log('构建镜像（首次可能需要几分钟）…');
    const onLine = line => {
      const text = line.length > 300 ? line.slice(0, 300) + '…' : line;
      writeLog(`[install ${svcId}] ${text}`);
      sendToUI({ type: 'log', text: '  ' + text });
    };
    let r = await runCommandStream([DOCKER, 'compose', '-f', compose, 'build'], onLine);
    if (r.exitCode !== 0) throw new Error('构建失败，请查看上方日志');
    writeBuildHash(svc);
    log('启动服务…');
    r = await runCommandStream([DOCKER, 'compose', '-f', compose, 'up', '-d', '--force-recreate'], onLine);
    if (r.exitCode !== 0) throw new Error('启动失败，请查看上方日志');
    log('环境安装完成');
  } catch (e) {
    log('安装失败：' + (e.message === 'cancelled' ? '已取消下载' : (e.message || e)));
  } finally {
    cleanupDownloadCtrl(m.id);
  }
  state.busy.delete('env:' + svcId);
  sendBusy();
  await refreshStats();
}

async function uninstallEnvironment(svcId) {
  const svc = findService(svcId);
  if (!svc || state.busy.has('env:' + svcId)) return;
  state.busy.add('env:' + svcId);
  sendBusy();
  const log = msg => {
    writeLog(`[uninstall ${svcId}] ${msg}`);
    sendToUI({ type: 'log', text: msg });
  };
  log(`开始卸载环境：${svc.name}`);
  try {
    if (state.recording && state.recordingService && state.recordingService.id === svcId) cancelRecording();
    await runCommand([DOCKER, 'rm', '-f', svc.container]);
    await runCommand([DOCKER, 'image', 'rm', '-f', svc.image]);
    if (!svc.builtin) {
      await runCommand(['rm', '-rf', svc.dir]);
      state.config.services = state.config.services.filter(s => s.id !== svcId);
      if (state.config.active === svcId) {
        state.config.active = state.config.services[0] ? state.config.services[0].id : '';
      }
      saveConfig();
      log('已删除容器、镜像与实例目录，并从服务列表移除（模型库保留，可在「ASR 引擎」中管理）');
    } else {
      log('已移除容器和镜像（默认服务目录保留，可再次安装；模型库在「ASR 引擎」中管理）');
    }
    log('环境已卸载');
  } catch (e) {
    log('卸载失败：' + (e.message || e));
  }
  state.busy.delete('env:' + svcId);
  sendBusy();
  await refreshStats();
}

/* ------------------------------ 全局快捷键（GNOME 自定义快捷键） ------------------------------ */

function parseStringArray(text) {
  try {
    const v = GLib.Variant.parse(new GLib.VariantType('as'), String(text || '').trim(), null, null);
    if (v) return v.deepUnpack();
  } catch (e) {
    logErr(e);
  }
  return [];
}

function toVariantStringArray(arr) {
  return '[' + arr.map(p => `'${String(p).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`).join(', ') + ']';
}

async function readCustomKeybindings() {
  const r = await runCommand(['gsettings', 'get', SHORTCUT_SCHEMA, 'custom-keybindings']);
  if (r.exitCode !== 0) return null;
  return parseStringArray(r.stdout);
}

/** 合法的 GNOME 自定义快捷键条目必须是 / 开头 / 结尾的 D-Bus 路径；坏条目会让系统「键盘快捷键」面板崩溃。 */
function isKeybindingPath(p) {
  return typeof p === 'string' && p.startsWith('/') && p.endsWith('/');
}

async function installShortcut(binding) {
  const b = String(binding || '').trim() || state.config.shortcut.binding || DEFAULT_BINDING;
  const rawList = (await readCustomKeybindings()) || [];
  const dropped = rawList.filter(p => !isKeybindingPath(p));
  if (dropped.length) {
    writeLog('shortcut: ignoring invalid custom-keybinding entries: ' + JSON.stringify(dropped));
    sendToUI({ type: 'toast', text: `已清理 ${dropped.length} 个无效的自定义快捷键条目（它们会导致系统快捷键设置打不开）` });
  }
  const list = [];
  for (const p of rawList) {
    if (!isKeybindingPath(p)) continue;
    if (!list.includes(p)) list.push(p);
  }
  if (!list.includes(SHORTCUT_PATH)) list.push(SHORTCUT_PATH);
  // 先写好 name / command / binding，再把路径挂进 custom-keybindings 列表，
  // 避免系统设置面板在中间状态读到缺字段的条目
  const entries = [
    ['name', 'ASR 语音输入'],
    ['command', OVERLAY_TOGGLE_SH],
    ['binding', b],
  ];
  let r;
  for (const [k, v] of entries) {
    r = await runCommand(['gsettings', 'set', SHORTCUT_KEY_SCHEMA, k, `'${String(v).replace(/'/g, "\\'")}'`]);
    if (r.exitCode !== 0) {
      sendToUI({ type: 'toast', text: `设置快捷键 ${k} 失败：` + lastLine(r.stderr || r.stdout) });
      return;
    }
  }
  r = await runCommand(['gsettings', 'set', SHORTCUT_SCHEMA, 'custom-keybindings', toVariantStringArray(list)]);
  if (r.exitCode !== 0) {
    sendToUI({ type: 'toast', text: '写入快捷键列表失败：' + lastLine(r.stderr || r.stdout) });
    return;
  }
  state.config.shortcut.binding = b;
  saveConfig();
  sendToUI({ type: 'toast', text: `快捷键已注册：${b}` });
  await refreshStats();
}

async function uninstallShortcut() {
  const list = (await readCustomKeybindings()) || [];
  const next = list.filter(p => isKeybindingPath(p) && p !== SHORTCUT_PATH);
  await runCommand(['gsettings', 'set', SHORTCUT_SCHEMA, 'custom-keybindings', toVariantStringArray(next)]);
  await runCommand(['gsettings', 'reset', SHORTCUT_KEY_SCHEMA, 'name']);
  await runCommand(['gsettings', 'reset', SHORTCUT_KEY_SCHEMA, 'command']);
  await runCommand(['gsettings', 'reset', SHORTCUT_KEY_SCHEMA, 'binding']);
  sendToUI({ type: 'toast', text: '全局快捷键已移除' });
  await refreshStats();
}

/* ------------------------------ 录音与识别 ------------------------------ */

function readPcm() {
  if (!state.pcmPath || !GLib.file_test(state.pcmPath, GLib.FileTest.EXISTS)) return null;
  const [ok, data] = GLib.file_get_contents(state.pcmPath);
  if (!ok || !data) throw new Error('读取录音数据失败');
  return data;
}

async function transcribeCurrent(token, { maxSeconds } = {}) {
  const svc = state.recordingService || getActiveService();
  if (!svc) throw new Error('没有可用的 ASR 服务');
  const pcm = readPcm();
  if (!pcm || pcm.length < 2) throw new Error('没有录到音频');
  const seconds = pcm.length / (SAMPLE_RATE * 2);
  if (maxSeconds && seconds > maxSeconds) return { tooLong: true, seconds };

  GLib.file_set_contents(state.wavPath, buildWav(pcm));
  const r = await runCommand([
    'curl', '-s', '--max-time', '600',
    '-F', `file=@${state.wavPath}`,
    `${svc.url}/v1/audio/transcriptions`,
  ]);
  if (token !== state.session) return null;
  const data = parseJson(r.stdout);
  if (!data || typeof data.text !== 'string') {
    throw new Error('ASR 返回无效：' + (r.stderr || r.stdout || '').trim().slice(0, 200));
  }
  // 原始模型输出原样返回；替换词典 / AI 纠错由调用方分别处理
  return data;
}

async function sendPartial(token) {
  if (!state.recording || state.partialBusy || token !== state.session) return;
  state.partialBusy = true;
  try {
    const data = await transcribeCurrent(token, { maxSeconds: MAX_PARTIAL_SECONDS });
    if (!data || token !== state.session || !state.recording) return;
    if (data.tooLong) {
      if (!state.partialPaused) {
        state.partialPaused = true;
        sendToUI({ type: 'partial', paused: true });
      }
      return;
    }
    state.partialPaused = false;
    // 实时预览只显示 ASR 原始结果；替换词典 / AI 纠错在停止后显示在「校正结果」框
    sendToUI({ type: 'partial', text: data.text || '', language: data.language || '' });
  } catch (e) {
    if (token === state.session && !state.errorNotified) {
      state.errorNotified = true;
      sendToUI({ type: 'toast', text: '实时识别失败：' + (e.message || e) });
    }
  } finally {
    state.partialBusy = false;
  }
}

function startRecording() {
  if (state.recording) return;
  const svc = getActiveService();
  if (!svc) {
    sendToUI({ type: 'toast', text: '还没有配置 ASR 服务' });
    return;
  }
  if (!state.serviceRunning) {
    sendToUI({ type: 'toast', text: '选中的 ASR 服务未启动，请先启动服务' });
    return;
  }
  cleanupTempFiles();
  state.session += 1;
  const token = state.session;
  const base = `asr-${Date.now()}-${token}`;
  state.pcmPath = GLib.build_filenamev([GLib.get_tmp_dir(), `${base}.raw`]);
  state.wavPath = GLib.build_filenamev([GLib.get_tmp_dir(), `${base}.wav`]);
  state.partialPaused = false;
  state.errorNotified = false;
  state.partialBusy = false;
  state.recordingService = svc;

  let proc;
  try {
    proc = Gio.Subprocess.new(
      [RECORDER, '--format', 's16', '--rate', String(SAMPLE_RATE), '--channels', '1', state.pcmPath],
      Gio.SubprocessFlags.STDOUT_SILENCE | Gio.SubprocessFlags.STDERR_SILENCE
    );
  } catch (e) {
    sendToUI({ type: 'toast', text: '无法启动录音：' + (e.message || e) });
    cleanupTempFiles();
    return;
  }
  state.recorder = proc;
  state.recording = true;
  sendToUI({ type: 'state', recording: true, transcribing: false });
  sendToUI({ type: 'partial', text: '', language: '' });

  state.partialTimer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, PARTIAL_INTERVAL_MS, () => {
    if (!state.recording || token !== state.session) return GLib.SOURCE_REMOVE;
    sendPartial(token).catch(logErr);
    return GLib.SOURCE_CONTINUE;
  });
}

async function stopRecording() {
  if (!state.recording) return state.lastText || '';
  const pending = stopRecordingInner();
  state.stopPromise = pending;
  try {
    return await pending;
  } finally {
    if (state.stopPromise === pending) state.stopPromise = null;
  }
}

async function stopRecordingInner() {
  if (!state.recording) return state.lastText || '';
  const token = state.session;
  state.recording = false;
  state.transcribing = true;
  if (state.partialTimer) {
    GLib.source_remove(state.partialTimer);
    state.partialTimer = 0;
  }
  const proc = state.recorder;
  state.recorder = null;
  sendToUI({ type: 'state', recording: false, transcribing: true });

  if (proc) {
    try {
      proc.send_signal(2);
    } catch (e) {
      logErr(e);
    }
    await new Promise(resolve => {
      proc.wait_async(null, (p, res) => {
        try {
          p.wait_finish(res);
        } catch (e) {
          logErr(e);
        }
        resolve();
      });
    });
  }

  try {
    const data = await transcribeCurrent(token);
    if (!data || token !== state.session) return '';
    const rawText = data.text || '';
    let text = applyReplacements(rawText);
    let corrected = false;
    let correctError = '';
    let correctSkipped = '';
    if (text && state.config && state.config.correct && state.config.correct.enabled) {
      try {
        const res = await aiCorrect(text);
        if (res && res.text && token === state.session) {
          text = res.text;
          corrected = true;
        } else if (res && res.skipped) {
          correctSkipped = res.skipped;
        }
      } catch (e) {
        correctError = e.message || String(e);
        writeLog('智能纠错失败：' + correctError);
      }
    }
    state.lastText = text;
    if (text) {
      addHistory(text, {
        source: state.overlay && state.overlay.visible ? 'overlay' : 'panel',
        duration: data.duration || 0,
      });
    }
    if (text) await setClipboard(text);
    state.transcribing = false;
    sendToUI({
      type: 'final',
      text,
      raw: rawText,
      corrected,
      correctError,
      correctSkipped,
      language: data.language || '',
      duration: data.duration || 0,
      copied: Boolean(text),
    });
    return text;
  } catch (e) {
    if (token === state.session) {
      state.transcribing = false;
      sendToUI({ type: 'final', text: '', error: e.message || String(e) });
    }
    return '';
  } finally {
    if (token === state.session) {
      cleanupTempFiles();
      state.recordingService = null;
    }
  }
}

function cancelRecording() {
  if (!state.recording && !state.recorder && !state.transcribing) return;
  state.session += 1;
  state.recording = false;
  state.transcribing = false;
  state.lastText = '';
  if (state.partialTimer) {
    GLib.source_remove(state.partialTimer);
    state.partialTimer = 0;
  }
  const proc = state.recorder;
  state.recorder = null;
  if (proc) {
    try {
      proc.send_signal(2);
    } catch (e) {
      logErr(e);
    }
  }
  cleanupTempFiles();
  sendToUI({ type: 'state', recording: false, transcribing: false });
}

/* ------------------------------ Overlay 与文本注入 ------------------------------ */

function overlayLayerShellAvailable() {
  try {
    return Boolean(Gtk4LayerShell && Gtk4LayerShell.is_supported());
  } catch (e) {
    return false;
  }
}

/** 进程内 Gtk.Window 的最低限度处理：只有同进程里没有 XWayland 时才走这条路。 */
function configureOverlayWindow(win) {
  let enabled = false;
  if (overlayLayerShellAvailable()) {
    try {
      Gtk4LayerShell.init_for_window(win);
      Gtk4LayerShell.set_namespace(win, 'fan.tux.asr-overlay');
      Gtk4LayerShell.set_layer(win, Gtk4LayerShell.Layer.OVERLAY);
      Gtk4LayerShell.set_keyboard_mode(win, Gtk4LayerShell.KeyboardMode.NONE);
      Gtk4LayerShell.set_exclusive_zone(win, -1);
      Gtk4LayerShell.set_anchor(win, Gtk4LayerShell.Edge.TOP, true);
      Gtk4LayerShell.set_margin(win, Gtk4LayerShell.Edge.TOP, 48);
      enabled = true;
      writeLog('overlay: layer-shell enabled (layer=overlay keyboard=NONE anchor=top)');
    } catch (e) {
      logErr(e);
      writeLog('overlay: layer-shell setup failed; falling back to normal window');
    }
  } else {
    writeLog('overlay: layer-shell unavailable -> normal Gtk.Window, may steal focus on Wayland');
  }
  state.overlayLayerShell = enabled;
  return enabled;
}

function overlayHelperPath() {
  return GLib.build_filenamev([APP_DIR, 'overlay-helper.js']);
}

/** 能不能用 XWayland/X11 的 notification 浮窗（GNOME Wayland 下唯一实测不抢焦点的做法）。 */
function overlayHelperConfigured() {
  try {
    return Boolean(GLib.getenv('DISPLAY')) && Boolean(GLib.find_program_in_path('gjs')) && GLib.file_test(overlayHelperPath(), GLib.FileTest.EXISTS);
  } catch (e) {
    return false;
  }
}

function writeOverlayLine(ctl, obj) {
  if (!ctl || ctl.mode !== 'helper' || !ctl.stdin) return;
  try {
    const bytes = new TextEncoder().encode(JSON.stringify(obj) + '\n');
    ctl.stdin.write_all(bytes, null);
  } catch (e) {
    writeLog('overlay helper write failed: ' + (e.message || e));
  }
}

function overlaySendControl(ctl, action) {
  if (!ctl || ctl.mode !== 'helper') return;
  writeOverlayLine(ctl, { kind: 'control', action });
}

function readOverlayLines(stream, onLine) {
  stream.read_line_async(GLib.PRIORITY_DEFAULT, null, (s, res) => {
    try {
      const [line] = s.read_line_finish_utf8(res);
      if (line === null || line === undefined) return;
      if (line) onLine(line);
      readOverlayLines(s, onLine);
    } catch (e) {
      writeLog('overlay helper read error: ' + (e.message || e));
    }
  });
}

function spawnOverlayHelper() {
  const launcher = new Gio.SubprocessLauncher({
    flags: Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDIN_PIPE | Gio.SubprocessFlags.STDERR_PIPE,
  });
  launcher.setenv('GDK_BACKEND', 'x11', true);
  let proc;
  try {
    proc = launcher.spawnv(['gjs', overlayHelperPath(), OVERLAY_URI]);
  } catch (e) {
    writeLog('overlay helper spawn failed: ' + (e.message || e));
    logErr(e);
    return null;
  }
  const ctl = { mode: 'helper', visible: false, proc, stdin: proc.get_stdin_pipe(), view: null };
  ctl.view = { sendOverlayMessage: (msg) => writeOverlayLine(ctl, { kind: 'ui', msg }) };
  state.overlay = ctl;
  state.overlayView = ctl.view;

  readOverlayLines(new Gio.DataInputStream({ base_stream: proc.get_stdout_pipe() }), (line) => {
    let obj = null;
    try {
      obj = JSON.parse(line);
    } catch (e) {
      writeLog('overlay helper: ' + line);
      return;
    }
    if (obj.kind === 'log') {
      writeLog('overlay helper: ' + obj.line);
    } else if (obj.kind === 'ui' && obj.msg) {
      handleMessage(JSON.stringify(obj.msg), ctl.view);
    }
  });
  readOverlayLines(new Gio.DataInputStream({ base_stream: proc.get_stderr_pipe() }), (line) => {
    if (!/appmenu-gtk-module/.test(line)) writeLog('overlay helper stderr: ' + line);
  });
  proc.wait_async(null, (p, res) => {
    try {
      p.wait_finish(res);
    } catch (e) {
      /* ignore */
    }
    if (state.overlay === ctl) {
      state.overlay = null;
      state.overlayView = null;
      state.readyViews.delete(ctl.view);
      writeLog('overlay helper exited');
    }
  });
  writeLog('overlay helper started (X11 notification window, no keyboard focus)');
  return ctl;
}

function createGtkOverlay() {
  const win = new Gtk.Window({
    application: app,
    title: 'ASR 语音输入',
    default_width: 480,
    default_height: 230,
    decorated: false,
    resizable: false,
  });
  configureOverlayWindow(win);
  win.set_modal(false);
  win.focusable = false;
  win.set_can_focus(false);
  win.set_hide_on_close(true);

  const webview = new WebKit.WebView();
  webview.set_hexpand(true);
  webview.set_vexpand(true);
  const settings = webview.get_settings();
  settings.enableDeveloperExtras = true;
  settings.enableWriteConsoleMessagesToStdout = true;
  registerBridge(webview);

  win.set_child(webview);
  win.connect('close-request', () => {
    win.hide();
    return true;
  });

  const ctl = { mode: state.overlayLayerShell ? 'layer-shell' : 'gtk-window', visible: false, win, view: webview };
  state.overlay = ctl;
  state.overlayView = webview;
  webview.load_uri(OVERLAY_URI);
  return ctl;
}

function ensureOverlay() {
  if (state.overlay) return state.overlay;
  if (overlayHelperConfigured()) {
    const ctl = spawnOverlayHelper();
    if (ctl) return ctl;
  }
  return createGtkOverlay();
}

function sendOverlayState() {
  sendToView(state.overlayView, {
    type: 'state',
    recording: state.recording,
    transcribing: state.transcribing,
    serviceRunning: state.serviceRunning,
    text: state.lastText || '',
  });
}

function showOverlay() {
  const ctl = ensureOverlay();
  if (!ctl) return;
  writeLog(`showOverlay mode=${ctl.mode}`);
  ctl.visible = true;
  if (ctl.mode === 'helper') {
    overlaySendControl(ctl, 'show');
  } else if (ctl.win) {
    ctl.win.present();
  }
  sendOverlayState();
  if (!state.recording && !state.transcribing && state.serviceRunning) startRecording();
}

/**
 * 冷启动路径（快捷键拉起应用）：先探测服务健康并立刻开始录音，再显示浮窗。
 * 这样用户按完快捷键马上开口也不会丢掉开头那两秒（以前要等主界面 WebView 加载 1.2s）。
 */
async function quickStartOverlay() {
  writeLog('quickStartOverlay');
  const svc = getActiveService();
  if (svc && !state.serviceRunning) {
    const h = await runCommand(['curl', '-s', '--max-time', '1', `${svc.url}/health`]);
    const j = h.exitCode === 0 ? parseJson(h.stdout) : null;
    state.serviceRunning = Boolean(j && j.status === 'ok');
  }
  if (!state.recording && !state.transcribing && state.serviceRunning) startRecording();
  showOverlay();
}

function hideOverlay() {
  if (!state.overlay) return;
  state.overlay.visible = false;
  if (state.overlay.mode === 'helper') {
    overlaySendControl(state.overlay, 'hide');
  } else if (state.overlay.win) {
    state.overlay.win.hide();
  }
  writeLog('hideOverlay');
}

function stopOverlayHelper() {
  const ctl = state.overlay;
  if (!ctl) return;
  if (ctl.mode === 'helper') {
    try {
      overlaySendControl(ctl, 'quit');
    } catch (e) {
      /* ignore */
    }
    try {
      ctl.proc.force_exit();
    } catch (e) {
      /* ignore */
    }
  }
  if (ctl.view) state.readyViews.delete(ctl.view);
  state.overlay = null;
  state.overlayView = null;
}

/* ------------------------------ tux-im D-Bus 注入（协议 v1） ------------------------------ */

function injectMethod() {
  const m = state.config && state.config.inject ? state.config.inject.method : 'auto';
  return INJECT_METHODS.includes(m) ? m : 'auto';
}

/** 监听 tux-im 的 session bus 名字，缓存是否在线；提交时不再重复查名字。 */
function initTuxImWatch() {
  if (state.tuximWatchInit) return;
  state.tuximWatchInit = true;
  try {
    const conn = Gio.bus_get_sync(Gio.BusType.SESSION, null);
    state.tuximBusConn = conn;
    state.tuximWatch = Gio.bus_watch_name_on_connection(
      conn,
      TUXIM_BUS_NAME,
      Gio.BusNameWatcherFlags.NONE,
      () => {
        state.tuximPresent = true;
        writeLog('tux-im D-Bus name appeared');
      },
      () => {
        state.tuximPresent = false;
        writeLog('tux-im D-Bus name vanished');
      }
    );
  } catch (e) {
    state.tuximBusConn = null;
    writeLog('tux-im watch init failed: ' + (e.message || e));
  }
}

function tuximCall(method, params, replyType, timeoutMs) {
  return new Promise((resolve, reject) => {
    const conn = state.tuximBusConn;
    if (!conn) {
      reject(new Error('no session bus connection'));
      return;
    }
    conn.call(
      TUXIM_BUS_NAME,
      TUXIM_OBJECT_PATH,
      TUXIM_IFACE,
      method,
      params,
      new GLib.VariantType(replyType),
      Gio.DBusCallFlags.NONE,
      timeoutMs,
      null,
      (c, res) => {
        try {
          resolve(c.call_finish(res));
        } catch (e) {
          reject(e);
        }
      }
    );
  });
}

function unwrapVariantValue(v) {
  try {
    if (v && typeof v.deep_unpack === 'function') return v.deep_unpack();
  } catch (e) {
    /* ignore */
  }
  return v;
}

async function tuximGetStatus() {
  try {
    const reply = await tuximCall('GetStatus', new GLib.Variant('()', []), '(a{sv})', TUXIM_STATUS_TIMEOUT_MS);
    const dict = reply.deep_unpack()[0] || {};
    const apiVersion = Number(unwrapVariantValue(dict.api_version) ?? 0);
    const caps = unwrapVariantValue(dict.capabilities);
    return {
      apiVersion,
      enabled: Boolean(unwrapVariantValue(dict.enabled)),
      hasFocus: Boolean(unwrapVariantValue(dict.has_focus)),
      engine: String(unwrapVariantValue(dict.engine) || ''),
      capabilities: Array.isArray(caps) ? caps : [],
    };
  } catch (e) {
    writeLog(`tux-im GetStatus failed: ${e.message || e}`);
    return null;
  }
}

async function tuximCommitText(text) {
  try {
    const reply = await tuximCall('CommitText', new GLib.Variant('(s)', [text]), '(b)', TUXIM_COMMIT_TIMEOUT_MS);
    return Boolean(reply.deep_unpack()[0]);
  } catch (e) {
    writeLog(`tux-im CommitText failed: ${e.message || e}`);
    return false;
  }
}

async function tryTuxImCommit(text) {
  if (!text) return false;
  if (!state.tuximPresent) {
    writeLog('tux-im not present -> fallback');
    return false;
  }
  const status = await tuximGetStatus();
  if (!status) {
    writeLog('tux-im GetStatus unavailable -> fallback');
    return false;
  }
  if (status.apiVersion < 1) {
    writeLog(`tux-im api_version ${status.apiVersion} incompatible -> fallback`);
    return false;
  }
  if (!status.enabled || !status.hasFocus) {
    writeLog(`tux-im not ready (enabled=${status.enabled} has_focus=${status.hasFocus}) -> fallback`);
    return false;
  }
  const ok = await tuximCommitText(text);
  writeLog(`tux-im CommitText -> ${ok}`);
  return ok;
}

/* ------------------------------ tux-im 诊断（给用户和开发看的检查清单） ------------------------------ */

function dbusErrText(e) {
  return String((e && (e.message || e)) || '').slice(0, 400);
}

function sessionBusCall(conn, dest, path, iface, method, params, replyType, timeoutMs) {
  return new Promise((resolve, reject) => {
    conn.call(dest, path, iface, method, params, new GLib.VariantType(replyType), Gio.DBusCallFlags.NONE, timeoutMs, null, (c, res) => {
      try {
        resolve(c.call_finish(res));
      } catch (e) {
        reject(e);
      }
    });
  });
}

function findTuxImIbusComponents() {
  const dirs = [
    '/usr/share/ibus/component',
    '/usr/local/share/ibus/component',
    GLib.build_filenamev([GLib.get_user_data_dir(), 'ibus', 'component']),
  ];
  const found = [];
  for (const d of dirs) {
    try {
      const dir = Gio.File.new_for_path(d);
      if (!dir.query_exists(null)) continue;
      const en = dir.enumerate_children('standard::name,standard::type', Gio.FileQueryInfoFlags.NONE, null);
      let info;
      while ((info = en.next_file(null))) {
        if (info.get_file_type() !== Gio.FileType.REGULAR) continue;
        const name = info.get_name();
        if (!/\.xml$/i.test(name)) continue;
        const [ok, bytes] = GLib.file_get_contents(GLib.build_filenamev([d, name]));
        if (!ok || !bytes) continue;
        if (/tux[-_]?im/i.test(new TextDecoder().decode(bytes))) found.push(name);
      }
      try { en.close(null); } catch (e) { /* ignore */ }
    } catch (e) {
      /* ignore */
    }
  }
  return found;
}

function findTuxImEngineProcesses() {
  const out = [];
  try {
    const dir = Gio.File.new_for_path('/proc');
    const en = dir.enumerate_children('standard::name,standard::type', Gio.FileQueryInfoFlags.NONE, null);
    let info;
    while ((info = en.next_file(null))) {
      const name = info.get_name();
      if (!/^\d+$/.test(name)) continue;
      try {
        const [ok, bytes] = GLib.file_get_contents(`/proc/${name}/cmdline`);
        if (!ok || !bytes) continue;
        const cmd = new TextDecoder().decode(bytes).replace(/\0/g, ' ').trim();
        if (cmd.includes('ibus-engine-tux-im')) out.push(`${name}: ${cmd.slice(0, 160)}`);
      } catch (e) {
        /* ignore */
      }
    }
    try { en.close(null); } catch (e) { /* ignore */ }
  } catch (e) {
    /* ignore */
  }
  return out;
}

async function diagnoseTuxIm() {
  const report = { ts: Date.now(), checks: [], code: '', params: {}, cachedPresent: Boolean(state.tuximPresent) };
  const add = (id, status, params = {}) => report.checks.push({ id, status, params });

  let conn = null;
  try {
    conn = Gio.bus_get_sync(Gio.BusType.SESSION, null);
    add('session_bus', 'ok', { addr: GLib.getenv('DBUS_SESSION_BUS_ADDRESS') || 'session bus' });
  } catch (e) {
    const error = dbusErrText(e);
    add('session_bus', 'fail', { error });
    report.code = 'bus_error';
    report.params = { error };
    writeLog('tuxim diagnosis: ' + JSON.stringify(report));
    sendToUI({ type: 'tuxim:diagnosis', report });
    return report;
  }

  const nameOwner = async (name) => {
    const r = await sessionBusCall(conn, 'org.freedesktop.DBus', '/org/freedesktop/DBus', 'org.freedesktop.DBus', 'NameHasOwner', new GLib.Variant('(s)', [name]), '(b)', 1000);
    return Boolean(r.deep_unpack()[0]);
  };
  const getOwner = async (name) => {
    const r = await sessionBusCall(conn, 'org.freedesktop.DBus', '/org/freedesktop/DBus', 'org.freedesktop.DBus', 'GetNameOwner', new GLib.Variant('(s)', [name]), '(s)', 1000);
    return String(r.deep_unpack()[0] || '');
  };

  // 1) fan.tux.im name owner
  let hasOwner = false;
  let owner = '';
  try {
    hasOwner = await nameOwner(TUXIM_BUS_NAME);
    if (hasOwner) {
      try { owner = await getOwner(TUXIM_BUS_NAME); } catch (e) { owner = ''; }
      add('name_owner', 'ok', { name: TUXIM_BUS_NAME, owner });
    } else {
      add('name_owner', 'fail', { name: TUXIM_BUS_NAME });
    }
  } catch (e) {
    add('name_owner', 'fail', { name: TUXIM_BUS_NAME, error: dbusErrText(e) });
  }

  // 2) IBus daemon
  let ibusDown = false;
  try {
    const ibusOnline = await nameOwner('org.freedesktop.IBus');
    ibusDown = !ibusOnline;
    add('ibus_daemon', ibusOnline ? 'ok' : 'fail', {});
  } catch (e) {
    add('ibus_daemon', 'fail', { error: dbusErrText(e) });
  }

  // 3) current IBus engine (via ibus CLI)
  let engineKnown = false;
  let currentEngine = '';
  if (hasProgram('ibus')) {
    const r = await runCommand(['ibus', 'engine']);
    const out = String(r.stdout || '').trim();
    if (r.exitCode === 0 && out) {
      engineKnown = true;
      currentEngine = out;
      add('ibus_engine', /tux/i.test(out) ? 'ok' : 'warn', { engine: out });
    } else {
      add('ibus_engine', 'warn', { error: lastLine(r.stderr || r.stdout) || `ibus engine exit=${r.exitCode}` });
    }
  } else {
    add('ibus_engine', 'warn', { noCmd: true });
  }

  // 4) installed IBus component files mentioning tux-im
  const components = findTuxImIbusComponents();
  add('component', components.length ? 'ok' : 'fail', { files: components.join(', ') });

  // 4b) running tux-im engine process
  const engineProcs = findTuxImEngineProcesses();
  add('engine_process', engineProcs.length ? 'ok' : 'fail', { procs: engineProcs.join(' | ') });

  // 5) interface presence + GetStatus (only when the name is owned)
  let statusOk = false;
  let statusError = '';
  let statusInfo = null;
  if (!hasOwner) {
    add('interface', 'warn', { skipped: true });
    add('get_status', 'warn', { skipped: true });
  } else {
    try {
      const r = await sessionBusCall(conn, TUXIM_BUS_NAME, TUXIM_OBJECT_PATH, 'org.freedesktop.DBus.Introspectable', 'Introspect', new GLib.Variant('()', []), '(s)', 1000);
      const xml = String(r.deep_unpack()[0] || '');
      const hasIface = xml.includes(TUXIM_IFACE);
      add('interface', hasIface ? 'ok' : 'fail', hasIface ? { iface: TUXIM_IFACE } : { missing: true, iface: TUXIM_IFACE });
    } catch (e) {
      add('interface', 'fail', { error: dbusErrText(e) });
    }
    try {
      const r = await sessionBusCall(conn, TUXIM_BUS_NAME, TUXIM_OBJECT_PATH, TUXIM_IFACE, 'GetStatus', new GLib.Variant('()', []), '(a{sv})', 1000);
      const dict = r.deep_unpack()[0] || {};
      statusInfo = {
        api: Number(unwrapVariantValue(dict.api_version) ?? 0),
        enabled: Boolean(unwrapVariantValue(dict.enabled)),
        focus: Boolean(unwrapVariantValue(dict.has_focus)),
        engine: String(unwrapVariantValue(dict.engine) || ''),
        caps: (() => { const c = unwrapVariantValue(dict.capabilities); return Array.isArray(c) ? c.join(', ') : ''; })(),
      };
      statusOk = true;
      add('get_status', 'ok', statusInfo);
    } catch (e) {
      statusError = dbusErrText(e);
      add('get_status', 'fail', { error: statusError });
    }
  }

  if (hasOwner && statusOk && statusInfo) {
    report.code = 'ready';
    report.params = { ...statusInfo };
  } else if (hasOwner) {
    report.code = 'protocol_error';
    report.params = { error: statusError };
  } else if (ibusDown) {
    report.code = 'ibus_down';
  } else if (engineKnown && currentEngine && !/tux/i.test(currentEngine)) {
    report.code = 'not_active_engine';
    report.params = { engine: currentEngine };
  } else if (!components.length) {
    report.code = 'component_missing';
  } else if (engineProcs.length) {
    report.code = 'engine_without_service';
    report.params = { procs: engineProcs.join(' | ') };
  } else {
    report.code = 'service_missing';
  }
  writeLog('tuxim diagnosis: ' + JSON.stringify(report));
  sendToUI({ type: 'tuxim:diagnosis', report });
  return report;
}

async function injectText(text) {
  if (!text) return;
  const method = injectMethod();
  writeLog(`injectText len=${text.length} method=${method} disableInject=${DISABLE_INJECT} tuximPresent=${Boolean(state.tuximPresent)}`);
  if (method !== 'clipboard' && !DISABLE_INJECT) {
    if (await tryTuxImCommit(text)) {
      writeLog('injected via tux-im (IBus)');
      return;
    }
  }
  const restoreClipboard = !state.config?.inject || state.config.inject.restoreClipboard !== false;
  const previousClipboard = restoreClipboard ? await getClipboardText() : null;
  await setClipboard(text);
  if (DISABLE_INJECT) {
    notify('ASR 语音输入法', '已复制到剪贴板（注入已禁用）');
    return;
  }
  if (method === 'ibus') {
    notify('ASR 语音输入法', 'tux-im 不可用，已复制到剪贴板');
    return;
  }
  // 给窗口管理器一点时间把焦点还给之前的窗口
  await sleep(180);
  const r = await runCommand(['ydotool', 'key', '29:1', '47:1', '47:0', '29:0']);
  writeLog(`ydotool exit=${r.exitCode}`);
  if (r.exitCode === 0) {
    if (previousClipboard !== null) {
      // 等目标应用把剪贴板内容读走，再把用户原来的剪贴板还回去（避免注入永久覆盖剪贴板）
      await sleep(600);
      await setClipboard(previousClipboard);
      writeLog('clipboard restored');
    }
    // 注入成功不再弹通知：文字已经出现在光标处，每次弹一条太吵（失败时才提示）
  } else {
    notify('ASR 语音输入法', '已复制到剪贴板，请按 Ctrl+V 粘贴');
  }
}

async function closeOverlayAndInject() {
  if (state.overlayClosing) return;
  writeLog('closeOverlayAndInject');
  state.overlayClosing = true;
  try {
    let text = '';
    if (state.recording) {
      text = await stopRecording();
    } else if (state.transcribing && state.stopPromise) {
      // 正在转写（用户先点了停止）：等这次转写结果，而不是拿上一轮的旧文本
      text = await state.stopPromise;
    } else {
      text = state.lastText || '';
    }
    hideOverlay();
    if (text) await injectText(text);
    state.lastText = '';
  } finally {
    state.overlayClosing = false;
  }
}

/** 丢弃本次输入：停止录音 / 取消转写、隐藏浮窗，不注入任何文本。 */
function cancelOverlay() {
  writeLog('cancelOverlay');
  state.session += 1;
  cancelRecording();
  state.lastText = '';
  hideOverlay();
  notify('ASR 语音输入法', '已取消本次输入');
}

async function toggleOverlay() {
  writeLog(`toggleOverlay visible=${Boolean(state.overlay && state.overlay.visible)}`);
  if (state.overlay && state.overlay.visible) {
    await closeOverlayAndInject();
  } else {
    showOverlay();
  }
}

function setupControl() {
  const xml = `<node>
    <interface name="${CONTROL_IFACE}">
      <method name="ToggleOverlay"/>
      <method name="ShowOverlay"/>
      <method name="HideOverlay"/>
    </interface>
  </node>`;
  const control = Gio.DBusExportedObject.wrapJSObject(xml, {
    ToggleOverlay() {
      toggleOverlay().catch(logErr);
    },
    ShowOverlay() {
      showOverlay();
    },
    HideOverlay() {
      hideOverlay();
    },
  });
  try {
    const bus = Gio.bus_get_sync(Gio.BusType.SESSION, null);
    control.export(bus, CONTROL_OBJECT_PATH);
    state.controlExport = control;
  } catch (e) {
    logErr(e);
  }
}

function saveReplacements(text) {
  if (!state.config) return;
  const rules = parseReplacementLines(text);
  state.config.replacements = rules;
  saveConfig();
  sendToUI({ type: 'toast', text: `替换词典已保存（${rules.length} 条）` });
  // 热词/词典变更后，如果当前用的是支持解码期热词的模型，把热词文件同步过去
  syncHotwordsFile().catch(logErr);
}

function finishWizard() {
  if (!state.config) return;
  state.config.wizard = { completed: true, completedAt: Date.now() };
  saveConfig();
  sendToUI({ type: 'toast', text: '安装向导已完成，随时可以从侧栏再次打开' });
  refreshStats().catch(logErr);
}

function openExternalUrl(url) {
  const u = String(url || '');
  if (!/^https?:\/\//.test(u)) return;
  try {
    Gio.AppInfo.launch_default_for_uri(u, null);
    writeLog(`open-url ${u}`);
  } catch (e) {
    writeLog('open-url failed: ' + (e.message || e));
    sendToUI({ type: 'toast', text: '无法打开浏览器，请手动访问：' + u });
  }
}

async function setInjectOptions(msg) {
  if (!state.config) return;
  state.config.inject = Object.assign({ restoreClipboard: true, method: 'auto' }, state.config.inject || {});
  let methodChanged = false;
  if (typeof msg.method === 'string' && INJECT_METHODS.includes(msg.method)) {
    methodChanged = msg.method !== state.config.inject.method;
    state.config.inject.method = msg.method;
  }
  if (typeof msg.restoreClipboard === 'boolean') {
    state.config.inject.restoreClipboard = msg.restoreClipboard;
  }
  saveConfig();
  if (methodChanged) {
    sendToUI({
      type: 'toast',
      text: `注入方式已切换为：${state.config.inject.method === 'ibus' ? '仅 tux-im (IBus)' : state.config.inject.method === 'clipboard' ? '剪贴板 + ydotool' : '自动'}`,
    });
  } else if (typeof msg.restoreClipboard === 'boolean') {
    sendToUI({
      type: 'toast',
      text: state.config.inject.restoreClipboard ? '注入后会恢复原剪贴板内容' : '注入后保留识别文本在剪贴板',
    });
  }
  await refreshStats();
}

/* ------------------------------ 消息分发 ------------------------------ */

function registerBridge(webview) {
  state.views.add(webview);
  const ucm = webview.get_user_content_manager();
  ucm.register_script_message_handler('native', null);
  ucm.connect('script-message-received::native', (manager, value) => {
    handleMessage(value.to_string(), webview);
  });
  webview.connect('load-changed', (view, event) => {
    if (event !== WebKit.LoadEvent.FINISHED || view !== state.webview) return;
    if (state.statsTimer) GLib.source_remove(state.statsTimer);
    state.statsTimer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, STATS_INTERVAL_MS, () => {
      refreshStats().catch(logErr);
      return GLib.SOURCE_CONTINUE;
    });
    refreshStats().catch(logErr);
    const autotest = GLib.getenv('ASR_AUTOTEST');
    if (autotest) {
      GLib.timeout_add(GLib.PRIORITY_DEFAULT, 800, () => {
        webview.evaluate_javascript(autotest, -1, null, null, null, null);
        return GLib.SOURCE_REMOVE;
      });
    }
  });
}

function handleMessage(raw, view) {
  let msg;
  try {
    msg = JSON.parse(raw);
  } catch (e) {
    logErr(e);
    return;
  }
  switch (msg.type) {
    case 'ready':
      state.readyViews.add(view);
      if (view === state.webview) {
        state.uiReady = true;
        refreshStats().catch(logErr);
      } else {
        sendToView(view, { type: 'shortcut', binding: state.config.shortcut.binding });
        sendOverlayState();
      }
      break;
    case 'refresh':
      refreshStats().catch(logErr);
      break;
    case 'start-service':
      startService(msg.id).catch(logErr);
      break;
    case 'stop-service':
      stopService(msg.id).catch(logErr);
      break;
    case 'select-service':
      selectService(msg.id);
      break;
    case 'add-service':
      addService(msg);
      break;
    case 'install-env':
      installEnvironment(msg.id).catch(logErr);
      break;
    case 'uninstall-env':
      uninstallEnvironment(msg.id).catch(logErr);
      break;
    case 'model:download':
      downloadModel(msg.id).catch(logErr);
      break;
    case 'model:delete':
      deleteModel(msg.id).catch(logErr);
      break;
    case 'model:select':
      selectModel(msg.id).catch(logErr);
      break;
    case 'model:pause':
      pauseModelDownload(msg.id);
      break;
    case 'model:cancel':
      cancelModelDownload(msg.id);
      break;
    case 'vad:apply':
      applyVadSettings(msg).catch(logErr);
      break;
    case 'deps:fix':
      runDepsFix('docker').catch(logErr);
      break;
    case 'deps:fix-ydotool':
      runDepsFix('ydotool').catch(logErr);
      break;
    case 'plugins:refresh':
      fetchPluginIndex().catch(logErr);
      break;
    case 'plugin:install':
      installPlugin(msg.id).catch(logErr);
      break;
    case 'plugin:uninstall':
      uninstallPlugin(msg.id).catch(logErr);
      break;
    case 'ai:save':
      saveAiSettings(msg);
      break;
    case 'ai:model:save':
      saveCloudModel(msg);
      break;
    case 'ai:model:delete':
      deleteCloudModel(msg.id);
      break;
    case 'ai:model:select':
      selectAiModel(msg.ref).catch(logErr);
      break;
    case 'ai:summarize':
      aiSummarize(msg.text).catch(logErr);
      break;
    case 'llm:install-env':
      llmInstallEnv().catch(logErr);
      break;
    case 'llm:uninstall-env':
      llmUninstallEnv().catch(logErr);
      break;
    case 'llm:start':
      llmStart().catch(logErr);
      break;
    case 'llm:set-port':
      llmSetPort(msg.port).catch(logErr);
      break;
    case 'llm:stop':
      llmStop().catch(logErr);
      break;
    case 'llm:select':
      llmSelectModel(msg.id).catch(logErr);
      break;
    case 'llm:download':
      llmDownloadModel(msg.id).catch(logErr);
      break;
    case 'llm:delete':
      llmDeleteModel(msg.id).catch(logErr);
      break;
    case 'llm:pause':
      pauseModelDownload(msg.id);
      break;
    case 'llm:cancel':
      cancelModelDownload(msg.id);
      break;
    case 'install-shortcut':
      installShortcut(msg.binding).catch(logErr);
      break;
    case 'uninstall-shortcut':
      uninstallShortcut().catch(logErr);
      break;
    case 'start-record':
      startRecording();
      break;
    case 'stop-record':
      stopRecording().catch(logErr);
      break;
    case 'copy':
      setClipboard(String(msg.text ?? '')).catch(logErr);
      sendToUI({ type: 'toast', text: '已复制到剪贴板' });
      break;
    case 'overlay-close':
      closeOverlayAndInject().catch(logErr);
      break;
    case 'overlay-cancel':
      cancelOverlay();
      break;
    case 'quit-app':
      state.quitting = true;
      app.quit();
      break;
    case 'inject:set':
      setInjectOptions(msg).catch(logErr);
      break;
    case 'open-url':
      openExternalUrl(String(msg.url || ''));
      break;
    case 'wizard:finish':
      finishWizard();
      break;
    case 'tuxim:diagnose':
      diagnoseTuxIm().catch(e => {
        sendToUI({ type: 'tuxim:diagnosis', report: { ts: Date.now(), checks: [], code: 'internal_error', params: { error: String(e.message || e) } } });
      });
      break;
    case 'history:clear':
      clearHistory();
      break;
    case 'replacements:save':
      saveReplacements(msg.text);
      refreshStats().catch(logErr);
      break;
    case 'replacements:fuzzy':
      if (state.config) {
        state.config.replacementsFuzzy = Boolean(msg.enabled);
        saveConfig();
        sendToUI({
          type: 'toast',
          text: msg.enabled ? '已开启近音匹配' : '已关闭近音匹配',
        });
        refreshStats().catch(logErr);
      }
      break;
    case 'inject-text':
      injectText(String(msg.text ?? '')).catch(logErr);
      break;
    case 'correct:set':
      if (state.config) {
        state.config.correct = { enabled: Boolean(msg.enabled) };
        saveConfig();
        sendToUI({
          type: 'toast',
          text: msg.enabled ? '已开启转写智能纠错' : '已关闭转写智能纠错',
        });
        refreshStats().catch(logErr);
      }
      break;
    case 'autostart:set':
      if (setAutostart(Boolean(msg.enabled))) {
        sendToUI({ type: 'toast', text: msg.enabled ? '已开启开机自启动（后台常驻）' : '已关闭开机自启动' });
      } else {
        sendToUI({ type: 'toast', text: '设置开机自启动失败' });
      }
      refreshStats().catch(logErr);
      break;
    default:
      break;
  }
}

/* ------------------------------ 应用入口 ------------------------------ */

// --smoke：打包 / CI 用，构造与正式窗口相同的对象（Adw.ToolbarView + WebKit.WebView）后立即退出，
// 用来验证目标发行版的 GTK4 / libadwaita / WebKitGTK 6.0 是否齐备（需要 DISPLAY，配合 xvfb-run）。
if (ARGV.includes('--smoke')) {
  const smokeApp = new Adw.Application({ application_id: `${APP_ID}.Smoke` });
  smokeApp.connect('activate', () => {
    const win = new Adw.ApplicationWindow({ application: smokeApp, title: 'smoke' });
    const toolbar = new Adw.ToolbarView();
    const header = new Adw.HeaderBar();
    header.set_title_widget(new Adw.WindowTitle({ title: 'smoke' }));
    toolbar.add_top_bar(header);
    toolbar.set_content(new WebKit.WebView());
    win.set_content(toolbar);
    win.present();
    if (!Gdk.Display.get_default()) throw new Error('no Gdk.Display');
    print(
      `smoke ok: gjs=${System.version} gtk=${Gtk.get_major_version()}.${Gtk.get_minor_version()}.${Gtk.get_micro_version()} ` +
        `adw=${Adw.get_major_version()}.${Adw.get_minor_version()}.${Adw.get_micro_version()} ` +
        `webkit=${WebKit.get_major_version()}.${WebKit.get_minor_version()}.${WebKit.get_micro_version()}`
    );
    GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
      smokeApp.quit();
      return GLib.SOURCE_REMOVE;
    });
  });
  smokeApp.run([]);
  System.exit(0);
}

const app = new Adw.Application({ application_id: APP_ID });

function consumeOverlayRequest() {
  try {
    if (GLib.file_test(OVERLAY_REQUEST_FILE, GLib.FileTest.EXISTS)) {
      GLib.unlink(OVERLAY_REQUEST_FILE);
      return true;
    }
  } catch (e) {
    logErr(e);
  }
  return false;
}

app.connect('activate', () => {
  const overlayRequested = START_OVERLAY || consumeOverlayRequest();
  writeLog(`activate (existing=${Boolean(state.window)} overlayRequested=${overlayRequested})`);
  if (!state.pluginInited) {
    state.pluginInited = true;
    loadPluginIndexCache();
    reloadPluginModels();
  }
  if (!state.config) {
    state.config = loadConfig();
    migrateLegacyModels(state.config);
  }
  if (!state.ai) state.ai = loadAiConfig();
  migrateLegacyAutostart();
  initTuxImWatch();
  if (state.pluginInited && !state.pluginHooksLoaded) {
    state.pluginHooksLoaded = true;
    preloadPluginHooks().catch(logErr);
    fetchPluginIndex().catch(logErr);
  }
  if (!state.controlExport) setupControl();

  if (state.window) {
    if (overlayRequested) {
      showOverlay();
    } else {
      state.window.present();
    }
    return;
  }

  const win = new Adw.ApplicationWindow({
    application: app,
    title: 'ASR 语音输入法',
    default_width: 1140,
    default_height: 820,
  });
  state.window = win;

  const webview = new WebKit.WebView();
  state.webview = webview;
  webview.set_hexpand(true);
  webview.set_vexpand(true);
  const settings = webview.get_settings();
  settings.enableDeveloperExtras = true;
  settings.enableWriteConsoleMessagesToStdout = true;
  registerBridge(webview);

  win.connect('close-request', () => {
    if (state.quitting) return false;
    // 关窗只是隐藏：快捷键和后台转写继续可用（退出请用侧栏「退出」或注销）
    if (state.recording || state.transcribing) cancelRecording();
    hideOverlay();
    win.hide();
    if (!state.backgroundHintShown) {
      state.backgroundHintShown = true;
      notify('ASR 语音输入法', '仍在后台运行，快捷键可继续使用');
    }
    return true;
  });

  // 标题栏：Adw.ApplicationWindow 默认没有标题栏，需要自己加 HeaderBar
  const header = new Adw.HeaderBar();
  header.set_title_widget(new Adw.WindowTitle({
    title: 'ASR 语音输入法',
    subtitle: '本地离线语音输入法',
  }));

  const toolbar = new Adw.ToolbarView();
  toolbar.add_top_bar(header);
  toolbar.set_content(webview);

  win.set_content(toolbar);
  if (!overlayRequested && !HIDDEN) win.present();
  webview.load_uri(UI_URI);

  if (overlayRequested) quickStartOverlay().catch(logErr);
});

app.connect('shutdown', () => {
  cancelRecording();
  stopOverlayHelper();
  if (state.statsTimer) {
    GLib.source_remove(state.statsTimer);
    state.statsTimer = 0;
  }
  if (state.controlExport) {
    try {
      state.controlExport.unexport();
    } catch (e) {
      /* ignore */
    }
    state.controlExport = null;
  }
});

writeLog(`start ${ARGV.join(' ')}`);
app.run(ARGV);
