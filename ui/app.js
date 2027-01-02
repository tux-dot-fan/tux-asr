'use strict';

const $ = (id) => document.getElementById(id);

const els = {
  pill: $('service-pill'),
  pillText: $('service-pill-text'),
  nav: $('nav'),
  serviceSelect: $('service-select'),
  btnToggleAddService: $('btn-toggle-add-service'),
  addServiceRow: $('add-service-row'),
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
  depYdotoolTitle: $('dep-ydotool-title'),
  depYdotoolText: $('dep-ydotool-text'),
  depYdotoolCmd: $('dep-ydotool-cmd'),
  btnDepYdotoolFix: $('btn-dep-ydotool-fix'),
  btnDepYdotoolCopy: $('btn-dep-ydotool-copy'),
  depYdotoolNote: $('dep-ydotool-note'),
  btnOpenLibrary: $('btn-open-library'),
  libraryModal: $('library-modal'),
  wizardDot: $('wizard-dot'),
  wizardStepper: $('wizard-stepper'),
  wizardBody: $('wizard-body'),
  btnWizardRefresh: $('btn-wizard-refresh'),
  downloadsList: $('downloads-list'),
  downloadsEmpty: $('downloads-empty'),
  btnDownloadsLibrary: $('btn-downloads-library'),
  libraryList: $('library-list'),
  libraryStatus: $('library-status'),
  libraryHint: $('library-hint'),
  btnLibraryRefresh: $('btn-library-refresh'),
  btnLibraryClose: $('btn-library-close'),
  libraryTabs: Array.from(document.querySelectorAll('[data-library-tab]')),
  btnOpenAiModels: $('btn-open-ai-models'),
  aiModelsModal: $('ai-models-modal'),
  aiModelsList: $('ai-models-list'),
  aiModelsStatus: $('ai-models-status'),
  aiModelsHint: $('ai-models-hint'),
  btnAiModelsClose: $('btn-ai-models-close'),
  aiTabs: Array.from(document.querySelectorAll('[data-ai-tab]')),
  cloudForm: $('cloud-form'),
  cloudFormName: $('cloud-form-name'),
  cloudFormUrl: $('cloud-form-url'),
  cloudFormModel: $('cloud-form-model'),
  cloudFormKey: $('cloud-form-key'),
  btnCloudFormSave: $('btn-cloud-form-save'),
  btnCloudFormCancel: $('btn-cloud-form-cancel'),
  aiActiveModel: $('ai-active-model'),
  aiActiveHint: $('ai-active-hint'),
  aiLocalRuntime: $('ai-local-runtime'),
  installedEmpty: $('installed-empty'),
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
  injectMethod: $('inject-method'),
  injectMethodHint: $('inject-method-hint'),
  tuximCard: $('tuxim-card'),
  tuximStatus: $('tuxim-status'),
  tuximDesc: $('tuxim-desc'),
  btnOpenTuxim: $('btn-open-tuxim'),
  btnDiagTuxim: $('btn-diag-tuxim'),
  tuximDiagModal: $('tuxim-diag-modal'),
  tuximDiagStatus: $('tuxim-diag-status'),
  tuximDiagBody: $('tuxim-diag-body'),
  btnTuximDiagCopy: $('btn-tuxim-diag-copy'),
  btnTuximDiagClose: $('btn-tuxim-diag-close'),
  overlayLayerWarn: $('overlay-layer-warn'),
  overlayLayerCmd: $('overlay-layer-cmd'),
  btnOverlayLayerCopy: $('btn-overlay-layer-copy'),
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
  aiPrompt: $('ai-prompt'),
  btnAiSave: $('btn-ai-save'),
  aiStatus: $('ai-status'),
  llmState: $('llm-state'),
  llmPortInput: $('llm-port-input'),
  btnLlmSavePort: $('btn-llm-save-port'),
  llmHint: $('llm-hint'),
  btnLlmStart: $('btn-llm-start'),
  btnLlmStop: $('btn-llm-stop'),
  btnLlmInstall: $('btn-llm-install'),
  btnLlmUninstall: $('btn-llm-uninstall'),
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
  plugins: null,
  libraryTab: 'asr-model',
  librarySig: '',
  downloadsSig: '',
  wizardStep: 0,
  wizardTouched: false,
  wizardInit: false,
  wizardSig: '',
  tuximDiagReport: null,
  tuximDiagText: '',
  overlayLayerCmd: '',
  aiTab: 'cloud',
  aiModelsSig: '',
  aiPageSig: '',
  cloudFormEditing: null,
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
  if (!els.serviceSelect) return;
  const sig = JSON.stringify([i18nLang(), ui.services.map((s) => [s.id, s.name, s.active, s.running, s.installed, s.port])]) + '|' + ui.busy.size;
  if (sig === ui.serviceSig) return;
  ui.serviceSig = sig;
  els.serviceSelect.textContent = '';
  if (!ui.services.length) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = t('还没有配置 ASR 服务');
    els.serviceSelect.appendChild(opt);
    els.serviceSelect.disabled = true;
    return;
  }
  els.serviceSelect.disabled = ui.busy.size > 0;
  for (const svc of ui.services) {
    const opt = document.createElement('option');
    opt.value = svc.id;
    const status = svc.running ? t('运行中') : svc.installed ? t('已停止') : t('未安装');
    opt.textContent = `${localizeServiceName(svc.name)} · ${t('端口 {port}', { port: svc.port })} · ${status}`;
    opt.selected = Boolean(svc.active);
    els.serviceSelect.appendChild(opt);
  }
}

/* ---------- 已安装模型 ---------- */

function renderModels() {
  if (!els.modelList) return;
  const busySig = JSON.stringify([...ui.busy].sort());
  const installed = (ui.models || []).filter((m) => m.installed);
  const sig = JSON.stringify([i18nLang(), installed.map((m) => [m.id, m.name, m.type, m.quantization, m.totalBytes, m.selected, m.source, m.version])]) + '|' + busySig;
  if (sig === ui.modelsSig) return;
  ui.modelsSig = sig;
  els.modelList.textContent = '';
  if (els.installedEmpty) els.installedEmpty.hidden = installed.length > 0;
  for (const m of installed) {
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
    radio.disabled = ui.busy.size > 0;
    radio.title = m.selected ? t('当前服务使用的模型') : t('切换到此模型（服务会自动重启）');
    radio.addEventListener('change', () => {
      if (!m.selected) native('model:select', { id: m.id });
    });
    head.appendChild(radio);

    const main = document.createElement('div');
    main.className = 'model-main';
    const title = document.createElement('div');
    title.className = 'model-title';
    const label = (i18nLang() === 'en' && m.nameEn) ? m.nameEn : m.name;
    title.appendChild(document.createTextNode(label));
    if (m.source === 'installed') {
      const bp = document.createElement('span');
      bp.className = 'badge plugin';
      bp.textContent = t('插件');
      title.appendChild(bp);
    }
    if (m.selected) {
      const bs = document.createElement('span');
      bs.className = 'badge selected';
      bs.textContent = t('使用中');
      title.appendChild(bs);
    }
    main.appendChild(title);
    const meta = document.createElement('div');
    meta.className = 'model-meta';
    meta.textContent = `${m.type} · ${m.quantization || 'int8'} · ${fmtBytes(m.totalBytes)}`;
    main.appendChild(meta);
    head.appendChild(main);

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn ghost';
    del.textContent = m.source === 'installed' ? t('卸载插件') : t('删除');
    del.disabled = ui.busy.size > 0 || Boolean(m.selected);
    del.title = m.selected ? t('正在使用的模型，先切换再删除') : '';
    del.addEventListener('click', (e) => {
      e.stopPropagation();
      if (m.source === 'installed') native('plugin:uninstall', { id: m.id });
      else native('model:delete', { id: m.id });
    });
    head.appendChild(del);

    item.appendChild(head);
    els.modelList.appendChild(item);
  }
}

/* ---------- 安装向导 ---------- */

const WIZARD_STEPS = [
  { n: 1, label: '基础依赖' },
  { n: 2, label: '语音识别' },
  { n: 3, label: 'AI 校正（可选）' },
  { n: 4, label: '快捷键与注入' },
  { n: 5, label: '完成' },
];

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function wizRow(opts) {
  const row = el('div', 'wizard-row');
  const main = el('div', 'wizard-row-main');
  const title = el('div', 'wizard-row-title');
  title.appendChild(document.createTextNode(opts.title || ''));
  for (const b of opts.badges || []) {
    title.appendChild(el('span', 'badge ' + (b.cls || ''), b.text));
  }
  main.appendChild(title);
  if (opts.meta) main.appendChild(el('div', 'wizard-row-meta', opts.meta));
  row.appendChild(main);
  if (opts.actions && opts.actions.length) {
    const acts = el('div', 'wizard-row-actions');
    for (const a of opts.actions) {
      const btn = el('button', 'btn ' + (a.cls || 'ghost'), a.text);
      btn.type = 'button';
      if (a.disabled) btn.disabled = true;
      btn.addEventListener('click', a.onClick);
      acts.appendChild(btn);
    }
    row.appendChild(acts);
  }
  return row;
}

function wizardStatus() {
  const st = ui.lastStats || {};
  const deps = st.deps || {};
  const docker = deps.docker || { ok: false, reason: 'missing', canAuto: false, cmd: '' };
  const audio = deps.audio || { ok: false };
  const activeSvc = (ui.services || []).find((s) => s.active) || null;
  const svc = st.service || null;
  const serviceRunning = Boolean(svc && activeSvc && svc.id === activeSvc.id && svc.running && svc.healthy);
  const model = (ui.models || []).find((m) => m.selected) || null;
  const ai = ui.ai || {};
  const activeAi = ai.active || null;
  const correctOn = Boolean(st.correct && st.correct.enabled);
  const llm = ui.llm || null;
  const cloudReady = Boolean(activeAi && activeAi.kind === 'cloud' && activeAi.has_key);
  const localReady = Boolean(activeAi && activeAi.kind === 'local' && llm && llm.running && llm.healthy);
  const aiReady = Boolean(activeAi && (activeAi.kind === 'cloud' ? activeAi.has_key : localReady));
  const shortcutInstalled = Boolean(st.shortcut && st.shortcut.installed);
  const inject = st.inject || { method: 'auto', tuximPresent: false };
  const dlCount = Object.keys(ui.progress || {}).filter((k) => ui.progress[k] && !ui.progress[k].done).length;
  const ydotool = deps.ydotool || { ok: false, canAuto: false, cmd: '' };
  const completed = Boolean(st.wizard && st.wizard.completed);
  return {
    st, deps, docker, audio, activeSvc, svc, serviceRunning, model, ai, activeAi, correctOn, llm,
    cloudReady, localReady, aiReady, shortcutInstalled, inject, dlCount, ydotool, completed,
    tuximPresent: Boolean(inject.tuximPresent), ydotoolOk: Boolean(ydotool.ok),
  };
}

