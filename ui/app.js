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
  shortcutStatus: $('shortcut-status'),
  envLog: $('env-log'),
  timer: $('timer'),
  btnRecord: $('btn-record'),
  recordLabel: $('record-label'),
  recordStatus: $('record-status'),
  recordSub: $('record-sub'),
  text: $('text'),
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
  llmHint: $('llm-hint'),
  btnLlmStart: $('btn-llm-start'),
  btnLlmStop: $('btn-llm-stop'),
  btnLlmInstall: $('btn-llm-install'),
  btnLlmUninstall: $('btn-llm-uninstall'),
  btnLlmUseAi: $('btn-llm-use-ai'),
  llmModelList: $('llm-model-list'),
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
  models: [],
  vad: null,
  modelsSig: '',
  expandedModels: new Set(),
  progress: {},
  aiBusy: false,
  llm: null,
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
  els.toast.textContent = message;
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
  const len = [...els.text.value].length;
  els.charCount.textContent = `${len} 字`;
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
  els.recordLabel.textContent = recording ? '停止录音' : transcribing ? '识别中…' : '开始录音';
  els.btnRecord.disabled = transcribing || (!recording && !ui.serviceRunning);
  els.text.readOnly = recording || transcribing || ui.aiBusy;
  els.btnClear.disabled = recording || transcribing || ui.aiBusy;
  els.btnAiSummarize.disabled = recording || transcribing || ui.aiBusy;
  els.btnAiSummarize.textContent = ui.aiBusy ? '总结中…' : 'AI 总结';
}

