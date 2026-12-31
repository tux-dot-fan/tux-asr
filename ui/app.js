'use strict';

const $ = (id) => document.getElementById(id);

const els = {
  pill: $('service-pill'),
  pillText: $('service-pill-text'),
  nav: $('nav'),
  serviceList: $('service-list'),
  newNodeName: $('new-service-name'),
  newServicePort: $('new-service-port'),
  btnAddService: $('btn-add-service'),
  btnStart: $('btn-start'),
  btnStop: $('btn-stop'),
  btnRefresh: $('btn-refresh'),
  btnInstall: $('btn-install'),
  btnUninstall: $('btn-uninstall'),
  statState: $('stat-state'),
  statCpu: $('stat-cpu'),
  statMem: $('stat-mem'),
  statModels: $('stat-models'),
  statImage: $('stat-image'),
  statDisk: $('stat-disk'),
  serviceHint: $('service-hint'),
  depWarn: $('dep-warn'),
  depTitle: $('dep-title'),
  depDetail: $('dep-detail'),
  depText: $('dep-text'),
  depCmd: $('dep-cmd'),
  btnDepFix: $('btn-dep-fix'),
  btnDepCopy: $('btn-dep-copy'),
  depNote: $('dep-note'),
  depWarnYdotool: $('dep-warn-ydotool'),
  depYdotoolCmd: $('dep-ydotool-cmd'),
  btnDepYdotoolFix: $('btn-dep-ydotool-fix'),
  btnDepYdotoolCopy: $('btn-dep-ydotool-copy'),
  depYdotoolNote: $('dep-ydotool-note'),
  pluginStatus: $('plugin-status'),
  llmPluginStatus: $('llm-plugin-status'),
  btnOpenPlugins: $('btn-open-plugins'),
  btnOpenLlmPlugins: $('btn-open-llm-plugins'),
  pluginModal: $('plugin-modal'),
  pluginModalList: $('plugin-modal-list'),
  pluginModalStatus: $('plugin-modal-status'),
  pluginModalHint: $('plugin-modal-hint'),
  btnModalRefresh: $('btn-modal-refresh'),
  btnModalClose: $('btn-modal-close'),
  modalTabs: Array.from(document.querySelectorAll('.modal-tab')),
  modelList: $('model-list'),
  modelsHint: $('models-hint'),
  vadHint: $('vad-hint'),
  vadThreshold: $('vad-threshold'),
  vadMinSilence: $('vad-min-silence'),
  vadMinSpeech: $('vad-min-speech'),
  vadMaxSpeech: $('vad-max-speech'),
  vadAutoGain: $('vad-auto-gain'),
  btnVadApply: $('btn-vad-apply'),
  shortcutBinding: $('shortcut-binding'),
  btnShortcutInstall: $('btn-shortcut-install'),
  btnShortcutRemove: $('btn-shortcut-remove'),
  injectRestore: $('inject-restore-clipboard'),
  autostart: $('autostart-enabled'),
  correctEnabled: $('correct-enabled'),
  shortcutStatus: $('shortcut-status'),
  envLog: $('env-log'),
  timer: $('timer'),
  btnRecord: $('btn-record'),
  recordLabel: $('record-label'),
  recordStatus: $('record-status'),
  recordSub: $('record-sub'),
  text: $('text'),
  asrText: $('asr-text'),
  asrCharCount: $('asr-char-count'),
  correctStatus: $('correct-status'),
  charCount: $('char-count'),
  btnClear: $('btn-clear'),
  btnCopy: $('btn-copy'),
  btnAiSummarize: $('btn-ai-summarize'),
  aiBaseUrl: $('ai-base-url'),
  aiApiKey: $('ai-api-key'),
  aiModel: $('ai-model'),
  aiPrompt: $('ai-prompt'),
  btnAiSave: $('btn-ai-save'),
  aiStatus: $('ai-status'),
  llmState: $('llm-state'),
  llmCurrentModel: $('llm-current-model'),
  llmUrl: $('llm-url'),
  llmPortInput: $('llm-port-input'),
  btnLlmSavePort: $('btn-llm-save-port'),
  llmHint: $('llm-hint'),
  btnLlmStart: $('btn-llm-start'),
  btnLlmStop: $('btn-llm-stop'),
  btnLlmInstall: $('btn-llm-install'),
  btnLlmUninstall: $('btn-llm-uninstall'),
  btnLlmUseAi: $('btn-llm-use-ai'),
  llmModelList: $('llm-model-list'),
  historyList: $('history-list'),
  btnHistoryClear: $('btn-history-clear'),
  replacements: $('replacements'),
  btnReplacementsSave: $('btn-replacements-save'),
  replacementsStatus: $('replacements-status'),
  replacementsFuzzy: $('replacements-fuzzy'),
  toast: $('toast'),
};

const ui = {
  panel: 'services',
  recording: false,
  transcribing: false,
  serviceRunning: false,
  activeHealthy: false,
  services: [],
  activeId: null,
  serviceSig: '',
  lastStats: null,
  models: [],
  vad: null,
  modelsSig: '',
  expandedModels: new Set(),
  progress: {},
  aiBusy: false,
  llm: null,
  history: [],
  ai: {},
  expandedLlm: new Set(),
  llmSig: '',
  llmUninstallConfirmUntil: 0,
  llmUninstallTimer: 0,
  busy: new Set(),
  shortcutInstalled: false,
  recordStart: 0,
  timerId: 0,
  toastTimer: 0,
  uninstallConfirmUntil: 0,
  uninstallTimer: 0,
};

/* 服务名来自配置（用户数据），只把内置默认名里的「（默认）」换成当前语言 */
function localizeServiceName(name) {
  const s = String(name || '');
  return i18nLang() === 'zh' ? s : s.replace('（默认）', ' (' + t('默认') + ')');
}

function native(type, payload = {}) {
  try {
    window.webkit?.messageHandlers?.native?.postMessage(JSON.stringify({ type, ...payload }));
  } catch (e) {
    console.error('native bridge error', e);
  }
}