function wizardSuggestedStep(w) {
  if (!w.docker.ok || !w.audio.ok) return 1;
  if (!w.serviceRunning) return 2;
  if (!(w.aiReady && w.correctOn)) return 3;
  if (!w.shortcutInstalled) return 4;
  return 5;
}

function goWizardStep(n) {
  ui.wizardStep = n;
  ui.wizardTouched = true;
  ui.wizardSig = '';
  renderWizard(true);
}

function wizardStepper(doneMap, current) {
  const box = el('div', 'wizard-stepper');
  for (const s of WIZARD_STEPS) {
    const b = el('button', 'wizard-step' + (s.n === current ? ' current' : '') + (doneMap[s.n] ? ' done' : ''));
    b.type = 'button';
    b.appendChild(el('span', 'wizard-num', doneMap[s.n] && s.n < 5 ? '✓' : String(s.n)));
    b.appendChild(el('span', '', t(s.label)));
    b.addEventListener('click', () => goWizardStep(s.n));
    box.appendChild(b);
  }
  return box;
}

function wizardNav(step, opts = {}) {
  const foot = el('div', 'wizard-foot');
  const left = el('div', 'btn-row');
  const right = el('div', 'btn-row');
  if (step > 1) {
    const back = el('button', 'btn ghost', '← ' + t('上一步'));
    back.type = 'button';
    back.addEventListener('click', () => goWizardStep(step - 1));
    left.appendChild(back);
  } else if (opts.leftNote) {
    left.appendChild(el('span', 'hint', opts.leftNote));
  }
  if (opts.skipLabel) {
    const skip = el('button', 'btn ghost', opts.skipLabel);
    skip.type = 'button';
    skip.addEventListener('click', () => goWizardStep(step + 1));
    right.appendChild(skip);
  }
  if (opts.nextLabel) {
    const next = el('button', 'btn primary', opts.nextLabel);
    next.type = 'button';
    next.addEventListener('click', opts.onNext || (() => goWizardStep(step + 1)));
    right.appendChild(next);
  }
  for (const extra of opts.extras || []) {
    const b = el('button', 'btn ' + (extra.cls || 'ghost'), extra.text);
    b.type = 'button';
    if (extra.disabled) b.disabled = true;
    b.addEventListener('click', extra.onClick);
    right.appendChild(b);
  }
  foot.appendChild(left);
  foot.appendChild(right);
  return foot;
}

function wizardStepDeps(w) {
  const card = el('div', 'card');
  const head = el('div', 'card-head');
  head.appendChild(el('h3', '', t('环境检查')));
  head.appendChild(el('span', 'hint', t('缺失的项可以在这里直接修复；完整详情在「ASR 引擎」页顶部')));
  card.appendChild(head);
  const body = el('div', 'wizard-body');

  const info = DEP_INFO[w.docker.reason] || DEP_INFO.missing;
  const dActions = [];
  if (!w.docker.ok) {
    if (w.docker.canAuto) {
      dActions.push({
        text: t(info.btn), cls: 'primary', disabled: Boolean(w.deps.busy),
        onClick: () => native('deps:fix'),
      });
    }
    if (w.docker.cmd) dActions.push({ text: t('复制命令'), onClick: () => native('copy', { text: w.docker.cmd }) });
  }
  body.appendChild(wizRow({
    title: t('Docker'),
    badges: [{ text: w.docker.ok ? t('可用') : t(info.pill), cls: w.docker.ok ? 'running' : 'missing' }],
    meta: w.docker.ok
      ? t('Docker 运行正常，可以构建并启动 ASR 容器，也可以运行本地 LLM。')
      : `${t(info.title)}：${t(info.text)}`,
    actions: dActions,
  }));

  body.appendChild(wizRow({
    title: t('音频录制（pw-record）'),
    badges: [{ text: w.audio.ok ? t('可用') : t('未检测到'), cls: w.audio.ok ? 'running' : 'missing' }],
    meta: w.audio.ok
      ? t('可以采集麦克风声音。')
      : t('需要安装 PipeWire 的 pw-record（pipewire-bin / pipewire-utils），装好后点右上角「重新检测」。'),
  }));

  body.appendChild(wizRow({
    title: t('tux-im（可选）'),
    badges: [{ text: w.tuximPresent ? t('已连接') : t('未检测到'), cls: w.tuximPresent ? 'running' : 'missing' }],
    meta: w.tuximPresent
      ? t('已检测到 tux-im 的 IBus 服务：激活 tux-im 且有焦点输入框时，识别结果会直接通过 IBus 提交。')
      : t('推荐安装：tux-im 是 IBus 输入法引擎，识别结果会直接提交到输入框，不覆盖剪贴板、不依赖 ydotool。'),
    actions: [
      ...(w.tuximPresent ? [] : [{ text: t('诊断'), onClick: () => openTuximDiag() }]),
      { text: t('获取 tux-im（GitHub）'), onClick: () => native('open-url', { url: 'https://github.com/tux-dot-fan/tux-im' }) },
    ],
  }));

  const ydActions = [];
  const ydDaemon = Boolean(w.ydotool && w.ydotool.reason === 'daemon');
  if (!w.ydotoolOk) {
    if (w.ydotool.canAuto) {
      ydActions.push({
        text: ydDaemon ? t('修复 ydotool') : t('安装 ydotool'),
        disabled: Boolean(w.deps.busy),
        onClick: () => native('deps:fix-ydotool'),
      });
    }
    if (w.ydotool.cmd) ydActions.push({ text: t('复制命令'), onClick: () => native('copy', { text: w.ydotool.cmd }) });
  }
  body.appendChild(wizRow({
    title: t('ydotool（可选）'),
    badges: [{ text: w.ydotoolOk ? t('已安装') : (ydDaemon ? t('守护进程未运行') : t('未安装')), cls: w.ydotoolOk ? 'running' : 'missing' }],
    meta: w.ydotoolOk
      ? t('没有 tux-im 时，用它发送 Ctrl+V 把文本注入输入框。')
      : ydDaemon
        ? t('ydotool 已安装但 ydotoold 没有运行（缺少 /dev/uinput 权限）：点「修复 ydotool」会把当前用户加入 input 组并启动服务。')
        : t('没有 tux-im 时的回退注入方式；如果已启用 tux-im，可以不装。'),
    actions: ydActions,
  }));
  card.appendChild(body);
  card.appendChild(wizardNav(1, { leftNote: t('任何一项都可以稍后再补；点上方步骤可随时返回'), nextLabel: t('下一步 →') }));
  return card;
}

function wizardStepAsr(w) {
  const card = el('div', 'card');
  const head = el('div', 'card-head');
  head.appendChild(el('h3', '', t('语音识别')));
  head.appendChild(el('span', 'hint', t('选模型、下载和启动都在现有页面完成，这里只检查状态并跳转')));
  card.appendChild(head);
  const body = el('div', 'wizard-body');

  if (!w.docker.ok) {
    const info = DEP_INFO[w.docker.reason] || DEP_INFO.missing;
    body.appendChild(wizRow({
      title: t('Docker'),
      badges: [{ text: t('未就绪'), cls: 'missing' }],
      meta: t('语音识别需要 Docker 容器。请先完成第 1 步的基础依赖。'),
      actions: [{ text: t('去第 1 步'), cls: 'primary', onClick: () => goWizardStep(1) }],
    }));
  }

  const modelName = w.model ? ((i18nLang() === 'en' && w.model.nameEn) ? w.model.nameEn : w.model.name) : '';
  body.appendChild(wizRow({
    title: w.model ? `${t('识别模型')}：${modelName}` : t('识别模型'),
    badges: [{
      text: w.model && w.model.installed ? t('已安装') : t('未下载'),
      cls: w.model && w.model.installed ? 'running' : 'missing',
    }],
    meta: w.model && w.model.installed
      ? `${w.model.type} · ${w.model.quantization || 'int8'} · ${fmtBytes(w.model.totalBytes)}`
      : t('推荐 SenseVoiceSmall（默认，自带标点与 ITN）；想更快可换 Paraformer-zh；人名/术语多可换 Zipformer-zh（支持热词）。点「打开模型库」选择并下载。'),
    actions: [{ text: t('打开模型库'), cls: 'primary', onClick: () => openLibrary('asr-model') }],
  }));

  const svcInstalled = Boolean(w.activeSvc && w.activeSvc.installed);
  body.appendChild(wizRow({
    title: t('ASR 服务'),
    badges: [{
      text: w.serviceRunning ? t('运行中') : svcInstalled ? t('已停止') : t('未安装'),
      cls: w.serviceRunning ? 'running' : svcInstalled ? 'stopped' : 'missing',
    }],
    meta: w.serviceRunning && w.svc
      ? t('服务地址 {url} · 模型 {model}', { url: w.svc.url, model: w.svc.modelName || w.svc.model || '—' })
      : t('在「ASR 引擎」页点「安装环境」（自动下载模型、构建镜像并启动），或点「启动」。'),
    actions: [{ text: t('去 ASR 引擎'), cls: w.serviceRunning ? 'ghost' : 'primary', onClick: () => showPanel('services') }],
  }));

  if (w.dlCount) {
    body.appendChild(wizRow({
      title: t('下载任务'),
      badges: [{ text: t('{n} 个进行中', { n: w.dlCount }), cls: 'selected' }],
      meta: t('可以在下载管理页暂停 / 继续 / 取消。'),
      actions: [{ text: t('查看下载管理'), onClick: () => showPanel('downloads') }],
    }));
  }

  card.appendChild(body);
  card.appendChild(wizardNav(2, { skipLabel: t('稍后再说'), nextLabel: t('下一步 →') }));
  return card;
}