function applyServiceUI() {
  const svc = activeService();
  const exists = Boolean(svc);
  const busy = exists ? isEnvBusy(svc.id) : false;
  els.btnStart.disabled = !exists || busy || svc.running;
  els.btnStop.disabled = !exists || busy || !svc.running;
  els.btnInstall.disabled = !exists || busy;
  els.btnUninstall.disabled = !exists || busy;
  els.btnInstall.textContent = busy ? '处理中…' : '安装环境';
  els.btnRefresh.disabled = ui.busy.size > 0;
  els.btnVadApply.disabled = ui.busy.size > 0;
  updateLlmUI();
  els.btnStart.textContent = exists && svc.running && !ui.activeHealthy ? '启动中…' : '启动';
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
    empty.textContent = '还没有配置 ASR 服务，按下方表单添加一个';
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
    name.textContent = svc.name;
    const meta = document.createElement('span');
    meta.className = 'svc-meta';
    meta.textContent = `${svc.url} · 容器 ${svc.container}${svc.builtin ? ' · 默认' : ''}`;
    main.appendChild(name);
    main.appendChild(meta);
    label.appendChild(main);

    const badge = document.createElement('span');
    if (svc.running) {
      badge.className = 'badge running';
      badge.textContent = '运行中';
    } else if (svc.installed) {
      badge.className = 'badge stopped';
      badge.textContent = '已停止';
    } else {
      badge.className = 'badge missing';
      badge.textContent = '未安装';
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
  const sig = JSON.stringify(ui.models.map((m) => [m.id, m.installed, m.selected, m.usedBy, m.files.map((f) => f.installed)])) + '|' + busySig + '|' + progSig;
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
    radio.title = m.installed ? '使用此模型' : '先下载模型';
    radio.addEventListener('change', () => {
      if (m.selected) return;
      native('model:select', { id: m.id });
    });
    head.appendChild(radio);

    const main = document.createElement('div');
    main.className = 'model-main';
    const title = document.createElement('div');
    title.className = 'model-title';
    title.appendChild(document.createTextNode(m.name));
    const bDownloaded = document.createElement('span');
    if (m.installed) {
      bDownloaded.className = 'badge running';
      bDownloaded.textContent = '已下载';
    } else {
      bDownloaded.className = 'badge missing';
      bDownloaded.textContent = '未下载';
    }
    title.appendChild(bDownloaded);
    if (m.selected) {
      const bSelected = document.createElement('span');
      bSelected.className = 'badge selected';
      bSelected.textContent = '使用中';
      title.appendChild(bSelected);
    }
    main.appendChild(title);

    const meta = document.createElement('div');
    meta.className = 'model-meta';
    const parts = [m.type, m.quantization || 'int8', fmtBytes(m.totalBytes)];
    if (m.usedBy && m.usedBy.length) parts.push(`用于：${m.usedBy.join('、')}`);
    meta.textContent = parts.join(' · ');
    main.appendChild(meta);
    head.appendChild(main);

    const expanded = ui.expandedModels.has(m.id);
    const arrow = document.createElement('button');
    arrow.type = 'button';
    arrow.className = 'model-expand';
    arrow.textContent = expanded ? '▾' : '▸';
    arrow.title = '展开 / 收起';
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
      text.textContent = `${prog.file || ''}${idx}  ${fmtBytes(prog.downloaded)} / ${fmtBytes(prog.total)}  ${pct}%  ${fmtSpeed(prog.speed)}${prog.paused ? '  · 已暂停' : ''}`;
      row.appendChild(text);
      const rowBtns = document.createElement('div');
      rowBtns.className = 'btn-row';
      rowBtns.style.marginTop = '8px';
      const pauseBtn = document.createElement('button');
      pauseBtn.type = 'button';
      pauseBtn.className = 'btn ghost';
      pauseBtn.textContent = prog.paused ? '继续' : '暂停';
      pauseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        native('model:pause', { id: m.id });
      });
      rowBtns.appendChild(pauseBtn);
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'btn danger';
      cancelBtn.textContent = '取消';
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
    desc.textContent = m.desc || '';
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
      dl.textContent = ui.busy.has('model:' + m.id) ? '处理中…' : '下载';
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
    del.textContent = '删除';
    del.disabled = ui.busy.size > 0 || !m.installed || (m.usedBy && m.usedBy.length > 0);
    del.title = m.usedBy && m.usedBy.length ? '正被服务使用，先切换模型' : '';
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
  const sig = JSON.stringify(llm.models.map((m) => [m.id, m.installed, m.selected])) + '|' + JSON.stringify([...ui.busy].sort()) + '|' + progSig;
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
    radio.title = m.installed ? '使用此模型' : '先下载模型';
    radio.addEventListener('change', () => {
      if (m.selected) return;
      native('llm:select', { id: m.id });
    });
    head.appendChild(radio);

    const main = document.createElement('div');
    main.className = 'model-main';
    const title = document.createElement('div');
    title.className = 'model-title';
    title.appendChild(document.createTextNode(m.name));
    const b = document.createElement('span');
    if (m.installed) {
      b.className = 'badge running';
      b.textContent = '已下载';
    } else {
      b.className = 'badge missing';
      b.textContent = '未下载';
    }
    title.appendChild(b);
    if (m.selected) {
      const s = document.createElement('span');
      s.className = 'badge selected';
      s.textContent = '使用中';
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
    arrow.title = '展开 / 收起';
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
      text.textContent = `${prog.file || ''}  ${fmtBytes(prog.downloaded)} / ${fmtBytes(prog.total)}  ${pct}%  ${fmtSpeed(prog.speed)}${prog.paused ? '  · 已暂停' : ''}`;
      row.appendChild(text);
      const rowBtns = document.createElement('div');
      rowBtns.className = 'btn-row';
      rowBtns.style.marginTop = '8px';
      const pauseBtn = document.createElement('button');
      pauseBtn.type = 'button';
      pauseBtn.className = 'btn ghost';
      pauseBtn.textContent = prog.paused ? '继续' : '暂停';
      pauseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        native('llm:pause', { id: m.id });
      });
      rowBtns.appendChild(pauseBtn);
      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'btn danger';
      cancelBtn.textContent = '取消';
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
    desc.textContent = m.desc || '';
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
      dl.textContent = ui.busy.has('llm:model:' + m.id) ? '处理中…' : '下载';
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
    del.textContent = '删除';
    del.disabled = ui.busy.size > 0 || !m.installed || m.selected;
    del.title = m.selected ? '当前使用的模型，先切换再删除' : '';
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
  els.btnLlmStart.disabled = busy || !llm.installed || llm.running;
  els.btnLlmStop.disabled = busy || !llm.running;
  els.btnLlmInstall.disabled = busy;
  els.btnLlmUninstall.disabled = busy;
  els.btnLlmUseAi.disabled = busy;
  els.btnLlmInstall.textContent = busy ? '处理中…' : '安装环境';
  els.llmUrl.textContent = llm.url;
  els.llmCurrentModel.textContent = llm.modelName;
  if (llm.running && llm.healthy) {
    els.llmState.textContent = '运行中';
    els.llmState.style.color = 'var(--ok)';
  } else if (llm.running) {
    els.llmState.textContent = '启动中 / 加载模型…';
    els.llmState.style.color = 'var(--warn)';
  } else if (llm.containerState === 'missing') {
    els.llmState.textContent = llm.imageExists ? '未启动' : '未安装';
    els.llmState.style.color = '';
  } else {
    els.llmState.textContent = '已停止';
    els.llmState.style.color = '';
  }
  els.llmHint.textContent = `容器 ${llm.container} · 镜像 ${llm.image} · 模型 ${llm.modelName}${llm.modelInstalled ? '' : '（未下载）'}；当前 AI 总结接口：${ui.ai.base_url || '—'}`;
}