function fmtBytes(n) {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return '—';
  let v = Number(n);
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v >= 100 || i === 0 ? v.toFixed(0) : v.toFixed(1)} ${units[i]}`;
}

function fmtDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function fmtSpeed(bytesPerSec) {
  if (!bytesPerSec || !Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return '—';
  return `${fmtBytes(bytesPerSec)}/s`;
}

function toast(message) {
  if (!message) return;
  els.toast.textContent = localizeNative(String(message));
  els.toast.classList.add('show');
  clearTimeout(ui.toastTimer);
  ui.toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2600);
}

function appendLog(text) {
  const line = String(text ?? '');
  els.envLog.textContent += (els.envLog.textContent ? '\n' : '') + line;
  const lines = els.envLog.textContent.split('\n');
  if (lines.length > 200) els.envLog.textContent = lines.slice(-200).join('\n');
  els.envLog.scrollTop = els.envLog.scrollHeight;
}

function updateCharCount() {
  els.charCount.textContent = t('{n} 字', { n: [...els.text.value].length });
  els.asrCharCount.textContent = t('{n} 字', { n: [...els.asrText.value].length });
}

function setCorrectStatus(text, kind) {
  if (!els.correctStatus) return;
  els.correctStatus.textContent = text || '—';
  els.correctStatus.classList.toggle('ok', kind === 'ok');
  els.correctStatus.classList.toggle('warn', kind === 'warn');
}

function setTimerRunning(running) {
  if (ui.timerId) {
    clearInterval(ui.timerId);
    ui.timerId = 0;
  }
  if (running) {
    ui.recordStart = Date.now();
    els.timer.textContent = '00:00';
    els.timer.classList.add('recording');
    ui.timerId = setInterval(() => {
      els.timer.textContent = fmtDuration(Date.now() - ui.recordStart);
    }, 250);
  } else {
    els.timer.classList.remove('recording');
  }
}

function activeService() {
  return ui.services.find((s) => s.id === ui.activeId) || null;
}

function isEnvBusy(id) {
  return ui.busy.has(`env:${id}`);
}

/* ---------- 面板切换 ---------- */

function showPanel(panel) {
  ui.panel = panel;
  for (const item of els.nav.querySelectorAll('.nav-item')) {
    item.classList.toggle('active', item.dataset.panel === panel);
  }
  for (const p of document.querySelectorAll('.panel')) {
    p.hidden = p.id !== `panel-${panel}`;
  }
}

/* ---------- 服务 ---------- */

function applyRecordingUI() {
  const recording = ui.recording;
  const transcribing = ui.transcribing;
  els.btnRecord.classList.toggle('recording', recording);
  els.recordLabel.textContent = recording ? t('停止录音') : transcribing ? t('识别中…') : t('开始录音');
  els.btnRecord.disabled = transcribing || (!recording && !ui.serviceRunning);
  els.text.readOnly = recording || transcribing || ui.aiBusy;
  els.asrText.readOnly = true;
  els.btnClear.disabled = recording || transcribing || ui.aiBusy;
  els.btnAiSummarize.disabled = recording || transcribing || ui.aiBusy;
  els.btnAiSummarize.textContent = ui.aiBusy ? t('总结中…') : t('AI 总结');
}

function applyServiceUI() {
  const svc = activeService();
  const exists = Boolean(svc);
  const busy = exists ? isEnvBusy(svc.id) : false;
  els.btnStart.disabled = !exists || busy || svc.running;
  els.btnStop.disabled = !exists || busy || !svc.running;
  els.btnInstall.disabled = !exists || busy;
  els.btnUninstall.disabled = !exists || busy;
  els.btnInstall.textContent = busy ? t('处理中…') : t('安装环境');
  els.btnRefresh.disabled = ui.busy.size > 0;
  els.btnVadApply.disabled = ui.busy.size > 0;
  updateLlmUI();
  els.btnStart.textContent = exists && svc.running && !ui.activeHealthy ? t('启动中…') : t('启动');
  els.btnAddService.disabled = ui.busy.size > 0;
}

function renderServices() {
  const sig = JSON.stringify(ui.services.map((s) => [s.id, s.active, s.containerState, s.installed]));
  if (sig === ui.serviceSig) return;
  ui.serviceSig = sig;
  els.serviceList.textContent = '';
  if (!ui.services.length) {
    const empty = document.createElement('div');
    empty.className = 'service-empty';
    empty.textContent = t('还没有配置 ASR 服务，按下方表单添加一个');
    els.serviceList.appendChild(empty);
    return;
  }
  for (const svc of ui.services) {
    const label = document.createElement('label');
    label.className = 'service-item' + (svc.active ? ' active' : '');

    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'asr-service';
    radio.checked = Boolean(svc.active);
    radio.addEventListener('change', () => {
      if (svc.active) return;
      native('select-service', { id: svc.id });
    });
    label.appendChild(radio);

    const main = document.createElement('div');
    main.className = 'svc-main';
    const name = document.createElement('span');
    name.className = 'svc-name';
    name.textContent = localizeServiceName(svc.name);
    const meta = document.createElement('span');
    meta.className = 'svc-meta';
    meta.textContent = t('{url} · 容器 {container}{suffix}', {
      url: svc.url,
      container: svc.container,
      suffix: svc.builtin ? t(' · 默认') : '',
    });
    main.appendChild(name);
    main.appendChild(meta);
    label.appendChild(main);

    const badge = document.createElement('span');
    if (svc.running) {
      badge.className = 'badge running';
      badge.textContent = t('运行中');
    } else if (svc.installed) {
      badge.className = 'badge stopped';
      badge.textContent = t('已停止');
    } else {
      badge.className = 'badge missing';
      badge.textContent = t('未安装');
    }
    label.appendChild(badge);
    els.serviceList.appendChild(label);
  }
}

/* ---------- 模型 ---------- */

function toggleModelExpanded(id) {
  if (ui.expandedModels.has(id)) ui.expandedModels.delete(id);
  else ui.expandedModels.add(id);
  ui.modelsSig = '';
  renderModels();
}

function renderModels() {
  const busySig = JSON.stringify([...ui.busy].sort());
  const progSig = JSON.stringify(Object.keys(ui.progress).sort().map((k) => {
    const p = ui.progress[k];
    return [k, p.file, Math.round((p.downloaded / (p.total || 1)) * 100), Math.round(p.downloaded / 1048576), Boolean(p.paused)];
  }));
  const sig = JSON.stringify(ui.models.map((m) => [m.id, m.source, m.version, m.installed, m.selected, m.usedBy, m.files.map((f) => f.installed)])) + '|' + busySig + '|' + progSig;
  if (sig === ui.modelsSig) return;
  ui.modelsSig = sig;
  els.modelList.textContent = '';
  for (const m of ui.models) {
    const item = document.createElement('div');
    item.className = 'model-item' + (m.selected ? ' selected' : '');
    item.dataset.id = m.id;

    const head = document.createElement('div');
    head.className = 'model-head';

    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'asr-model';
    radio.className = 'model-radio';
    radio.checked = Boolean(m.selected);
    radio.disabled = !m.installed || ui.busy.size > 0;
    radio.title = m.installed ? t('使用此模型') : t('先下载模型');
    radio.addEventListener('change', () => {
      if (m.selected) return;
      native('model:select', { id: m.id });
    });
    head.appendChild(radio);

    const main = document.createElement('div');
    main.className = 'model-main';
    const title = document.createElement('div');
    title.className = 'model-title';
    const modelLabel = (i18nLang() === 'en' && m.nameEn) ? m.nameEn : m.name;
    title.appendChild(document.createTextNode(modelLabel));
    if (m.source === 'installed') {
      const bPlugin = document.createElement('span');
      bPlugin.className = 'badge plugin';
      bPlugin.textContent = t('插件');
      bPlugin.title = t('通过插件清单安装的模型') + (m.version ? ` v${m.version}` : '');
      title.appendChild(bPlugin);
    }
    const bDownloaded = document.createElement('span');
    if (m.installed) {
      bDownloaded.className = 'badge running';
      bDownloaded.textContent = t('已下载');
    } else {
      bDownloaded.className = 'badge missing';
      bDownloaded.textContent = t('未下载');
    }
    title.appendChild(bDownloaded);
    if (m.selected) {
      const bSelected = document.createElement('span');
      bSelected.className = 'badge selected';
      bSelected.textContent = t('使用中');
      title.appendChild(bSelected);
    }
    main.appendChild(title);

    const meta = document.createElement('div');
    meta.className = 'model-meta';
    const parts = [m.type, m.quantization || 'int8', fmtBytes(m.totalBytes)];
    if (m.usedBy && m.usedBy.length) parts.push(t('用于：{list}', { list: m.usedBy.map(localizeServiceName).join('、') }));
    meta.textContent = parts.join(' · ');
    main.appendChild(meta);
    head.appendChild(main);

    const expanded = ui.expandedModels.has(m.id);
    const arrow = document.createElement('button');
    arrow.type = 'button';
    arrow.className = 'model-expand';
    arrow.textContent = expanded ? '▾' : '▸';
    arrow.title = t('展开 / 收起');
    arrow.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleModelExpanded(m.id);
    });
    head.appendChild(arrow);

    head.addEventListener('click', (e) => {
      if (e.target.closest('input,button')) return;
      toggleModelExpanded(m.id);
    });
    item.appendChild(head);

    const prog = ui.progress[m.id];
    if (prog) {
      const pct = prog.total > 0 ? Math.min(100, Math.round((prog.downloaded / prog.total) * 100)) : 0;
      const row = document.createElement('div');
      row.className = 'model-progress';
      const bar = document.createElement('div');
      bar.className = 'progress-bar';
      const fill = document.createElement('div');
      fill.className = 'progress-fill';
      fill.style.width = `${pct}%`;
      bar.appendChild(fill);
      row.appendChild(bar);
      const text = document.createElement('div');
      text.className = 'progress-text';
      const idx = prog.index != null ? ` (${prog.index + 1}/${prog.count})` : '';
      text.textContent = `${prog.file || ''}${idx}  ${fmtBytes(prog.downloaded)} / ${fmtBytes(prog.total)}  ${pct}%  ${fmtSpeed(prog.speed)}${prog.paused ? '  · ' + t('已暂停') : ''}`;
      row.appendChild(text);
      const rowBtns = document.createElement('div');
      rowBtns.className = 'btn-row';
      rowBtns.style.marginTop = '8px';
      const pauseBtn = document.createElement('button');
      pauseBtn.type = 'button';
      pauseBtn.className = 'btn ghost';
      pauseBtn.textContent = prog.paused ? t('继续') : t('暂停');
      pauseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        native('model:pause', { id: m.id });
      });
      rowBtns.appendChild(pauseBtn);
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'btn danger';
      cancelBtn.textContent = t('取消');
      cancelBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        native('model:cancel', { id: m.id });
      });
      rowBtns.appendChild(cancelBtn);
      row.appendChild(rowBtns);
      item.appendChild(row);
    }

    const body = document.createElement('div');
    body.className = 'model-body';
    body.hidden = !expanded;

    const desc = document.createElement('p');
    desc.className = 'model-desc';
    desc.textContent = (i18nLang() === 'en' && m.descEn) ? m.descEn : tModelDesc(m.id, m.desc);
    body.appendChild(desc);

    const files = document.createElement('ul');
    files.className = 'model-files';
    for (const f of m.files || []) {
      const li = document.createElement('li');
      li.textContent = `${f.installed ? '✓' : '·'} ${f.path}  (${fmtBytes(f.sizeBytes)})`;
      files.appendChild(li);
    }
    body.appendChild(files);

    const actions = document.createElement('div');
    actions.className = 'btn-row';
    if (!m.installed && !prog) {
      const dl = document.createElement('button');
      dl.type = 'button';
      dl.className = 'btn primary';
      dl.textContent = ui.busy.has('model:' + m.id) ? t('处理中…') : t('下载');
      dl.disabled = ui.busy.size > 0;
      dl.addEventListener('click', (e) => {
        e.stopPropagation();
        native('model:download', { id: m.id });
      });
      actions.appendChild(dl);
    }
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn danger';
    del.textContent = t('删除');
    del.disabled = ui.busy.size > 0 || !m.installed || (m.usedBy && m.usedBy.length > 0);
    del.title = m.usedBy && m.usedBy.length ? t('正被服务使用，先切换模型') : '';
    del.addEventListener('click', (e) => {
      e.stopPropagation();
      native('model:delete', { id: m.id });
    });
    actions.appendChild(del);
    body.appendChild(actions);
    item.appendChild(body);
    els.modelList.appendChild(item);
  }
}

/* ---------- 插件 / 模型源 ---------- */

function pluginGroupStatus(plugins, entries) {
  if (!plugins) return '—';
  const installed = entries.filter((e) => e.installed).length;
  if (plugins.fetching && !plugins.ok) return t('正在获取插件清单…');
  if (plugins.ok) {
    if (!entries.length) return t('清单里暂无可用插件');
    return t('{n} 个可用插件，已安装 {m} 个', { n: entries.length, m: installed });
  }
  if (plugins.error) return t('清单获取失败：{err}；显示缓存 / 已安装插件', { err: plugins.error });
  return '—';
}

function renderPlugins(plugins) {
  if (!plugins) return;
  ui.plugins = plugins;
  const all = plugins.entries || [];
  const asr = all.filter((e) => e.kind !== 'llm-model');
  const llm = all.filter((e) => e.kind === 'llm-model');
  const s1 = pluginGroupStatus(plugins, asr);
  const s2 = pluginGroupStatus(plugins, llm);
  if (els.pluginStatus && els.pluginStatus.textContent !== s1) els.pluginStatus.textContent = s1;
  if (els.llmPluginStatus && els.llmPluginStatus.textContent !== s2) els.llmPluginStatus.textContent = s2;
  if (els.pluginModal && !els.pluginModal.hidden) renderPluginModal(false);
}

function currentModalEntries() {
  const all = (ui.plugins && ui.plugins.entries) || [];
  return all.filter((e) => (ui.pluginModalKind === 'llm-model' ? e.kind === 'llm-model' : e.kind !== 'llm-model'));
}

function renderPluginModal(force) {
  if (!els.pluginModal || !els.pluginModalList) return;
  const plugins = ui.plugins;
  if (!plugins) {
    if (els.pluginModalStatus) els.pluginModalStatus.textContent = t('正在获取插件清单…');
    els.pluginModalList.textContent = '';
    return;
  }
  const entries = currentModalEntries();
  const sig = JSON.stringify([
    i18nLang(), ui.pluginModalKind, plugins.ok, plugins.fetching, plugins.error, plugins.indexUrl,
    entries.map((e) => [e.id, e.kind, e.version, e.installed, e.installedVersion, e.updatable, e.compatible, e.busy]),
  ]) + '|' + JSON.stringify([...ui.busy].sort());
  if (!force && ui.pluginModalSig === sig) return;
  ui.pluginModalSig = sig;

  const all = plugins.entries || [];
  const counts = {
    'asr-model': all.filter((e) => e.kind !== 'llm-model').length,
    'llm-model': all.filter((e) => e.kind === 'llm-model').length,
  };
  for (const tab of els.modalTabs) {
    const k = tab.dataset.kind;
    tab.classList.toggle('active', k === ui.pluginModalKind);
    tab.textContent = `${t(k === 'llm-model' ? '本地 LLM' : 'ASR 模型')} (${counts[k] || 0})`;
    tab.setAttribute('aria-selected', k === ui.pluginModalKind ? 'true' : 'false');
  }
  els.btnModalRefresh.disabled = Boolean(plugins.fetching);
  els.btnModalRefresh.textContent = plugins.fetching ? t('检查中…') : t('检查更新');
  els.pluginModalStatus.textContent = pluginGroupStatus(plugins, entries);
  els.pluginModalHint.textContent = t('清单地址：{url}；安装前会校验清单与文件的 sha256。插件可携带可选脚本（约定 plugin.js，在应用内运行），只安装你信任的来源。', {
    url: plugins.indexUrl || '—',
  });

  els.pluginModalList.textContent = '';
  if (!entries.length) {
    const empty = document.createElement('p');
    empty.className = 'hint';
    empty.style.margin = '8px 0';
    empty.textContent = t('清单里暂无可用插件');
    els.pluginModalList.appendChild(empty);
    return;
  }

  for (const e of entries) {
    const item = document.createElement('div');
    item.className = 'model-item';
    item.dataset.id = e.id;

    const head = document.createElement('div');
    head.className = 'model-head';
    const main = document.createElement('div');
    main.className = 'model-main';

    const title = document.createElement('div');
    title.className = 'model-title';
    title.appendChild(document.createTextNode(e.name));
    const bInstalled = document.createElement('span');
    if (e.installed) {
      bInstalled.className = 'badge running';
      bInstalled.textContent = t('已安装 v{ver}', { ver: e.installedVersion || e.version });
    } else {
      bInstalled.className = 'badge missing';
      bInstalled.textContent = t('未安装');
    }
    title.appendChild(bInstalled);
    if (e.updatable) {
      const bUp = document.createElement('span');
      bUp.className = 'badge selected';
      bUp.textContent = t('可更新 → v{ver}', { ver: e.version });
      title.appendChild(bUp);
    }
    if (!e.compatible) {
      const bInc = document.createElement('span');
      bInc.className = 'badge missing';
      bInc.textContent = t('需要更新应用');
      title.appendChild(bInc);
    }
    main.appendChild(title);

    const meta = document.createElement('div');
    meta.className = 'model-meta';
    const metaParts = [`v${e.version}`, fmtBytes(e.sizeBytes), `API v${e.apiVersion}`];
    if (e.capabilities && e.capabilities.length) metaParts.push(e.capabilities.join(', '));
    meta.textContent = metaParts.join(' · ');
    main.appendChild(meta);
    head.appendChild(main);
    item.appendChild(head);

    const desc = document.createElement('p');
    desc.className = 'model-desc';
    desc.textContent = (i18nLang() === 'en' && e.descEn) ? e.descEn : (e.desc || '');
    item.appendChild(desc);

    const actions = document.createElement('div');
    actions.className = 'btn-row';
    actions.style.marginTop = '8px';
    if (e.compatible && (!e.installed || e.updatable)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn primary';
      b.textContent = e.busy ? t('处理中…') : (e.updatable ? t('更新') : t('安装'));
      b.disabled = ui.busy.size > 0 || e.busy;
      b.addEventListener('click', () => native('plugin:install', { id: e.id }));
      actions.appendChild(b);
    }
    if (e.installed) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn danger';
      b.textContent = t('卸载插件');
      b.disabled = ui.busy.size > 0 || e.busy;
      b.addEventListener('click', () => native('plugin:uninstall', { id: e.id }));
      actions.appendChild(b);
    }
    if (!e.compatible) {
      const note = document.createElement('span');
      note.className = 'hint';
      note.style.margin = '0';
      note.textContent = t('该插件需要更新的应用版本（插件 API v{n}，当前 v{cur}）', { n: e.apiVersion, cur: plugins.apiVersion });
      actions.appendChild(note);
    }
    if (actions.childNodes.length) item.appendChild(actions);
    els.pluginModalList.appendChild(item);
  }
}

function openPluginModal(kind) {
  if (!els.pluginModal) return;
  ui.pluginModalKind = kind === 'llm-model' ? 'llm-model' : 'asr-model';
  els.pluginModal.hidden = false;
  ui.pluginModalSig = '';
  renderPluginModal(true);
  if (els.btnModalClose) els.btnModalClose.focus();
}

function closePluginModal() {
  if (!els.pluginModal) return;
  els.pluginModal.hidden = true;
  ui.pluginModalSig = '';
}

/* ---------- 本地 LLM ---------- */

function toggleLlmExpanded(id) {
  if (ui.expandedLlm.has(id)) ui.expandedLlm.delete(id);
  else ui.expandedLlm.add(id);
  ui.llmSig = '';
  renderLlm();
}

function renderLlm() {
  const llm = ui.llm;
  if (!llm) return;
  const progSig = JSON.stringify(Object.keys(ui.progress).sort().map((k) => {
    const p = ui.progress[k];
    return [k, p.file, Math.round((p.downloaded / (p.total || 1)) * 100), Boolean(p.paused)];
  }));
  const sig = JSON.stringify(llm.models.map((m) => [m.id, m.source, m.version, m.installed, m.selected])) + '|' + JSON.stringify([...ui.busy].sort()) + '|' + progSig;
  if (sig === ui.llmSig) return;
  ui.llmSig = sig;
  els.llmModelList.textContent = '';
  for (const m of llm.models) {
    const item = document.createElement('div');
    item.className = 'model-item' + (m.selected ? ' selected' : '');
    item.dataset.id = m.id;

    const head = document.createElement('div');
    head.className = 'model-head';
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'llm-model';
    radio.className = 'model-radio';
    radio.checked = Boolean(m.selected);
    radio.disabled = !m.installed || ui.busy.size > 0;
    radio.title = m.installed ? t('使用此模型') : t('先下载模型');
    radio.addEventListener('change', () => {
      if (m.selected) return;
      native('llm:select', { id: m.id });
    });
    head.appendChild(radio);

    const main = document.createElement('div');
    main.className = 'model-main';
    const title = document.createElement('div');
    title.className = 'model-title';
    const llmLabel = (i18nLang() === 'en' && m.nameEn) ? m.nameEn : m.name;
    title.appendChild(document.createTextNode(llmLabel));
    if (m.source === 'installed') {
      const bPlugin = document.createElement('span');
      bPlugin.className = 'badge plugin';
      bPlugin.textContent = t('插件');
      bPlugin.title = t('通过插件清单安装的模型') + (m.version ? ` v${m.version}` : '');
      title.appendChild(bPlugin);
    }
    const b = document.createElement('span');
    if (m.installed) {
      b.className = 'badge running';
      b.textContent = t('已下载');
    } else {
      b.className = 'badge missing';
      b.textContent = t('未下载');
    }
    title.appendChild(b);
    if (m.selected) {
      const s = document.createElement('span');
      s.className = 'badge selected';
      s.textContent = t('使用中');
      title.appendChild(s);
    }
    main.appendChild(title);
    const meta = document.createElement('div');
    meta.className = 'model-meta';
    meta.textContent = `${m.file} · ${fmtBytes(m.totalBytes)}`;
    main.appendChild(meta);
    head.appendChild(main);

    const expanded = ui.expandedLlm.has(m.id);
    const arrow = document.createElement('button');
    arrow.type = 'button';
    arrow.className = 'model-expand';
    arrow.textContent = expanded ? '▾' : '▸';
    arrow.title = t('展开 / 收起');
    arrow.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleLlmExpanded(m.id);
    });
    head.appendChild(arrow);
    head.addEventListener('click', (e) => {
      if (e.target.closest('input,button')) return;
      toggleLlmExpanded(m.id);
    });
    item.appendChild(head);

    const prog = ui.progress[m.id];
    if (prog) {
      const pct = prog.total > 0 ? Math.min(100, Math.round((prog.downloaded / prog.total) * 100)) : 0;
      const row = document.createElement('div');
      row.className = 'model-progress';
      const bar = document.createElement('div');
      bar.className = 'progress-bar';
      const fill = document.createElement('div');
      fill.className = 'progress-fill';
      fill.style.width = `${pct}%`;
      bar.appendChild(fill);
      row.appendChild(bar);
      const text = document.createElement('div');
      text.className = 'progress-text';
      text.textContent = `${prog.file || ''}  ${fmtBytes(prog.downloaded)} / ${fmtBytes(prog.total)}  ${pct}%  ${fmtSpeed(prog.speed)}${prog.paused ? '  · ' + t('已暂停') : ''}`;
      row.appendChild(text);
      const rowBtns = document.createElement('div');
      rowBtns.className = 'btn-row';
      rowBtns.style.marginTop = '8px';
      const pauseBtn = document.createElement('button');
      pauseBtn.type = 'button';
      pauseBtn.className = 'btn ghost';
      pauseBtn.textContent = prog.paused ? t('继续') : t('暂停');
      pauseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        native('llm:pause', { id: m.id });
      });
      rowBtns.appendChild(pauseBtn);
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'btn danger';
      cancelBtn.textContent = t('取消');
      cancelBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        native('llm:cancel', { id: m.id });
      });
      rowBtns.appendChild(cancelBtn);
      row.appendChild(rowBtns);
      item.appendChild(row);
    }

    const body = document.createElement('div');
    body.className = 'model-body';
    body.hidden = !expanded;
    const desc = document.createElement('p');
    desc.className = 'model-desc';
    desc.textContent = (i18nLang() === 'en' && m.descEn) ? m.descEn : tModelDesc(m.id, m.desc);
    body.appendChild(desc);
    const files = document.createElement('ul');
    files.className = 'model-files';
    const li = document.createElement('li');
    li.textContent = `${m.installed ? '✓' : '·'} ${m.file}  (${fmtBytes(m.totalBytes)})`;
    files.appendChild(li);
    body.appendChild(files);
    const actions = document.createElement('div');
    actions.className = 'btn-row';
    if (!m.installed && !prog) {
      const dl = document.createElement('button');
      dl.type = 'button';
      dl.className = 'btn primary';
      dl.textContent = ui.busy.has('llm:model:' + m.id) ? t('处理中…') : t('下载');
      dl.disabled = ui.busy.size > 0;
      dl.addEventListener('click', (e) => {
        e.stopPropagation();
        native('llm:download', { id: m.id });
      });
      actions.appendChild(dl);
    }
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn danger';
    del.textContent = t('删除');
    del.disabled = ui.busy.size > 0 || !m.installed || m.selected;
    del.title = m.selected ? t('当前使用的模型，先切换再删除') : '';
    del.addEventListener('click', (e) => {
      e.stopPropagation();
      native('llm:delete', { id: m.id });
    });
    actions.appendChild(del);
    body.appendChild(actions);
    item.appendChild(body);
    els.llmModelList.appendChild(item);
  }
}

function updateLlmUI() {
  const llm = ui.llm;
  if (!llm) return;
  const busy = ui.busy.size > 0;
  els.btnLlmStart.disabled = busy || !llm.installed || llm.running || !llm.modelInstalled;
  els.btnLlmStart.title = llm.modelInstalled ? '' : t('该模型尚未下载，请先点「下载」');
  els.btnLlmStop.disabled = busy || !llm.running;
  els.btnLlmInstall.disabled = busy;
  els.btnLlmUninstall.disabled = busy;
  els.btnLlmUseAi.disabled = busy;
  els.btnLlmInstall.textContent = busy ? t('处理中…') : t('安装环境');
  els.llmUrl.textContent = llm.url;
  els.llmCurrentModel.textContent = llm.modelName;
  if (els.llmPortInput && document.activeElement !== els.llmPortInput) {
    const portStr = String(llm.port || 8080);
    if (els.llmPortInput.value !== portStr) els.llmPortInput.value = portStr;
  }
  els.btnLlmSavePort.disabled = busy;
  if (llm.running && llm.healthy) {
    els.llmState.textContent = t('运行中');
    els.llmState.style.color = 'var(--ok)';
  } else if (llm.running) {
    els.llmState.textContent = t('启动中 / 加载模型…');
    els.llmState.style.color = 'var(--warn)';
  } else if (llm.containerState === 'missing') {
    els.llmState.textContent = llm.imageExists ? t('未启动') : t('未安装');
    els.llmState.style.color = '';
  } else {
    els.llmState.textContent = t('已停止');
    els.llmState.style.color = '';
  }
  els.llmHint.textContent = t('容器 {container} · 镜像 {image} · 模型 {model}{missing}；当前 AI 接口：{url}', {
    container: llm.container,
    image: llm.image,
    model: llm.modelName,
    missing: llm.modelInstalled ? '' : t('（未下载）'),
    url: ui.ai.base_url || '—',
  });
}

/* ---------- 历史记录 ---------- */

function fmtHistoryTime(ts) {
  try {
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch (e) {
    return '';
  }
}

function renderHistory() {
  const list = Array.isArray(ui.history) ? ui.history : [];
  els.historyList.textContent = '';
  if (!list.length) {
    const empty = document.createElement('p');
    empty.className = 'hint history-empty';
    empty.textContent = t('暂无历史记录，录音或浮窗输入后会自动保存到这里');
    els.historyList.appendChild(empty);
    return;
  }
  list.forEach((item, idx) => {
    const row = document.createElement('div');
    row.className = 'history-item';

    const meta = document.createElement('div');
    meta.className = 'history-meta';
    const time = document.createElement('span');
    time.textContent = fmtHistoryTime(item.ts);
    const src = document.createElement('span');
    src.className = 'history-src';
    src.textContent = item.source === 'overlay' ? t('浮窗') : t('面板');
    meta.append(time, src);

    const text = document.createElement('div');
    text.className = 'history-text';
    text.textContent = item.text;

    const actions = document.createElement('div');
    actions.className = 'history-actions';
    const btnCopy = document.createElement('button');
    btnCopy.className = 'btn ghost';
    btnCopy.textContent = t('复制');
    btnCopy.dataset.action = 'copy';
    btnCopy.dataset.index = String(idx);
    const btnInject = document.createElement('button');
    btnInject.className = 'btn primary';
    btnInject.textContent = t('注入');
    btnInject.dataset.action = 'inject';
    btnInject.dataset.index = String(idx);
    actions.append(btnCopy, btnInject);

    row.append(meta, text, actions);
    els.historyList.appendChild(row);
  });
}

/* ---------- 状态更新 ---------- */

/* ---------- 依赖检查（Docker / ydotool）引导 ---------- */

const DEP_INFO = {
  missing: {
    title: '未检测到 Docker',
    text: '识别引擎（sherpa-onnx）和本地 LLM 都运行在 Docker 容器里，所以要先装好 Docker 才能启动服务。点「一键安装 Docker」会弹出管理员密码窗口，自动安装 Docker、启动服务并把当前用户加入 docker 组；也可以复制命令到终端手动执行。',
    btn: '一键安装 Docker',
    pill: '未安装 Docker',
  },
  daemon: {
    title: 'Docker 已安装，但服务没有运行',
    text: 'Docker 守护进程没有启动（或无法连接）。点下面按钮启动它并设为开机自启；也可以复制命令手动执行。',
    btn: '启动 Docker 服务',
    pill: 'Docker 未运行',
  },
  permission: {
    title: '当前用户无权访问 Docker',
    text: '识别服务需要当前用户直接调用 docker。点下面按钮会把当前用户加入 docker 组，并临时给 docker.sock 授权以便立即生效（重新登录后永久生效）；也可以复制命令手动执行。',
    btn: '修复权限',
    pill: '无 Docker 权限',
  },
  compose: {
    title: '缺少 Docker Compose 插件',
    text: 'Docker 已就绪，但缺少 docker compose 插件（构建和启动容器需要它）。点下面按钮安装，或复制命令手动执行。',
    btn: '安装 Compose 插件',
    pill: '缺少 Compose 插件',
  },
};

function renderDeps(deps) {
  if (!deps || !els.depWarn) return;
  ui.deps = deps;
  const d = deps.docker || { ok: true };
  if (d.ok) {
    els.depWarn.hidden = true;
  } else {
    const info = DEP_INFO[d.reason] || DEP_INFO.missing;
    els.depWarn.hidden = false;
    els.depTitle.textContent = t(info.title);
    els.depText.textContent = t(info.text);
    els.depCmd.textContent = d.cmd || '';
    els.depDetail.textContent = d.detail ? t('错误：{detail}', { detail: d.detail }) : (deps.distro && deps.distro.name ? deps.distro.name : '');
    els.btnDepFix.hidden = !d.canAuto;
    els.btnDepFix.disabled = Boolean(deps.busy);
    els.btnDepFix.textContent = deps.busy ? t('安装中…（日志里有进度）') : t(info.btn);
    els.depNote.textContent = d.canAuto ? t('需要管理员密码') : t('当前系统无法自动安装，请复制命令手动执行');
  }

  const y = deps.ydotool || { ok: true };
  if (els.depWarnYdotool) {
    if (y.ok) {
      els.depWarnYdotool.hidden = true;
    } else {
      els.depWarnYdotool.hidden = false;
      els.depYdotoolCmd.textContent = y.cmd || '';
      els.btnDepYdotoolFix.hidden = !y.canAuto;
      els.btnDepYdotoolFix.disabled = Boolean(deps.busy);
      els.btnDepYdotoolFix.textContent = (deps.busy && deps.busyTarget === 'ydotool') ? t('安装中…（日志里有进度）') : t('安装 ydotool');
      els.depYdotoolNote.textContent = y.canAuto ? t('需要管理员密码') : t('当前系统无法自动安装，请复制命令手动执行');
    }
  }
}

function onStats(msg) {
  ui.lastStats = msg;
  ui.services = Array.isArray(msg.services) ? msg.services : [];
  ui.models = Array.isArray(msg.models) ? msg.models : [];
  ui.vad = msg.vad || null;
  ui.llm = msg.llm || null;
  ui.history = Array.isArray(msg.history) ? msg.history : [];
  ui.ai = msg.ai || {};
  ui.correctEnabled = Boolean(msg.correct && msg.correct.enabled);
  ui.busy = new Set(Array.isArray(msg.busy) ? msg.busy : []);
  const active = ui.services.find((s) => s.active) || null;
  ui.activeId = active ? active.id : null;

  const svc = msg.service;
  ui.activeHealthy = Boolean(svc && svc.healthy);
  ui.serviceRunning = Boolean(
    svc && active && svc.id === active.id && svc.running && svc.healthy
  );
  const storage = msg.storage || {};

  const vs = msg.vadSettings || {};
  const setIf = (el, val) => {
    if (document.activeElement !== el && val !== undefined && val !== null) el.value = String(val);
  };
  setIf(els.vadThreshold, vs.threshold);
  setIf(els.vadMinSilence, vs.min_silence_duration);
  setIf(els.vadMinSpeech, vs.min_speech_duration);
  setIf(els.vadMaxSpeech, vs.max_speech_duration);
  if (document.activeElement !== els.vadAutoGain) els.vadAutoGain.checked = Boolean(vs.auto_gain);

  const ai = msg.ai || {};
  if (document.activeElement !== els.aiBaseUrl && ai.base_url !== undefined) els.aiBaseUrl.value = ai.base_url;
  if (document.activeElement !== els.aiModel && ai.model !== undefined) els.aiModel.value = ai.model;
  if (document.activeElement !== els.aiPrompt && ai.prompt !== undefined) els.aiPrompt.value = ai.prompt;
  els.aiApiKey.placeholder = ai.has_key ? t('已保存（留空保持不变）') : 'sk-...';
  els.aiStatus.textContent = ai.has_key
    ? t('已配置：{model} @ {url}', { model: ai.model || '', url: ai.base_url || '' })
    : t('未配置 API Key');

  if (msg.inject && document.activeElement !== els.injectRestore) {
    els.injectRestore.checked = msg.inject.restoreClipboard !== false;
  }
  if (msg.autostart && document.activeElement !== els.autostart) {
    els.autostart.checked = Boolean(msg.autostart.enabled);
  }
  if (msg.correct && document.activeElement !== els.correctEnabled) {
    els.correctEnabled.checked = Boolean(msg.correct.enabled);
  }
  if (msg.replacementsText !== undefined && document.activeElement !== els.replacements) {
    els.replacements.value = msg.replacementsText;
  }
  if (msg.replacementsCount !== undefined) {
    els.replacementsStatus.textContent = msg.replacementsCount
      ? t('已保存 {n} 条', { n: msg.replacementsCount })
      : t('未设置');
  }
  if (msg.replacementsFuzzy !== undefined && document.activeElement !== els.replacementsFuzzy) {
    els.replacementsFuzzy.checked = msg.replacementsFuzzy !== false;
  }

  if (msg.shortcut) {
    ui.shortcutInstalled = Boolean(msg.shortcut.installed);
    if (document.activeElement !== els.shortcutBinding && msg.shortcut.binding) {
      els.shortcutBinding.value = msg.shortcut.binding;
    }
    els.shortcutStatus.textContent = ui.shortcutInstalled
      ? t('已注册：{binding}', { binding: msg.shortcut.binding })
      : t('未注册');
    els.btnShortcutInstall.textContent = ui.shortcutInstalled ? t('更新快捷键') : t('注册快捷键');
    els.btnShortcutRemove.disabled = !ui.shortcutInstalled;
  }

  renderServices();
  renderModels();
  renderLlm();
  renderHistory();

  const selectedModel = ui.models.find((m) => m.selected) || null;
  els.modelsHint.textContent = active
    ? t('当前服务「{name}」使用模型：{model}。勾选其它已下载模型即可切换（服务会自动重启）', {
      name: localizeServiceName(active.name),
      model: selectedModel ? selectedModel.name : (active.model || '—'),
    })
    : t('请先在「ASR 引擎」中添加服务');
  els.vadHint.textContent = ui.vad && ui.vad.installed
    ? t('共享组件：Silero VAD 已下载')
    : t('共享组件：Silero VAD 未下载（下载任意模型时会自动下载）');

  els.pill.classList.remove('running', 'starting', 'stopped');
  if (active && svc && svc.id === active.id) {
    if (svc.running && svc.healthy) {
      els.pill.classList.add('running');
      els.pillText.textContent = t('运行中 · {name}', { name: localizeServiceName(active.name) });
      els.statState.textContent = t('运行中');
    } else if (svc.running) {
      els.pill.classList.add('starting');
      els.pillText.textContent = t('启动中 / 不健康 · {name}', { name: localizeServiceName(active.name) });
      els.statState.textContent = t('启动中');
    } else if (svc.state === 'missing') {
      els.pill.classList.add('stopped');
      els.pillText.textContent = t('未部署 · {name}', { name: localizeServiceName(active.name) });
      els.statState.textContent = t('未部署');
    } else {
      els.pill.classList.add('stopped');
      els.pillText.textContent = t('已停止 · {name}', { name: localizeServiceName(active.name) });
      els.statState.textContent = t('已停止');
    }
    els.statCpu.textContent = svc.cpu || '—';
    els.statMem.textContent = svc.memUsage || '—';
    els.statModels.textContent = fmtBytes(storage.modelsBytes);
    els.statImage.textContent = fmtBytes(storage.imageBytes);
    els.statDisk.textContent = fmtBytes(storage.diskFreeBytes);
    els.serviceHint.textContent = t('服务地址 {url} · 容器 {container} · 模型 {model}', {
      url: svc.url,
      container: svc.container,
      model: svc.modelName || svc.model || '—',
    });
  } else {
    els.pill.classList.add('stopped');
    els.pillText.textContent = t('未配置服务');
    els.statState.textContent = '—';
    els.statCpu.textContent = '—';
    els.statMem.textContent = '—';
    els.statModels.textContent = '—';
    els.statImage.textContent = '—';
    els.statDisk.textContent = '—';
    els.serviceHint.textContent = t('请添加一个 ASR 服务并安装环境');
  }

  renderDeps(msg.deps);
  renderPlugins(msg.plugins);

  // Docker 不可用时，侧栏状态胶囊直接说明原因（否则只显示服务已停止，用户不知道是 Docker 的问题）
  if (msg.deps && msg.deps.docker && !msg.deps.docker.ok) {
    const info = DEP_INFO[msg.deps.docker.reason] || DEP_INFO.missing;
    els.pill.classList.remove('running', 'starting');
    els.pill.classList.add('stopped');
    els.pillText.textContent = t(info.pill);
  }

  applyServiceUI();
  applyRecordingUI();
}

function onState(msg) {
  const wasRecording = ui.recording;
  ui.recording = Boolean(msg.recording);
  ui.transcribing = Boolean(msg.transcribing);

  if (ui.recording && !wasRecording) {
    els.asrText.value = '';
    els.text.value = '';
    setCorrectStatus('—');
    updateCharCount();
    els.recordStatus.textContent = t('正在录音并实时识别…');
    els.recordSub.textContent = t('再次点击按钮停止录音，停止后自动复制完整文本');
    setTimerRunning(true);
  } else if (!ui.recording && wasRecording) {
    setTimerRunning(false);
    if (ui.transcribing) {
      els.recordStatus.textContent = t('录音结束，正在转写完整音频…');
      els.recordSub.textContent = t('请稍候');
      setCorrectStatus(ui.correctEnabled ? t('转写 + AI 纠错中…') : t('转写中…'));
    }
  }
  if (!ui.recording && !ui.transcribing) {
    els.recordStatus.textContent = t('点击按钮开始录音，识别结果会实时显示在下方');
    els.recordSub.textContent = t('停止录音后自动复制到剪贴板');
    setTimerRunning(false);
  }
  applyRecordingUI();
}

function onPartial(msg) {
  if (msg.paused) {
    els.recordStatus.textContent = t('音频较长，实时预览已暂停（停止后仍会完整识别）');
    return;
  }
  if (typeof msg.text === 'string' && ui.recording) {
    els.asrText.value = msg.text;
    updateCharCount();
    els.recordStatus.textContent = msg.text ? t('实时识别中…') : t('正在聆听…');
  }
}

function onFinal(msg) {
  ui.transcribing = false;
  ui.recording = false;
  setTimerRunning(false);
  els.text.readOnly = false;
  if (msg.error) {
    toast(t('转写失败：{err}', { err: msg.error }));
    els.recordStatus.textContent = t('转写失败');
    els.asrText.value = '';
    els.text.value = '';
    setCorrectStatus('—');
    updateCharCount();
  } else {
    els.asrText.value = typeof msg.raw === 'string' ? msg.raw : (msg.text || '');
    els.text.value = msg.text || '';
    if (msg.corrected) setCorrectStatus(t('已应用 AI 纠错'), 'ok');
    else if (msg.correctError) setCorrectStatus(t('AI 纠错失败，显示未纠正文本'), 'warn');
    else if (msg.correctSkipped) {
      const skipText = {
        'too-large': 'AI 纠错改动过大，已保留原文',
        empty: 'AI 返回为空，已保留原文',
        refusal: 'AI 返回了说明而不是文本，已保留原文',
      }[msg.correctSkipped];
      setCorrectStatus(skipText ? t(skipText) : t('未采用 AI 纠错：{reason}', { reason: msg.correctSkipped }), 'warn');
    } else setCorrectStatus(t('未启用 AI 纠错（仅替换词典）'));
    updateCharCount();
    els.recordStatus.textContent = msg.text ? t('转写完成，可直接编辑') : t('未识别到语音');
    els.recordSub.textContent = t('停止录音后自动复制到剪贴板');
    if (msg.copied) toast(t('转写完成，已复制到剪贴板'));
  }
  applyRecordingUI();
}

window.__asrNative = (msg) => {
  if (!msg || typeof msg !== 'object') return;
  switch (msg.type) {
    case 'stats':
      onStats(msg);
      break;
    case 'state':
      onState(msg);
      break;
    case 'partial':
      onPartial(msg);
      break;
    case 'final':
      onFinal(msg);
      break;
    case 'history':
      ui.history = Array.isArray(msg.items) ? msg.items : [];
      renderHistory();
      break;
    case 'toast':
      toast(msg.text);
      break;
    case 'log':
      appendLog(msg.text);
      break;
    case 'busy':
      ui.busy = new Set(Array.isArray(msg.busy) ? msg.busy : []);
      applyServiceUI();
      renderModels();
      break;
    case 'progress':
      if (msg.done) delete ui.progress[msg.id];
      else ui.progress[msg.id] = msg;
      ui.modelsSig = '';
      ui.llmSig = '';
      renderModels();
      renderLlm();
      break;
    case 'ai:result':
      els.text.value = msg.text || '';
      setCorrectStatus(t('已替换为 AI 总结结果'));
      updateCharCount();
      break;
    case 'ai:done':
      ui.aiBusy = false;
      applyRecordingUI();
      break;
    default:
      break;
  }
};

/* ---------- 事件绑定 ---------- */

els.nav.addEventListener('click', (e) => {
  const btn = e.target.closest('.nav-item');
  if (!btn) return;
  if (btn.dataset.action === 'quit') {
    native('quit-app');
    return;
  }
  if (!btn.dataset.panel) return;
  showPanel(btn.dataset.panel);
});

els.btnRefresh.addEventListener('click', () => native('refresh'));

els.btnAddService.addEventListener('click', () => {
  native('add-service', {
    name: els.newNodeName.value,
    port: els.newServicePort.value,
  });
});

els.btnStart.addEventListener('click', () => {
  if (!ui.activeId) return;
  native('start-service', { id: ui.activeId });
});

els.btnStop.addEventListener('click', () => {
  if (!ui.activeId) return;
  native('stop-service', { id: ui.activeId });
});

els.btnInstall.addEventListener('click', () => {
  if (!ui.activeId || isEnvBusy(ui.activeId)) return;
  native('install-env', { id: ui.activeId });
});

function resetUninstallConfirm() {
  ui.uninstallConfirmUntil = 0;
  els.btnUninstall.textContent = t('卸载环境');
  if (ui.uninstallTimer) {
    clearTimeout(ui.uninstallTimer);
    ui.uninstallTimer = 0;
  }
}

els.btnUninstall.addEventListener('click', () => {
  if (!ui.activeId || isEnvBusy(ui.activeId)) return;
  const now = Date.now();
  if (now < ui.uninstallConfirmUntil) {
    resetUninstallConfirm();
    native('uninstall-env', { id: ui.activeId });
    return;
  }
  ui.uninstallConfirmUntil = now + 4000;
  els.btnUninstall.textContent = t('再次点击确认卸载');
  ui.uninstallTimer = setTimeout(() => {
    resetUninstallConfirm();
  }, 4000);
});

els.btnShortcutInstall.addEventListener('click', () => {
  native('install-shortcut', { binding: els.shortcutBinding.value.trim() });
});

els.btnShortcutRemove.addEventListener('click', () => {
  native('uninstall-shortcut');
});

els.injectRestore.addEventListener('change', () => {
  native('inject:set', { restoreClipboard: els.injectRestore.checked });
});

els.autostart.addEventListener('change', () => {
  native('autostart:set', { enabled: els.autostart.checked });
});

els.correctEnabled.addEventListener('change', () => {
  native('correct:set', { enabled: els.correctEnabled.checked });
});

els.historyList.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const item = (ui.history || [])[Number(btn.dataset.index)];
  if (!item) return;
  if (btn.dataset.action === 'copy') native('copy', { text: item.text });
  else if (btn.dataset.action === 'inject') native('inject-text', { text: item.text });
});

let historyClearArmed = 0;
els.btnReplacementsSave.addEventListener('click', () => {
  native('replacements:save', { text: els.replacements.value });
});

els.replacementsFuzzy.addEventListener('change', () => {
  native('replacements:fuzzy', { enabled: els.replacementsFuzzy.checked });
});

els.btnHistoryClear.addEventListener('click', () => {
  // 清空历史不可撤销：第一次点击变成确认态，4 秒内再点一次才真正清空
  if (!historyClearArmed) {
    els.btnHistoryClear.textContent = t('再点一次确认清空');
    els.btnHistoryClear.classList.add('danger');
    historyClearArmed = setTimeout(() => {
      historyClearArmed = 0;
      els.btnHistoryClear.textContent = t('清空历史');
      els.btnHistoryClear.classList.remove('danger');
    }, 4000);
    return;
  }
  clearTimeout(historyClearArmed);
  historyClearArmed = 0;
  els.btnHistoryClear.textContent = t('清空历史');
  els.btnHistoryClear.classList.remove('danger');
  native('history:clear');
});

els.btnVadApply.addEventListener('click', () => {
  native('vad:apply', {
    threshold: els.vadThreshold.value,
    min_silence_duration: els.vadMinSilence.value,
    min_speech_duration: els.vadMinSpeech.value,
    max_speech_duration: els.vadMaxSpeech.value,
    auto_gain: els.vadAutoGain.checked,
  });
});

els.btnOpenPlugins.addEventListener('click', () => openPluginModal('asr-model'));

els.btnOpenLlmPlugins.addEventListener('click', () => openPluginModal('llm-model'));

els.btnModalClose.addEventListener('click', () => closePluginModal());

els.btnModalRefresh.addEventListener('click', () => native('plugins:refresh'));

els.pluginModal.addEventListener('click', (e) => {
  if (e.target === els.pluginModal) closePluginModal();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && els.pluginModal && !els.pluginModal.hidden) closePluginModal();
});

for (const tab of els.modalTabs) {
  tab.addEventListener('click', () => {
    ui.pluginModalKind = tab.dataset.kind === 'llm-model' ? 'llm-model' : 'asr-model';
    ui.pluginModalSig = '';
    renderPluginModal(true);
  });
}

els.btnDepFix.addEventListener('click', () => native('deps:fix'));

els.btnDepCopy.addEventListener('click', () => {
  const cmd = els.depCmd.textContent.trim();
  if (cmd) native('copy', { text: cmd });
});

els.btnDepYdotoolFix.addEventListener('click', () => native('deps:fix-ydotool'));

els.btnDepYdotoolCopy.addEventListener('click', () => {
  const cmd = els.depYdotoolCmd.textContent.trim();
  if (cmd) native('copy', { text: cmd });
});

els.btnAiSave.addEventListener('click', () => {
  native('ai:save', {
    base_url: els.aiBaseUrl.value,
    api_key: els.aiApiKey.value,
    model: els.aiModel.value,
    prompt: els.aiPrompt.value,
  });
});

els.btnAiSummarize.addEventListener('click', () => {
  if (ui.aiBusy || ui.recording || ui.transcribing) return;
  const text = els.text.value.trim();
  if (!text) {
    toast(t('文本框为空，没有可总结的内容'));
    return;
  }
  ui.aiBusy = true;
  applyRecordingUI();
  native('ai:summarize', { text });
});

els.btnLlmStart.addEventListener('click', () => {
  if (ui.busy.size) return;
  native('llm:start');
});

els.btnLlmStop.addEventListener('click', () => {
  if (ui.busy.size) return;
  native('llm:stop');
});

els.btnLlmInstall.addEventListener('click', () => {
  if (ui.busy.size) return;
  native('llm:install-env');
});

function resetLlmUninstallConfirm() {
  ui.llmUninstallConfirmUntil = 0;
  els.btnLlmUninstall.textContent = t('卸载环境');
  if (ui.llmUninstallTimer) {
    clearTimeout(ui.llmUninstallTimer);
    ui.llmUninstallTimer = 0;
  }
}

els.btnLlmUninstall.addEventListener('click', () => {
  if (ui.busy.size) return;
  const now = Date.now();
  if (now < ui.llmUninstallConfirmUntil) {
    resetLlmUninstallConfirm();
    native('llm:uninstall-env');
    return;
  }
  ui.llmUninstallConfirmUntil = now + 4000;
  els.btnLlmUninstall.textContent = t('再次点击确认卸载');
  ui.llmUninstallTimer = setTimeout(resetLlmUninstallConfirm, 4000);
});

els.btnLlmUseAi.addEventListener('click', () => {
  native('llm:use-for-ai');
});

els.btnLlmSavePort.addEventListener('click', () => {
  const port = Number(els.llmPortInput.value);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    toast(t('端口无效，请输入 1024–65535 之间的数字'));
    return;
  }
  native('llm:set-port', { port });
});

els.llmPortInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') els.btnLlmSavePort.click();
});

els.btnRecord.addEventListener('click', () => {
  if (ui.transcribing) return;
  if (ui.recording) {
    native('stop-record');
  } else {
    if (!ui.serviceRunning) {
      toast(t('选中的 ASR 服务未启动，请先启动服务'));
      return;
    }
    native('start-record');
  }
});

els.btnCopy.addEventListener('click', () => {
  const text = els.text.value;
  if (!text) {
    toast(t('没有可复制的文本'));
    return;
  }
  native('copy', { text });
});

els.btnClear.addEventListener('click', () => {
  if (ui.recording || ui.transcribing) return;
  els.asrText.value = '';
  els.text.value = '';
  setCorrectStatus('—');
  updateCharCount();
  els.text.focus();
});

els.text.addEventListener('input', updateCharCount);

/* ---------- 多语言 ---------- */

// 切换语言后：静态文案由 i18n.js 重新翻译，这里负责重绘所有动态内容，
// 再让后端重发一份 stats（数据本身与语言无关，只是触发一次完整重绘）。
document.addEventListener('asr-lang-change', () => {
  ui.serviceSig = '';
  ui.modelsSig = '';
  ui.llmSig = '';
  ui.pluginsSig = '';
  ui.llmPluginsSig = '';
  ui.pluginModalSig = '';
  if (ui.lastStats) {
    // 用上一次 stats 立即重绘（不等后端回包），onStats 内部会重绘服务/模型/LLM 与按钮状态
    onStats(ui.lastStats);
  } else {
    renderServices();
    renderModels();
    renderLlm();
    renderPlugins(ui.plugins);
    applyRecordingUI();
    applyServiceUI();
  }
  updateCharCount();
  native('refresh');
});

document.addEventListener('DOMContentLoaded', () => {
  i18nInit();
  i18nBindToggle($('lang-toggle'));
  updateCharCount();
  applyRecordingUI();
  applyServiceUI();
  showPanel('services');
  native('ready');
});