function wizardStepAi(w) {
  const card = el('div', 'card');
  const head = el('div', 'card-head');
  head.appendChild(el('h3', '', t('AI 校正（可选）')));
  head.appendChild(el('span', 'hint', t('云端和本地模型都在「AI 校正」页管理，这里只检查状态并跳转')));
  card.appendChild(head);
  const body = el('div', 'wizard-body');

  const activeAi = w.activeAi;
  const kindText = activeAi ? (activeAi.kind === 'local' ? t('本地') : t('云端')) : '';
  let aiMeta = '';
  if (!activeAi) {
    aiMeta = t('还没有选择校对模型。点「去 AI 校正设置」或「管理云端 / 本地模型」配置。');
  } else if (activeAi.kind === 'cloud') {
    aiMeta = `${activeAi.model} · ${activeAi.base_url}${activeAi.has_key ? ' · ' + t('API Key 已保存') : ' · ' + t('未设置 API Key')}`;
  } else {
    const localState = w.llm ? (w.llm.running && w.llm.healthy ? t('容器运行中') : t('容器未启动')) : '';
    aiMeta = `${activeAi.model} · ${(w.llm && w.llm.url) || activeAi.base_url || ''} · ${localState}`;
  }
  body.appendChild(wizRow({
    title: activeAi ? `${t('当前校对模型')}：${activeAi.name || activeAi.model}` : t('当前校对模型'),
    badges: activeAi ? [
      { text: kindText, cls: activeAi.kind === 'cloud' ? 'plugin' : '' },
      { text: w.correctOn ? t('自动纠错已开启') : t('自动纠错未开启'), cls: w.correctOn ? 'running' : 'stopped' },
    ] : [{ text: t('未配置'), cls: 'missing' }],
    meta: aiMeta,
    actions: [
      { text: t('去 AI 校正设置'), cls: 'primary', onClick: () => showPanel('ai') },
    ],
  }));

  body.appendChild(wizRow({
    title: t('模型来源'),
    meta: t('启用后，每次最终转写都会发给当前校对模型做最小修正，「AI 总结」也用它。云端不需要下载镜像；本地需要 Docker + 下载 GGUF 并在「本地模型」标签页启动运行环境。'),
    actions: [
      { text: t('管理云端模型'), onClick: () => { showPanel('ai'); openAiModels('cloud'); } },
      { text: t('管理本地模型'), onClick: () => { showPanel('ai'); openAiModels('local'); } },
    ],
  }));

  if (w.dlCount) {
    body.appendChild(wizRow({
      title: t('下载任务'),
      badges: [{ text: t('{n} 个进行中', { n: w.dlCount }), cls: 'selected' }],
      meta: t('可以在下载管理页暂停 / 继续 / 取消。'),
      actions: [{ text: t('查看下载管理'), onClick: () => showPanel('downloads') }],
    }));
  }

  card.appendChild(body);
  card.appendChild(wizardNav(3, { skipLabel: t('暂不启用'), nextLabel: t('下一步 →') }));
  return card;
}

function wizardStepShortcut(w) {
  const card = el('div', 'card');
  const head = el('div', 'card-head');
  head.appendChild(el('h3', '', t('快捷键与文本注入')));
  head.appendChild(el('span', 'hint', t('快捷键绑定和注入选项都在「快捷键 / Overlay」页设置')));
  card.appendChild(head);
  const body = el('div', 'wizard-body');

  const binding = (w.st.shortcut && w.st.shortcut.binding) || w.st.shortcutBinding || '<Super><Alt>a';
  body.appendChild(wizRow({
    title: t('全局快捷键'),
    badges: [{ text: w.shortcutInstalled ? t('已注册') : t('未注册'), cls: w.shortcutInstalled ? 'running' : 'missing' }],
    meta: w.shortcutInstalled
      ? t('已注册：{binding}；按它弹出录音浮窗，再按一次关闭并注入文本。', { binding })
      : t('当前绑定 {binding} 还没有注册；在「快捷键 / Overlay」页点「注册快捷键」即可。', { binding }),
    actions: [{ text: t('打开快捷键设置'), cls: w.shortcutInstalled ? 'ghost' : 'primary', onClick: () => showPanel('shortcut') }],
  }));

  const method = w.inject.method || 'auto';
  const methodText = method === 'ibus' ? t('仅 tux-im (IBus)') : method === 'clipboard' ? t('剪贴板 + ydotool') : t('自动（优先 tux-im）');
  body.appendChild(wizRow({
    title: t('文本注入方式'),
    badges: [
      { text: methodText, cls: 'selected' },
      { text: w.tuximPresent ? t('tux-im 已连接') : t('tux-im 未检测到'), cls: w.tuximPresent ? 'running' : 'stopped' },
    ],
    meta: w.tuximPresent ? t('tux-im 激活且有焦点输入框时会直接通过 IBus 提交，不覆盖剪贴板。') : t('未检测到 tux-im 时自动回退到剪贴板 + ydotool。'),
    actions: [{ text: t('打开快捷键设置'), onClick: () => showPanel('shortcut') }],
  }));

  body.appendChild(wizRow({
    title: t('开机自启动'),
    badges: [{ text: (w.st.autostart && w.st.autostart.enabled) ? t('已开启') : t('未开启'), cls: (w.st.autostart && w.st.autostart.enabled) ? 'running' : 'stopped' }],
    meta: t('开机后台常驻，快捷键随时可用。'),
    actions: [{ text: t('打开快捷键设置'), onClick: () => showPanel('shortcut') }],
  }));

  card.appendChild(body);
  card.appendChild(wizardNav(4, { skipLabel: t('稍后再说'), nextLabel: t('下一步 →') }));
  return card;
}

function wizardStepDone(w) {
  const card = el('div', 'card');
  const head = el('div', 'card-head');
  head.appendChild(el('h3', '', t('配置汇总')));
  head.appendChild(el('span', 'hint', t('随时可以从侧栏回到安装向导调整；每一步都能重来')));
  card.appendChild(head);
  const body = el('div', 'wizard-body');

  const depsOk = w.docker.ok && w.audio.ok;
  body.appendChild(wizRow({
    title: t('基础依赖'),
    badges: [{ text: depsOk ? t('就绪') : t('未完成'), cls: depsOk ? 'running' : 'missing' }],
    meta: [
      w.docker.ok ? t('Docker 可用') : t('Docker 未就绪'),
      w.audio.ok ? t('pw-record 可用') : t('pw-record 未检测到'),
      w.ydotoolOk ? t('ydotool 已安装') : t('ydotool 未安装'),
      w.tuximPresent ? t('tux-im 已连接') : t('tux-im 未检测到'),
    ].join(' · '),
  }));

  const modelName = w.model ? ((i18nLang() === 'en' && w.model.nameEn) ? w.model.nameEn : w.model.name) : '';
  body.appendChild(wizRow({
    title: t('语音识别'),
    badges: [{ text: w.serviceRunning ? t('运行中') : t('未完成'), cls: w.serviceRunning ? 'running' : 'missing' }],
    meta: w.serviceRunning && w.svc
      ? `${modelName || (w.svc.modelName || '')} · ${w.svc.url}`
      : t('还没有运行中的 ASR 服务；可以回到第 2 步。'),
  }));

  body.appendChild(wizRow({
    title: t('AI 校正'),
    badges: [
      { text: w.aiReady ? t('已配置') : t('未配置'), cls: w.aiReady ? 'running' : 'missing' },
      { text: w.correctOn ? t('自动纠错已开启') : t('自动纠错未开启'), cls: w.correctOn ? 'selected' : 'stopped' },
    ],
    meta: w.activeAi ? `${w.activeAi.name || w.activeAi.model}（${w.activeAi.kind === 'local' ? t('本地') : t('云端')}）` : t('未选择校对模型'),
  }));

  body.appendChild(wizRow({
    title: t('快捷键与注入'),
    badges: [{ text: w.shortcutInstalled ? t('已注册') : t('未注册'), cls: w.shortcutInstalled ? 'running' : 'missing' }],
    meta: `${t('注入方式')}：${w.inject.method === 'ibus' ? t('仅 tux-im (IBus)') : w.inject.method === 'clipboard' ? t('剪贴板 + ydotool') : t('自动（优先 tux-im）')}`,
  }));

  const actions = el('div', 'btn-row');
  const tryBtn = el('button', 'btn primary', t('试一下录音'));
  tryBtn.type = 'button';
  tryBtn.addEventListener('click', () => showPanel('input'));
  actions.appendChild(tryBtn);
  const homeBtn = el('button', 'btn ghost', t('进入主界面'));
  homeBtn.type = 'button';
  homeBtn.addEventListener('click', () => showPanel('services'));
  actions.appendChild(homeBtn);
  body.appendChild(actions);

  card.appendChild(body);
  const foot = el('div', 'wizard-foot');
  const left = el('div', 'btn-row');
  const back = el('button', 'btn ghost', '← ' + t('上一步'));
  back.type = 'button';
  back.addEventListener('click', () => goWizardStep(4));
  left.appendChild(back);
  foot.appendChild(left);
  const right = el('div', 'btn-row');
  if (w.completed) {
    right.appendChild(el('span', 'badge running', t('向导已完成')));
  } else {
    const fin = el('button', 'btn primary', t('完成向导'));
    fin.type = 'button';
    fin.addEventListener('click', () => native('wizard:finish'));
    right.appendChild(fin);
  }
  foot.appendChild(right);
  card.appendChild(foot);
  return card;
}