/* ---------- 状态更新 ---------- */

function onStats(msg) {
  ui.services = Array.isArray(msg.services) ? msg.services : [];
  ui.models = Array.isArray(msg.models) ? msg.models : [];
  ui.vad = msg.vad || null;
  ui.llm = msg.llm || null;
  ui.ai = msg.ai || {};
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
  els.aiApiKey.placeholder = ai.has_key ? '已保存（留空保持不变）' : 'sk-...';
  els.aiStatus.textContent = ai.has_key
    ? `已配置：${ai.model || ''} @ ${ai.base_url || ''}`
    : '未配置 API Key';

  if (msg.shortcut) {
    ui.shortcutInstalled = Boolean(msg.shortcut.installed);
    if (document.activeElement !== els.shortcutBinding && msg.shortcut.binding) {
      els.shortcutBinding.value = msg.shortcut.binding;
    }
    els.shortcutStatus.textContent = ui.shortcutInstalled
      ? `已注册：${msg.shortcut.binding}`
      : '未注册';
    els.btnShortcutInstall.textContent = ui.shortcutInstalled ? '更新快捷键' : '注册快捷键';
    els.btnShortcutRemove.disabled = !ui.shortcutInstalled;
  }

  renderServices();
  renderModels();
  renderLlm();

  const selectedModel = ui.models.find((m) => m.selected) || null;
  els.modelsHint.textContent = active
    ? `当前服务「${active.name}」使用模型：${selectedModel ? selectedModel.name : (active.model || '—')}。勾选其它已下载模型即可切换（服务会自动重启）`
    : '请先在「容器管理」中添加服务';
  els.vadHint.textContent = `共享组件：Silero VAD ${ui.vad && ui.vad.installed ? '已下载' : '未下载（下载任意模型时会自动下载）'}`;

  els.pill.classList.remove('running', 'starting', 'stopped');
  if (active && svc && svc.id === active.id) {
    if (svc.running && svc.healthy) {
      els.pill.classList.add('running');
      els.pillText.textContent = `运行中 · ${active.name}`;
      els.statState.textContent = '运行中';
    } else if (svc.running) {
      els.pill.classList.add('starting');
      els.pillText.textContent = `启动中 / 不健康 · ${active.name}`;
      els.statState.textContent = '启动中';
    } else if (svc.state === 'missing') {
      els.pill.classList.add('stopped');
      els.pillText.textContent = `未部署 · ${active.name}`;
      els.statState.textContent = '未部署';
    } else {
      els.pill.classList.add('stopped');
      els.pillText.textContent = `已停止 · ${active.name}`;
      els.statState.textContent = '已停止';
    }
    els.statCpu.textContent = svc.cpu || '—';
    els.statMem.textContent = svc.memUsage || '—';
    els.statModels.textContent = fmtBytes(storage.modelsBytes);
    els.statImage.textContent = fmtBytes(storage.imageBytes);
    els.statDisk.textContent = fmtBytes(storage.diskFreeBytes);
    els.serviceHint.textContent = `服务地址 ${svc.url} · 容器 ${svc.container} · 模型 ${svc.modelName || svc.model || '—'}`;
  } else {
    els.pill.classList.add('stopped');
    els.pillText.textContent = '未配置服务';
    els.statState.textContent = '—';
    els.statCpu.textContent = '—';
    els.statMem.textContent = '—';
    els.statModels.textContent = '—';
    els.statImage.textContent = '—';
    els.statDisk.textContent = '—';
    els.serviceHint.textContent = '请添加一个 ASR 服务并安装环境';
  }

  applyServiceUI();
  applyRecordingUI();
}

function onState(msg) {
  const wasRecording = ui.recording;
  ui.recording = Boolean(msg.recording);
  ui.transcribing = Boolean(msg.transcribing);

  if (ui.recording && !wasRecording) {
    els.text.value = '';
    updateCharCount();
    els.recordStatus.textContent = '正在录音并实时识别…';
    els.recordSub.textContent = '再次点击按钮停止录音，停止后自动复制完整文本';
    setTimerRunning(true);
  } else if (!ui.recording && wasRecording) {
    setTimerRunning(false);
    if (ui.transcribing) {
      els.recordStatus.textContent = '录音结束，正在转写完整音频…';
      els.recordSub.textContent = '请稍候';
    }
  }
  if (!ui.recording && !ui.transcribing) {
    els.recordStatus.textContent = '点击按钮开始录音，识别结果会实时显示在下方';
    els.recordSub.textContent = '停止录音后自动复制到剪贴板';
    setTimerRunning(false);
  }
  applyRecordingUI();
}

function onPartial(msg) {
  if (msg.paused) {
    els.recordStatus.textContent = '音频较长，实时预览已暂停（停止后仍会完整识别）';
    return;
  }
  if (typeof msg.text === 'string' && ui.recording) {
    els.text.value = msg.text;
    updateCharCount();
    els.recordStatus.textContent = msg.text ? '实时识别中…' : '正在聆听…';
  }
}

function onFinal(msg) {
  ui.transcribing = false;
  ui.recording = false;
  setTimerRunning(false);
  els.text.readOnly = false;
  if (msg.error) {
    toast(`转写失败：${msg.error}`);
    els.recordStatus.textContent = '转写失败';
  } else {
    els.text.value = msg.text || '';
    updateCharCount();
    els.recordStatus.textContent = msg.text ? '转写完成，可直接编辑' : '未识别到语音';
    els.recordSub.textContent = '停止录音后自动复制到剪贴板';
    if (msg.copied) toast('转写完成，已复制到剪贴板');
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
  els.btnUninstall.textContent = '卸载环境';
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
  els.btnUninstall.textContent = '再次点击确认卸载';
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

els.btnVadApply.addEventListener('click', () => {
  native('vad:apply', {
    threshold: els.vadThreshold.value,
    min_silence_duration: els.vadMinSilence.value,
    min_speech_duration: els.vadMinSpeech.value,
    max_speech_duration: els.vadMaxSpeech.value,
    auto_gain: els.vadAutoGain.checked,
  });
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
    toast('文本框为空，没有可总结的内容');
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
  els.btnLlmUninstall.textContent = '卸载环境';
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
  els.btnLlmUninstall.textContent = '再次点击确认卸载';
  ui.llmUninstallTimer = setTimeout(resetLlmUninstallConfirm, 4000);
});

els.btnLlmUseAi.addEventListener('click', () => {
  native('llm:use-for-ai');
});

els.btnRecord.addEventListener('click', () => {
  if (ui.transcribing) return;
  if (ui.recording) {
    native('stop-record');
  } else {
    if (!ui.serviceRunning) {
      toast('选中的 ASR 服务未启动，请先启动服务');
      return;
    }
    native('start-record');
  }
});

els.btnCopy.addEventListener('click', () => {
  const text = els.text.value;
  if (!text) {
    toast('没有可复制的文本');
    return;
  }
  native('copy', { text });
});

els.btnClear.addEventListener('click', () => {
  if (ui.recording || ui.transcribing) return;
  els.text.value = '';
  updateCharCount();
  els.text.focus();
});

els.text.addEventListener('input', updateCharCount);

document.addEventListener('DOMContentLoaded', () => {
  updateCharCount();
  applyRecordingUI();
  applyServiceUI();
  showPanel('services');
  native('ready');
});