function renderWizard(force) {
  if (!els.wizardStepper || !els.wizardBody) return;
  const w = wizardStatus();
  if (els.wizardDot) els.wizardDot.hidden = w.completed;
  if (!ui.wizardStep) ui.wizardStep = wizardSuggestedStep(w);
  const step = Math.min(5, Math.max(1, ui.wizardStep));
  const doneMap = {
    1: w.docker.ok && w.audio.ok,
    2: w.serviceRunning,
    3: w.aiReady && w.correctOn,
    4: w.shortcutInstalled,
    5: w.completed,
  };
  const sig = JSON.stringify([
    i18nLang(), step, w.completed, ui.busy.size,
    w.docker.ok, w.docker.reason, w.docker.canAuto, Boolean(w.deps.busy),
    w.audio.ok, w.tuximPresent, w.ydotoolOk, w.ydotool.canAuto,
    w.model ? [w.model.id, w.model.installed, w.model.name] : null,
    w.serviceRunning, w.activeSvc ? [w.activeSvc.id, w.activeSvc.installed] : null,
    w.svc ? [w.svc.url, w.svc.modelName] : null,
    w.activeAi || null, w.correctOn,
    w.llm ? [w.llm.running, w.llm.healthy, w.llm.url] : null,
    w.shortcutInstalled, w.inject.method, w.st.shortcut ? w.st.shortcut.binding : null,
    w.st.autostart ? w.st.autostart.enabled : null, w.dlCount,
  ]);
  if (!force && sig === ui.wizardSig) return;
  ui.wizardSig = sig;
  const newStepper = wizardStepper(doneMap, step);
  newStepper.id = 'wizard-stepper';
  els.wizardStepper.replaceWith(newStepper);
  els.wizardStepper = newStepper;
  els.wizardBody.textContent = '';
  let card;
  if (step === 1) card = wizardStepDeps(w);
  else if (step === 2) card = wizardStepAsr(w);
  else if (step === 3) card = wizardStepAi(w);
  else if (step === 4) card = wizardStepShortcut(w);
  else card = wizardStepDone(w);
  els.wizardBody.appendChild(card);
}

/* ---------- tux-im 诊断 ---------- */

function tuximDiagCheckText(c) {
  const p = c.params || {};
  const yes = (v) => (v ? 'true' : 'false');
  switch (c.id) {
    case 'session_bus':
      return {
        title: t('Session bus 连接'),
        detail: c.status === 'ok'
          ? t('已连接（{addr}）', { addr: p.addr || 'session bus' })
          : t('连接失败：{error}', { error: p.error || '—' }),
      };
    case 'name_owner':
      return {
        title: t('D-Bus 服务名 {name}', { name: p.name || 'fan.tux.im' }),
        detail: c.status === 'ok'
          ? t('已注册，拥有者 {owner}', { owner: p.owner || '—' })
          : p.error
            ? t('检查失败：{error}', { error: p.error })
            : t('session bus 上没有进程拥有这个名字'),
      };
    case 'ibus_daemon':
      return {
        title: t('IBus 守护进程'),
        detail: c.status === 'ok'
          ? t('org.freedesktop.IBus 在线，输入法服务在运行')
          : p.error
            ? t('检查失败：{error}', { error: p.error })
            : t('org.freedesktop.IBus 不存在：IBus 没有运行'),
      };
    case 'ibus_engine':
      return {
        title: t('当前 IBus 输入法'),
        detail: c.status === 'ok'
          ? t('当前引擎：{engine}', { engine: p.engine || '—' })
          : p.engine
            ? t('当前引擎：{engine}（不是 tux-im）', { engine: p.engine })
            : p.noCmd
              ? t('没有找到 ibus 命令，无法读取当前输入法')
              : t('读取失败：{error}', { error: p.error || '—' }),
      };
    case 'component':
      return {
        title: t('IBus 组件文件'),
        detail: c.status === 'ok'
          ? t('在组件目录找到：{files}', { files: p.files || '' })
          : t('没有在 IBus 组件目录（/usr/share/ibus/component 等）找到 tux-im 组件'),
      };
    case 'engine_process':
      return {
        title: t('tux-im 引擎进程'),
        detail: c.status === 'ok'
          ? t('找到进程：{procs}', { procs: p.procs || '' })
          : t('没有找到 ibus-engine-tux-im 运行中的进程（tux-im 引擎未启动）'),
      };
    case 'interface':
      return {
        title: t('D-Bus 接口 {iface}', { iface: p.iface || 'fan.tux.im.v1' }),
        detail: p.skipped
          ? t('跳过：服务名未注册，没有可调用的对象')
          : c.status === 'ok'
            ? t('对象 /fan/tux/im 上存在该接口')
            : p.missing
              ? t('对象在线，但没有找到该接口（tux-im 版本可能较旧）')
              : t('检查失败：{error}', { error: p.error || '—' }),
      };
    case 'get_status':
      return {
        title: t('GetStatus 调用'),
        detail: p.skipped
          ? t('跳过：服务名未注册')
          : c.status === 'ok'
            ? t('返回：api_version={api}, enabled={enabled}, has_focus={focus}, engine={engine}', {
                api: p.api, enabled: yes(p.enabled), focus: yes(p.focus), engine: p.engine || '—',
              })
            : t('调用失败：{error}', { error: p.error || '—' }),
      };
    default:
      return { title: c.id, detail: JSON.stringify(p) };
  }
}

function tuximDiagConclusion(report) {
  const p = (report && report.params) || {};
  switch (report && report.code) {
    case 'ready':
      return t('tux-im 已响应协议 v1（enabled={enabled}，has_focus={focus}，engine={engine}）。如果界面仍显示未连接，稍后会自动刷新。', {
        enabled: p.enabled ? 'true' : 'false', focus: p.focus ? 'true' : 'false', engine: p.engine || '—',
      });
    case 'protocol_error':
      return t('服务名在线，但协议调用失败：tux-im 可能尚未实现协议 v1、版本不兼容，或引擎状态异常。（{error}）', { error: p.error || '—' });
    case 'ibus_down':
      return t('IBus 守护进程没有运行，tux-im 无法作为输入法启动，D-Bus 服务也就不存在。');
    case 'not_active_engine':
      return t('当前 IBus 输入法是 {engine}，不是 tux-im。tux-im 的引擎进程通常只有成为当前输入法时才会启动，所以它的 D-Bus 服务目前不存在；切换到 tux-im 输入法后再诊断。', { engine: p.engine || '—' });
    case 'component_missing':
      return t('系统里没有找到 tux-im 的 IBus 组件文件：可能还没安装 tux-im，或它安装在非标准位置。');
    case 'engine_without_service':
      return t('找到了 tux-im 引擎进程（{procs}），但 D-Bus 服务名没有注册：这个版本可能还没有实现协议 v1 的 D-Bus 服务，或引擎尚未初始化完成。', { procs: p.procs || '—' });
    case 'service_missing':
      return t('tux-im 的 IBus 组件文件存在，但没有找到正在运行的 tux-im 引擎进程，D-Bus 服务名也没有注册：请确认 tux-im 输入法已经启用（把当前输入法切换到 tux-im 会启动它的引擎）。');
    case 'bus_error':
      return t('无法连接 session bus：{error}', { error: p.error || '—' });
    case 'internal_error':
      return t('诊断过程出错：{error}', { error: p.error || '—' });
    default:
      return t('诊断完成，但无法判断原因。');
  }
}

function openTuximDiag() {
  if (!els.tuximDiagModal) return;
  ui.tuximDiagReport = null;
  ui.tuximDiagText = '';
  els.tuximDiagModal.hidden = false;
  els.tuximDiagStatus.textContent = t('正在诊断…');
  els.tuximDiagBody.textContent = '';
  native('tuxim:diagnose');
}

function renderTuximDiag(report) {
  if (!els.tuximDiagBody) return;
  ui.tuximDiagReport = report;
  const checks = Array.isArray(report.checks) ? report.checks : [];
  const conclusion = tuximDiagConclusion(report);
  els.tuximDiagStatus.textContent = conclusion;
  els.tuximDiagBody.textContent = '';
  let text = `${t('tux-im 诊断')}\n${t('结论')}: ${conclusion}\n`;
  for (const c of checks) {
    const { title, detail } = tuximDiagCheckText(c);
    const statusText = c.status === 'ok' ? t('通过') : c.status === 'fail' ? t('失败') : t('注意');
    const cls = c.status === 'ok' ? 'running' : c.status === 'fail' ? 'missing' : 'stopped';
    const row = el('div', 'wizard-row');
    const main = el('div', 'wizard-row-main');
    const titleEl = el('div', 'wizard-row-title');
    titleEl.appendChild(document.createTextNode(title));
    titleEl.appendChild(el('span', 'badge ' + cls, statusText));
    main.appendChild(titleEl);
    main.appendChild(el('div', 'wizard-row-meta', detail));
    row.appendChild(main);
    els.tuximDiagBody.appendChild(row);
    text += `[${statusText}] ${title}: ${detail}\n`;
  }
  ui.tuximDiagText = text;
}

/* ---------- 下载管理 ---------- */

function downloadKind(id) {
  const p = ui.progress[id];
  if (p && (p.kind === 'llm-model' || p.kind === 'asr-model')) return p.kind;
  if (ui.llm && Array.isArray(ui.llm.models) && ui.llm.models.some((m) => m.id === id)) return 'llm-model';
  return 'asr-model';
}

function downloadName(id) {
  const m = (ui.models || []).find((x) => x.id === id)
    || ((ui.llm && Array.isArray(ui.llm.models)) ? ui.llm.models.find((x) => x.id === id) : null);
  if (!m) return id;
  return (i18nLang() === 'en' && m.nameEn) ? m.nameEn : m.name;
}

function renderDownloads(force) {
  if (!els.downloadsList) return;
  const ids = Object.keys(ui.progress).filter((id) => ui.progress[id] && !ui.progress[id].done).sort();
  const sig = JSON.stringify([i18nLang(), ids.map((id) => {
    const p = ui.progress[id];
    const pct = p.total > 0 ? Math.min(100, Math.round((p.downloaded / p.total) * 100)) : 0;
    return [id, p.file, pct, Boolean(p.paused), Math.round(p.speed || 0), p.total || 0, p.downloaded || 0, downloadKind(id), downloadName(id)];
  })]);
  if (!force && sig === ui.downloadsSig) return;
  ui.downloadsSig = sig;

  els.downloadsList.textContent = '';
  if (els.downloadsEmpty) els.downloadsEmpty.hidden = ids.length > 0;
  for (const id of ids) {
    const p = ui.progress[id];
    const kind = downloadKind(id);
    const name = downloadName(id);
    const pct = p.total > 0 ? Math.min(100, Math.round((p.downloaded / p.total) * 100)) : 0;

    const item = document.createElement('div');
    item.className = 'model-item' + (p.paused ? '' : ' selected');
    item.dataset.id = id;

    const head = document.createElement('div');
    head.className = 'model-head';
    const main = document.createElement('div');
    main.className = 'model-main';
    const title = document.createElement('div');
    title.className = 'model-title';
    title.appendChild(document.createTextNode(name));
    const bKind = document.createElement('span');
    bKind.className = 'badge';
    bKind.textContent = kind === 'llm-model' ? t('本地 LLM') : t('ASR 模型');
    title.appendChild(bKind);
    const bState = document.createElement('span');
    bState.className = 'badge ' + (p.paused ? 'missing' : 'running');
    bState.textContent = p.paused ? t('已暂停') : t('下载中');
    title.appendChild(bState);
    main.appendChild(title);

    const meta = document.createElement('div');
    meta.className = 'model-meta';
    const parts = [];
    if (p.file) parts.push(p.file);
    parts.push(`${fmtBytes(p.downloaded)} / ${fmtBytes(p.total)}`);
    parts.push(`${pct}%`);
    if (!p.paused) parts.push(fmtSpeed(p.speed));
    if (p.count > 1 && typeof p.index === 'number') parts.push(t('第 {i}/{n} 个文件', { i: p.index + 1, n: p.count }));
    meta.textContent = parts.join(' · ');
    main.appendChild(meta);
    head.appendChild(main);
    item.appendChild(head);

    const row = document.createElement('div');
    row.className = 'model-progress';
    const bar = document.createElement('div');
    bar.className = 'progress-bar';
    const fill = document.createElement('div');
    fill.className = 'progress-fill';
    fill.style.width = `${pct}%`;
    bar.appendChild(fill);
    row.appendChild(bar);

    const actions = document.createElement('div');
    actions.className = 'btn-row';
    actions.style.marginTop = '8px';
    const pauseBtn = document.createElement('button');
    pauseBtn.type = 'button';
    pauseBtn.className = p.paused ? 'btn primary' : 'btn ghost';
    pauseBtn.textContent = p.paused ? t('继续') : t('暂停');
    pauseBtn.addEventListener('click', () => {
      native(kind === 'llm-model' ? 'llm:pause' : 'model:pause', { id });
    });
    actions.appendChild(pauseBtn);
    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn danger';
    cancelBtn.textContent = t('取消');
    cancelBtn.addEventListener('click', () => {
      native(kind === 'llm-model' ? 'llm:cancel' : 'model:cancel', { id });
    });
    actions.appendChild(cancelBtn);
    row.appendChild(actions);
    item.appendChild(row);
    els.downloadsList.appendChild(item);
  }
}

/* ---------- 模型库 / 校对模型 弹窗 ---------- */

function progressRow(m, pauseType, cancelType) {
  const prog = ui.progress[m.id];
  if (!prog) return null;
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
  const btns = document.createElement('div');
  btns.className = 'btn-row';
  btns.style.marginTop = '8px';
  const pb = document.createElement('button');
  pb.type = 'button';
  pb.className = 'btn ghost';
  pb.textContent = prog.paused ? t('继续') : t('暂停');
  pb.addEventListener('click', (e) => {
    e.stopPropagation();
    native(pauseType, { id: m.id });
  });
  btns.appendChild(pb);
  const cb = document.createElement('button');
  cb.type = 'button';
  cb.className = 'btn danger';
  cb.textContent = t('取消');
  cb.addEventListener('click', (e) => {
    e.stopPropagation();
    native(cancelType, { id: m.id });
  });
  btns.appendChild(cb);
  row.appendChild(btns);
  return row;
}

function makePad(descText, actions) {
  const pad = document.createElement('div');
  pad.className = 'model-item-pad';
  if (descText) {
    const desc = document.createElement('p');
    desc.className = 'model-desc';
    desc.textContent = descText;
    pad.appendChild(desc);
  }
  if (actions && actions.childNodes.length) pad.appendChild(actions);
  if (!pad.childNodes.length) return null;
  return pad;
}

function asrLibraryEntries() {
  const list = [];
  const seen = new Set();
  for (const m of ui.models || []) {
    seen.add(m.id);
    list.push({
      id: m.id,
      kind: 'asr-model',
      name: m.name,
      nameEn: m.nameEn || m.name,
      version: m.version || '',
      sizeBytes: m.totalBytes || 0,
      capabilities: m.capabilities || [],
      type: m.type,
      quantization: m.quantization || '',
      desc: m.desc || '',
      descEn: m.descEn || '',
      source: m.source === 'installed' ? 'plugin' : 'builtin',
      installed: Boolean(m.installed),
      installedVersion: m.installed ? (m.version || '') : '',
      selected: Boolean(m.selected),
      updatable: false,
      compatible: true,
      busy: false,
    });
  }
  const entries = (ui.plugins && Array.isArray(ui.plugins.entries)) ? ui.plugins.entries : [];
  for (const e of entries) {
    if (e.kind === 'llm-model' || seen.has(e.id)) continue;
    seen.add(e.id);
    list.push({
      id: e.id,
      kind: 'asr-model',
      name: e.name,
      nameEn: e.nameEn || e.name,
      version: e.version || '',
      sizeBytes: e.sizeBytes || 0,
      capabilities: e.capabilities || [],
      desc: e.desc || '',
      descEn: e.descEn || '',
      source: 'plugin',
      installed: Boolean(e.installed),
      installedVersion: e.installedVersion || '',
      selected: false,
      updatable: Boolean(e.updatable),
      compatible: e.compatible !== false,
      busy: Boolean(e.busy),
      apiVersion: e.apiVersion || 1,
    });
  }
  list.sort((a, b) => {
    if (a.installed !== b.installed) return a.installed ? -1 : 1;
    if (a.selected !== b.selected) return a.selected ? -1 : 1;
    return 0;
  });
  return list;
}

function localEntries() {
  const llm = ui.llm;
  if (!llm || !Array.isArray(llm.models)) return [];
  const activeId = (ui.ai && ui.ai.activeId) || '';
  return llm.models.map((m) => Object.assign({}, m, { active: activeId === `local:${m.id}` }));
}

function renderLocalList(container, radioName) {
  container.textContent = '';
  const list = localEntries();
  if (!list.length) {
    const empty = document.createElement('p');
    empty.className = 'hint';
    empty.style.margin = '6px 0';
    empty.textContent = t('还没有本地 LLM 模型');
    container.appendChild(empty);
    return;
  }
  for (const m of list) {
    const item = document.createElement('div');
    item.className = 'model-item' + (m.active ? ' selected' : '');
    item.dataset.id = m.id;

    const head = document.createElement('div');
    head.className = 'model-head';

    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = radioName;
    radio.className = 'model-radio';
    radio.checked = Boolean(m.active);
    radio.disabled = !m.installed || ui.busy.size > 0;
    radio.title = m.installed ? t('使用此模型做校对 / 总结') : t('先下载模型');
    radio.addEventListener('change', () => {
      if (!m.active) native('ai:model:select', { ref: `local:${m.id}` });
    });
    head.appendChild(radio);

    const main = document.createElement('div');
    main.className = 'model-main';
    const title = document.createElement('div');
    title.className = 'model-title';
    const label = (i18nLang() === 'en' && m.nameEn) ? m.nameEn : m.name;
    title.appendChild(document.createTextNode(label));
    const bs = document.createElement('span');
    bs.className = 'badge' + (m.source === 'installed' ? ' plugin' : '');
    bs.textContent = m.source === 'installed' ? t('插件') : t('内置');
    title.appendChild(bs);
    const bd = document.createElement('span');
    if (m.installed) {
      bd.className = 'badge running';
      bd.textContent = t('已下载');
    } else {
      bd.className = 'badge missing';
      bd.textContent = t('未下载');
    }
    title.appendChild(bd);
    if (m.active) {
      const ba = document.createElement('span');
      ba.className = 'badge selected';
      ba.textContent = t('使用中');
      title.appendChild(ba);
    }
    main.appendChild(title);
    const meta = document.createElement('div');
    meta.className = 'model-meta';
    meta.textContent = `${m.file} · ${fmtBytes(m.totalBytes)}`;
    main.appendChild(meta);
    head.appendChild(main);

    const actions = document.createElement('div');
    actions.className = 'btn-row';
    if (!m.installed) {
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
    } else {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn ghost';
      del.textContent = m.source === 'installed' ? t('卸载插件') : t('删除');
      del.disabled = ui.busy.size > 0 || m.active || Boolean(m.selected);
      del.title = (m.active || m.selected) ? t('正在使用的模型，先切换再删除') : '';
      del.addEventListener('click', (e) => {
        e.stopPropagation();
        if (m.source === 'installed') native('plugin:uninstall', { id: m.id });
        else native('llm:delete', { id: m.id });
      });
      actions.appendChild(del);
    }
    head.appendChild(actions);
    item.appendChild(head);

    const prog = progressRow(m, 'llm:pause', 'llm:cancel');
    if (prog) item.appendChild(prog);

    const descText = (i18nLang() === 'en' && m.descEn) ? m.descEn : (m.desc || '');
    const pad = makePad(descText, null);
    if (pad) {
      item.classList.add('has-pad');
      item.appendChild(pad);
    }
    container.appendChild(item);
  }
}

function openLibrary(tab) {
  if (!els.libraryModal) return;
  ui.libraryTab = tab === 'llm-model' ? 'llm-model' : 'asr-model';
  els.libraryModal.hidden = false;
  ui.librarySig = '';
  renderLibrary(true);
  if (els.btnLibraryClose) els.btnLibraryClose.focus();
}

function closeLibrary() {
  if (!els.libraryModal) return;
  els.libraryModal.hidden = true;
  ui.librarySig = '';
}

function renderLibrary(force) {
  if (!els.libraryModal || !els.libraryList) return;
  const plugins = ui.plugins || null;
  const kind = ui.libraryTab;
  const asr = asrLibraryEntries();
  const llm = localEntries();
  const entries = kind === 'llm-model' ? llm : asr;
  const installedCount = entries.filter((e) => e.installed).length;
  const sig = JSON.stringify([
    i18nLang(), kind,
    plugins && [plugins.ok, plugins.fetching, plugins.error],
    entries.map((e) => [e.id, e.installed, e.active, e.selected, e.updatable, e.compatible, e.busy, e.source, e.version, e.installedVersion]),
    Object.keys(ui.progress).sort(), [...ui.busy].sort(), ui.progress,
  ]);
  if (!force && sig === ui.librarySig) return;
  ui.librarySig = sig;

  for (const tab of els.libraryTabs) {
    const k = tab.dataset.libraryTab;
    tab.classList.toggle('active', k === kind);
    tab.setAttribute('aria-selected', k === kind ? 'true' : 'false');
    tab.textContent = k === 'llm-model' ? `${t('本地 LLM')} (${llm.length})` : `${t('ASR 模型')} (${asr.length})`;
  }
  if (els.btnLibraryRefresh) {
    const fetching = Boolean(plugins && plugins.fetching);
    els.btnLibraryRefresh.disabled = fetching;
    els.btnLibraryRefresh.textContent = fetching ? t('检查中…') : t('检查更新');
  }
  if (plugins && plugins.fetching && !(plugins.ok)) {
    els.libraryStatus.textContent = t('正在获取插件清单…');
  } else if (plugins && plugins.error && !plugins.ok) {
    els.libraryStatus.textContent = t('清单获取失败：{err}；显示缓存 / 已安装模型', { err: plugins.error });
  } else if (kind === 'llm-model') {
    els.libraryStatus.textContent = t('{n} 个本地模型 · 已下载 {m} 个', { n: entries.length, m: installedCount });
  } else {
    els.libraryStatus.textContent = t('{n} 个可选模型 · 已下载 {m} 个', { n: entries.length, m: installedCount });
  }
  els.libraryHint.textContent = kind === 'llm-model'
    ? t('本地模型需要容器运行；下载后可直接勾选为校对模型；正在使用的模型不能删除。')
    : t('内置模型随应用提供（未下载的也可以在这里下载）；插件从在线目录安装 / 更新。下载完成后出现在「已安装模型」里，不会自动切换。');

  if (kind === 'llm-model') {
    renderLocalList(els.libraryList, 'library-llm');
    return;
  }

  els.libraryList.textContent = '';
  if (!entries.length) {
    const empty = document.createElement('p');
    empty.className = 'hint';
    empty.style.margin = '6px 0';
    empty.textContent = t('清单里暂无可用插件');
    els.libraryList.appendChild(empty);
    return;
  }

  for (const e of entries) {
    const item = document.createElement('div');
    item.className = 'model-item' + (e.selected ? ' selected' : '');
    item.dataset.id = e.id;

    const head = document.createElement('div');
    head.className = 'model-head';
    const main = document.createElement('div');
    main.className = 'model-main';
    const title = document.createElement('div');
    title.className = 'model-title';
    const label = (i18nLang() === 'en' && e.nameEn) ? e.nameEn : e.name;
    title.appendChild(document.createTextNode(label));
    const bSrc = document.createElement('span');
    bSrc.className = 'badge' + (e.source === 'plugin' ? ' plugin' : '');
    bSrc.textContent = e.source === 'plugin' ? t('插件') : t('内置');
    title.appendChild(bSrc);
    const bInst = document.createElement('span');
    if (e.installed) {
      bInst.className = 'badge running';
      bInst.textContent = t('已下载');
    } else {
      bInst.className = 'badge missing';
      bInst.textContent = t('未下载');
    }
    title.appendChild(bInst);
    if (e.selected) {
      const bSel = document.createElement('span');
      bSel.className = 'badge selected';
      bSel.textContent = t('使用中');
      title.appendChild(bSel);
    }
    if (e.updatable) {
      const bUp = document.createElement('span');
      bUp.className = 'badge selected';
      bUp.textContent = t('可更新 → v{ver}', { ver: e.version });
      title.appendChild(bUp);
    }
    if (e.compatible === false) {
      const bInc = document.createElement('span');
      bInc.className = 'badge missing';
      bInc.textContent = t('需要更新应用');
      title.appendChild(bInc);
    }
    main.appendChild(title);

    const meta = document.createElement('div');
    meta.className = 'model-meta';
    const metaParts = [];
    if (e.version) metaParts.push(`v${e.version}`);
    metaParts.push(fmtBytes(e.sizeBytes));
    if (e.type) metaParts.push(e.type);
    if (e.quantization) metaParts.push(e.quantization);
    if (e.capabilities && e.capabilities.length) metaParts.push(e.capabilities.join(', '));
    meta.textContent = metaParts.join(' · ');
    main.appendChild(meta);
    head.appendChild(main);
    item.appendChild(head);

    const actions = document.createElement('div');
    actions.className = 'btn-row';
    const busy = ui.busy.has('model:' + e.id) || e.busy || Boolean(ui.progress[e.id]);
    if (e.installed) {
      if (!e.selected) {
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'btn danger';
        del.textContent = e.source === 'plugin' ? t('卸载插件') : t('删除模型文件');
        del.disabled = ui.busy.size > 0 || e.busy;
        del.addEventListener('click', () => {
          if (e.source === 'plugin') native('plugin:uninstall', { id: e.id });
          else native('model:delete', { id: e.id });
        });
        actions.appendChild(del);
      }
    } else if (e.compatible !== false) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn primary';
      btn.textContent = busy ? t('处理中…') : (e.source === 'plugin' ? (e.updatable ? t('更新') : t('安装')) : t('下载'));
      btn.disabled = ui.busy.size > 0 || e.busy;
      btn.addEventListener('click', () => {
        if (e.source === 'plugin') native('plugin:install', { id: e.id });
        else native('model:download', { id: e.id });
      });
      actions.appendChild(btn);
    } else {
      const note = document.createElement('span');
      note.className = 'hint';
      note.style.margin = '0';
      note.textContent = t('该插件需要更新的应用版本（插件 API v{n}，当前 v{cur}）', { n: e.apiVersion || 0, cur: (plugins && plugins.apiVersion) || 1 });
      actions.appendChild(note);
    }
    const descText = (i18nLang() === 'en' && e.descEn) ? e.descEn : (e.desc || '');
    const pad = makePad(descText, actions);
    if (pad) {
      item.classList.add('has-pad');
      item.appendChild(pad);
    }
    const prog = progressRow(e, 'model:pause', 'model:cancel');
    if (prog) item.appendChild(prog);
    els.libraryList.appendChild(item);
  }
}

function openAiModels(tab) {
  if (!els.aiModelsModal) return;
  ui.aiTab = tab === 'local' ? 'local' : 'cloud';
  els.aiModelsModal.hidden = false;
  ui.aiModelsSig = '';
  hideCloudForm();
  renderAiModels(true);
  if (els.btnAiModelsClose) els.btnAiModelsClose.focus();
}

function closeAiModels() {
  if (!els.aiModelsModal) return;
  els.aiModelsModal.hidden = true;
  ui.aiModelsSig = '';
  hideCloudForm();
}

function openCloudForm(entry) {
  if (!els.cloudForm) return;
  ui.cloudFormEditing = entry ? entry.id : '';
  els.cloudForm.hidden = false;
  els.cloudFormName.value = entry ? (entry.name || '') : '';
  els.cloudFormUrl.value = entry ? (entry.base_url || '') : '';
  els.cloudFormModel.value = entry ? (entry.model || '') : '';
  els.cloudFormKey.value = '';
  els.cloudFormKey.placeholder = entry && entry.has_key ? t('已保存（留空保持不变）') : 'sk-...';
  ui.aiModelsSig = '';
  renderAiModels(true);
  els.cloudFormName.focus();
}

function hideCloudForm() {
  if (!els.cloudForm) return;
  els.cloudForm.hidden = true;
  ui.cloudFormEditing = null;
}

function saveCloudForm() {
  if (!els.cloudForm) return;
  const payload = {
    name: els.cloudFormName.value.trim(),
    base_url: els.cloudFormUrl.value.trim(),
    model: els.cloudFormModel.value.trim(),
    api_key: els.cloudFormKey.value.trim(),
  };
  if (ui.cloudFormEditing) payload.id = ui.cloudFormEditing;
  native('ai:model:save', payload);
  hideCloudForm();
}

function renderAiModels(force) {
  if (!els.aiModelsModal) return;
  const ai = ui.ai || {};
  const cloud = Array.isArray(ai.models) ? ai.models : [];
  const locals = localEntries();
  const kind = ui.aiTab;
  const llmSig = ui.llm ? [ui.llm.running, ui.llm.healthy, ui.llm.containerState, ui.llm.imageExists, ui.llm.port, ui.llm.modelName, ui.llm.modelInstalled] : null;
  const sig = JSON.stringify([
    i18nLang(), kind, ai.activeId, cloud,
    locals.map((m) => [m.id, m.installed, m.active, m.selected, m.source, m.version]),
    llmSig, [...ui.busy].sort(), Object.keys(ui.progress).sort(), ui.progress, ui.cloudFormEditing,
  ]);
  if (!force && sig === ui.aiModelsSig) return;
  ui.aiModelsSig = sig;

  for (const tab of els.aiTabs) {
    const k = tab.dataset.aiTab;
    tab.classList.toggle('active', k === kind);
    tab.setAttribute('aria-selected', k === kind ? 'true' : 'false');
    tab.textContent = k === 'local' ? `${t('本地模型')} (${locals.length})` : `${t('云端模型')} (${cloud.length})`;
  }
  els.aiModelsStatus.textContent = kind === 'local'
    ? t('已下载 {m} 个本地模型 · 勾选一个即可用它做校对 / 总结', { m: locals.filter((m) => m.installed).length })
    : t('勾选哪个模型，「转写智能纠错」和「AI 总结」就用哪个（云端 / 本地共用一个选择）');
  els.aiModelsHint.textContent = kind === 'local'
    ? t('本地模型来自模型库（内置 + 插件），下载后可直接勾选；删除当前选中的模型前需先切换。')
    : t('云端模型可保存多条配置（名称 / Base URL / 模型名 / API Key），随时切换；当前使用的模型不能直接删除，先切到另一个再删。');
  if (els.aiLocalRuntime) els.aiLocalRuntime.hidden = kind !== 'local';
  if (kind === 'local') updateLlmUI();

  els.aiModelsList.textContent = '';
  if (kind === 'local') {
    renderLocalList(els.aiModelsList, 'ai-local');
    const more = document.createElement('div');
    more.className = 'btn-row';
    const mb = document.createElement('button');
    mb.type = 'button';
    mb.className = 'btn ghost';
    mb.textContent = t('下载更多本地模型');
    mb.addEventListener('click', () => {
      closeAiModels();
      openLibrary('llm-model');
    });
    more.appendChild(mb);
    els.aiModelsList.appendChild(more);
    return;
  }

  if (!cloud.length) {
    const empty = document.createElement('p');
    empty.className = 'hint';
    empty.style.margin = '6px 0';
    empty.textContent = t('还没有云端模型，点「添加云端模型」创建一条');
    els.aiModelsList.appendChild(empty);
  }
  for (const c of cloud) {
    const active = ai.activeId === `cloud:${c.id}`;
    const item = document.createElement('div');
    item.className = 'model-item' + (active ? ' selected' : '');
    item.dataset.id = c.id;

    const head = document.createElement('div');
    head.className = 'model-head';

    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'ai-cloud';
    radio.className = 'model-radio';
    radio.checked = active;
    radio.disabled = ui.busy.size > 0;
    radio.addEventListener('change', () => {
      if (!active) native('ai:model:select', { ref: `cloud:${c.id}` });
    });
    head.appendChild(radio);

    const main = document.createElement('div');
    main.className = 'model-main';
    const title = document.createElement('div');
    title.className = 'model-title';
    title.appendChild(document.createTextNode(c.name || c.model || '—'));
    if (active) {
      const bs = document.createElement('span');
      bs.className = 'badge selected';
      bs.textContent = t('使用中');
      title.appendChild(bs);
    }
    main.appendChild(title);
    const meta = document.createElement('div');
    meta.className = 'model-meta';
    meta.textContent = `${c.model} · ${c.base_url}${c.has_key ? ' · ' + t('API Key 已保存') : ' · ' + t('未设置 API Key')}`;
    main.appendChild(meta);
    head.appendChild(main);

    const actions = document.createElement('div');
    actions.className = 'btn-row';
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'btn ghost';
    edit.textContent = t('编辑');
    edit.disabled = ui.busy.size > 0;
    edit.addEventListener('click', () => openCloudForm(c));
    actions.appendChild(edit);
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn ghost';
    del.textContent = t('删除');
    del.disabled = ui.busy.size > 0 || active;
    del.title = active ? t('当前正在使用，先切换到其它模型再删除') : '';
    del.addEventListener('click', () => native('ai:model:delete', { id: c.id }));
    actions.appendChild(del);
    head.appendChild(actions);
    item.appendChild(head);
    els.aiModelsList.appendChild(item);
  }

  const addRow = document.createElement('div');
  addRow.className = 'btn-row';
  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'btn ghost';
  addBtn.textContent = `＋ ${t('添加云端模型')}`;
  addBtn.disabled = ui.busy.size > 0;
  addBtn.addEventListener('click', () => openCloudForm(null));
  addRow.appendChild(addBtn);
  els.aiModelsList.appendChild(addRow);
}

/* ---------- AI 校正页 ---------- */

function renderAiPage() {
  if (!els.aiActiveModel) return;
  const ai = ui.ai || {};
  const active = ai.active || null;
  const llm = ui.llm || null;
  const sig = JSON.stringify([
    i18nLang(), active, ai.prompt, ai.activeId,
    llm && [llm.running, llm.healthy, llm.modelName, llm.modelInstalled, llm.url],
  ]);
  if (sig === ui.aiPageSig) return;
  ui.aiPageSig = sig;

  if (els.aiPrompt && document.activeElement !== els.aiPrompt && ai.prompt !== undefined) {
    els.aiPrompt.value = ai.prompt || '';
  }
  if (els.aiStatus) els.aiStatus.textContent = '';

  els.aiActiveModel.textContent = '';
  if (!active) {
    const p = document.createElement('div');
    p.className = 'hint';
    p.style.margin = '0';
    p.textContent = t('还没有可用的校对模型');
    els.aiActiveModel.appendChild(p);
    return;
  }

  const icon = document.createElement('div');
  icon.className = 'cloud-icon';
  icon.innerHTML = active.kind === 'local'
    ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"></rect><rect x="9" y="9" width="6" height="6"></rect><path d="M9 1v3M15 1v3M9 20v3M15 20v3M1 9h3M1 15h3M20 9h3M20 15h3"></path></svg>'
    : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"></path></svg>';
  els.aiActiveModel.appendChild(icon);

  const grow = document.createElement('div');
  grow.className = 'grow';
  const name = document.createElement('div');
  name.className = 'active-name';
  name.appendChild(document.createTextNode(active.name || active.model || '—'));
  const kindBadge = document.createElement('span');
  kindBadge.className = 'badge' + (active.kind === 'cloud' ? ' plugin' : '');
  kindBadge.textContent = active.kind === 'local' ? t('本地') : t('云端');
  name.appendChild(kindBadge);
  const useBadge = document.createElement('span');
  useBadge.className = 'badge selected';
  useBadge.textContent = t('使用中');
  name.appendChild(useBadge);
  if (active.kind === 'local' && llm) {
    const st = document.createElement('span');
    if (llm.running && llm.healthy) {
      st.className = 'badge running';
      st.textContent = t('运行中');
    } else if (llm.running) {
      st.className = 'badge selected';
      st.textContent = t('启动中 / 加载模型…');
    } else {
      st.className = 'badge missing';
      st.textContent = t('已停止');
    }
    name.appendChild(st);
  }
  grow.appendChild(name);
  const meta = document.createElement('div');
  meta.className = 'active-meta';
  if (active.kind === 'local') {
    meta.textContent = `${active.model} · ${(llm && llm.url) || active.base_url || ''}`;
  } else {
    meta.textContent = `${active.model} · ${active.base_url}${active.has_key ? ' · ' + t('API Key 已保存') : ' · ' + t('未设置 API Key')}`;
  }
  grow.appendChild(meta);
  els.aiActiveModel.appendChild(grow);

  if (active.kind === 'local' && llm && !llm.running) {
    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 'btn primary';
    startBtn.textContent = t('启动');
    startBtn.disabled = ui.busy.size > 0 || !llm.modelInstalled;
    startBtn.title = llm.modelInstalled ? '' : t('该模型尚未下载，请先点「下载」');
    startBtn.addEventListener('click', () => native('llm:start'));
    els.aiActiveModel.appendChild(startBtn);
  }
}

function updateLlmUI() {
  const llm = ui.llm;
  if (!llm || !els.llmState) return;
  const busy = ui.busy.size > 0;
  els.btnLlmStart.disabled = busy || !llm.installed || llm.running || !llm.modelInstalled;
  els.btnLlmStop.disabled = busy || !llm.running;
  els.btnLlmInstall.disabled = busy;
  els.btnLlmUninstall.disabled = busy;
  els.btnLlmInstall.textContent = busy ? t('处理中…') : t('安装环境');
  els.btnLlmStart.title = llm.modelInstalled ? '' : t('该模型尚未下载，请先点「下载」');
  if (els.llmPortInput && document.activeElement !== els.llmPortInput) {
    const portStr = String(llm.port || 8080);
    if (els.llmPortInput.value !== portStr) els.llmPortInput.value = portStr;
  }
  els.btnLlmSavePort.disabled = busy;
  if (llm.running && llm.healthy) {
    els.llmState.className = 'badge running';
    els.llmState.textContent = t('运行中');
  } else if (llm.running) {
    els.llmState.className = 'badge selected';
    els.llmState.textContent = t('启动中 / 加载模型…');
  } else if (llm.containerState === 'missing') {
    els.llmState.className = 'badge missing';
    els.llmState.textContent = llm.imageExists ? t('未启动') : t('未安装');
  } else {
    els.llmState.className = 'badge missing';
    els.llmState.textContent = t('已停止');
  }
  els.llmHint.textContent = t('容器 {container} · 镜像 {image} · 模型 {model}{missing} · 端口 {port}；容器内固定 8080，这里改的是本机监听端口，保存后会重建容器。', {
    container: llm.container,
    image: llm.image,
    model: llm.modelName,
    missing: llm.modelInstalled ? '' : t('（未下载）'),
    port: llm.port || 8080,
  });
}

function renderPlugins(plugins) {
  if (!plugins) return;
  ui.plugins = plugins;
  if (els.libraryModal && !els.libraryModal.hidden) renderLibrary(false);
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
      const daemonIssue = y.reason === 'daemon';
      els.depWarnYdotool.hidden = false;
      if (els.depYdotoolTitle) {
        els.depYdotoolTitle.textContent = daemonIssue ? t('ydotool 已安装，但 ydotoold 没有运行') : t('文本注入组件 ydotool 未安装');
      }
      if (els.depYdotoolText) {
        els.depYdotoolText.textContent = daemonIssue
          ? t('ydotool 需要后台守护进程 ydotoold 和 /dev/uinput 权限。当前用户可能还没有 input 组权限，导致 ydotoold 启动失败（failed to open uinput device: Permission denied）。点「修复 ydotool」会把当前用户加入 input 组、写入 uaccess 规则并启动 ydotool.service。')
          : t('没装 ydotool 时：如果 tux-im 可用仍会通过 IBus 直接提交；否则识别结果只会复制到剪贴板，需要你手动按 Ctrl+V 粘贴。安装 ydotool 并让 ydotoold 运行后可恢复回退注入。');
      }
      els.depYdotoolCmd.textContent = y.cmd || '';
      els.btnDepYdotoolFix.hidden = !y.canAuto;
      els.btnDepYdotoolFix.disabled = Boolean(deps.busy);
      els.btnDepYdotoolFix.textContent = (deps.busy && deps.busyTarget === 'ydotool')
        ? t('安装中…（日志里有进度）')
        : (daemonIssue ? t('修复 ydotool') : t('安装 ydotool'));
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
  ui.ai = ai;
  if (els.aiPrompt && document.activeElement !== els.aiPrompt && ai.prompt !== undefined) els.aiPrompt.value = ai.prompt;
  if (!ui.wizardInit) {
    ui.wizardInit = true;
    if (!(msg.wizard && msg.wizard.completed) && ui.panel === 'services') showPanel('wizard');
  }

  if (msg.inject && document.activeElement !== els.injectRestore) {
    els.injectRestore.checked = msg.inject.restoreClipboard !== false;
  }
  if (msg.inject) {
    const method = ['auto', 'ibus', 'clipboard'].includes(msg.inject.method) ? msg.inject.method : 'auto';
    if (els.injectMethod && document.activeElement !== els.injectMethod) els.injectMethod.value = method;
    if (els.injectMethodHint) {
      const present = Boolean(msg.inject.tuximPresent);
      let hint;
      if (method === 'clipboard') {
        hint = t('使用 wl-copy 写入剪贴板后由 ydotool 发送 Ctrl+V（原方式）。');
      } else if (method === 'ibus') {
        hint = present
          ? t('tux-im 在线：仅通过 IBus 提交；没有焦点输入框或 tux-im 未激活时只复制到剪贴板，不用 ydotool。')
          : t('未检测到 tux-im（D-Bus 服务不在线）：会复制到剪贴板并提示，不会使用 ydotool。');
      } else if (present) {
        hint = t('tux-im 在线：tux-im 激活且有焦点输入框时直接通过 IBus 提交，不覆盖剪贴板；否则自动回退到剪贴板 + ydotool。');
      } else {
        hint = t('未检测到 tux-im（D-Bus 服务不在线）：会自动回退到剪贴板 + ydotool；启用 tux-im 后无需配置即可走 IBus 提交。');
      }
      els.injectMethodHint.textContent = hint;
      if (els.tuximStatus && els.tuximDesc && els.btnOpenTuxim) {
        if (present) {
          els.tuximStatus.className = 'badge running';
          els.tuximStatus.textContent = t('已连接');
          els.tuximDesc.textContent = method === 'clipboard'
            ? t('已检测到 tux-im 的 IBus 服务；把上方「文本注入方式」改为自动或仅 tux-im 即可启用 IBus 提交。')
            : t('已检测到 tux-im 的 IBus 服务：在 tux-im 激活且有焦点输入框时，识别结果会直接通过 IBus 提交，不覆盖剪贴板。');
          els.btnOpenTuxim.className = 'btn ghost';
          els.btnOpenTuxim.textContent = t('查看 tux-im 项目');
          if (els.btnDiagTuxim) els.btnDiagTuxim.hidden = true;
        } else {
          els.tuximStatus.className = 'badge missing';
          els.tuximStatus.textContent = t('未检测到');
          if (els.btnDiagTuxim) els.btnDiagTuxim.hidden = false;
          els.tuximDesc.textContent = method === 'clipboard'
            ? t('当前注入方式为剪贴板 + ydotool；推荐安装 tux-im 并改用自动模式：识别结果通过 IBus 直接提交到输入框，不覆盖剪贴板、不依赖 ydotool。')
            : t('推荐安装 tux-im：它是 IBus 输入法引擎，识别结果会通过 IBus 直接提交到当前输入框——不覆盖剪贴板、不依赖 ydotool，也不会遇到 Ctrl+V 粘贴失败。当前未检测到 tux-im，自动模式会回退到剪贴板 + ydotool。');
          els.btnOpenTuxim.className = 'btn primary';
          els.btnOpenTuxim.textContent = t('获取 tux-im（GitHub）');
        }
      }
    }
  }
  if (els.overlayLayerWarn && msg.overlay) {
    const ov = msg.overlay;
    const missing = Boolean(ov.wayland) && !ov.focusSafe;
    els.overlayLayerWarn.hidden = !missing;
    if (missing) {
      ui.overlayLayerCmd = ov.cmd || '';
      if (els.overlayLayerCmd) els.overlayLayerCmd.textContent = ov.cmd || '';
    }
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
  renderAiPage();
  renderDownloads();
  renderWizard();
  renderHistory();

  const selectedModel = ui.models.find((m) => m.selected) || null;
  if (els.modelsHint) {
    els.modelsHint.textContent = active
      ? t('当前服务「{name}」使用模型：{model}', {
        name: localizeServiceName(active.name),
        model: selectedModel ? selectedModel.name : (active.model || '—'),
      })
      : t('请先添加 ASR 服务');
  }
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
  if (els.libraryModal && !els.libraryModal.hidden) renderLibrary(false);
  if (els.aiModelsModal && !els.aiModelsModal.hidden) renderAiModels(false);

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
    case 'tuxim:diagnosis':
      renderTuximDiag(msg.report || { checks: [], code: '', params: {} });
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
      ui.serviceSig = '';
      ui.modelsSig = '';
      ui.librarySig = '';
      ui.aiModelsSig = '';
      ui.aiPageSig = '';
      ui.downloadsSig = '';
      ui.wizardSig = '';
      applyServiceUI();
      renderServices();
      renderModels();
      if (els.libraryModal && !els.libraryModal.hidden) renderLibrary(false);
      if (els.aiModelsModal && !els.aiModelsModal.hidden) renderAiModels(false);
      break;
    case 'progress':
      if (msg.done) delete ui.progress[msg.id];
      else ui.progress[msg.id] = msg;
      ui.modelsSig = '';
      ui.librarySig = '';
      ui.aiModelsSig = '';
      ui.downloadsSig = '';
      ui.wizardSig = '';
      renderModels();
      renderDownloads();
      renderWizard();
      if (els.libraryModal && !els.libraryModal.hidden) renderLibrary(false);
      if (els.aiModelsModal && !els.aiModelsModal.hidden) renderAiModels(false);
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

els.btnWizardRefresh.addEventListener('click', () => native('refresh'));

els.serviceSelect.addEventListener('change', () => {
  if (els.serviceSelect.value) native('select-service', { id: els.serviceSelect.value });
});

els.btnToggleAddService.addEventListener('click', () => {
  els.addServiceRow.hidden = !els.addServiceRow.hidden;
  if (!els.addServiceRow.hidden && els.newNodeName) els.newNodeName.focus();
});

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

els.injectMethod.addEventListener('change', () => {
  native('inject:set', { method: els.injectMethod.value });
});

els.btnOpenTuxim.addEventListener('click', () => {
  native('open-url', { url: 'https://github.com/tux-dot-fan/tux-im' });
});

els.btnDiagTuxim.addEventListener('click', () => openTuximDiag());
els.btnTuximDiagClose.addEventListener('click', () => {
  els.tuximDiagModal.hidden = true;
});
els.tuximDiagModal.addEventListener('click', (ev) => {
  if (ev.target === els.tuximDiagModal) els.tuximDiagModal.hidden = true;
});
els.btnTuximDiagCopy.addEventListener('click', () => {
  if (!ui.tuximDiagText) return;
  native('copy', { text: ui.tuximDiagText });
});
if (els.btnOverlayLayerCopy) {
  els.btnOverlayLayerCopy.addEventListener('click', () => {
    if (!ui.overlayLayerCmd) return;
    native('copy', { text: ui.overlayLayerCmd });
  });
}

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

els.btnOpenLibrary.addEventListener('click', () => openLibrary('asr-model'));

els.btnDownloadsLibrary.addEventListener('click', () => openLibrary('asr-model'));

els.btnLibraryClose.addEventListener('click', closeLibrary);

els.btnLibraryRefresh.addEventListener('click', () => native('plugins:refresh'));

els.libraryModal.addEventListener('click', (e) => {
  if (e.target === els.libraryModal) closeLibrary();
});

for (const tab of els.libraryTabs) {
  tab.addEventListener('click', () => {
    ui.libraryTab = tab.dataset.libraryTab === 'llm-model' ? 'llm-model' : 'asr-model';
    ui.librarySig = '';
    renderLibrary(true);
  });
}

els.btnOpenAiModels.addEventListener('click', () => openAiModels('cloud'));

els.btnAiModelsClose.addEventListener('click', closeAiModels);

els.aiModelsModal.addEventListener('click', (e) => {
  if (e.target === els.aiModelsModal) closeAiModels();
});

for (const tab of els.aiTabs) {
  tab.addEventListener('click', () => {
    ui.aiTab = tab.dataset.aiTab === 'local' ? 'local' : 'cloud';
    hideCloudForm();
    ui.aiModelsSig = '';
    renderAiModels(true);
  });
}

els.btnCloudFormSave.addEventListener('click', saveCloudForm);

els.btnCloudFormCancel.addEventListener('click', () => {
  hideCloudForm();
  ui.aiModelsSig = '';
  renderAiModels(true);
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (els.libraryModal && !els.libraryModal.hidden) closeLibrary();
  if (els.aiModelsModal && !els.aiModelsModal.hidden) closeAiModels();
});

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
  native('ai:save', { prompt: els.aiPrompt.value });
  els.aiStatus.textContent = t('已保存');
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
  ui.librarySig = '';
  ui.aiModelsSig = '';
  ui.aiPageSig = '';
  ui.downloadsSig = '';
  ui.wizardSig = '';
  if (ui.lastStats) {
    // 用上一次 stats 立即重绘（不等后端回包），onStats 内部会重绘服务/模型/LLM 与按钮状态
    onStats(ui.lastStats);
  } else {
    renderServices();
    renderModels();
    renderAiPage();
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
