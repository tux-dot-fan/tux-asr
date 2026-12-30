'use strict';

const $ = (id) => document.getElementById(id);

const els = {
  close: $('ov-close'),
  record: $('ov-record'),
  label: $('ov-record-label'),
  status: $('ov-status'),
  dot: $('ov-dot'),
  text: $('ov-text'),
  hint: $('ov-hint'),
};

const ui = {
  recording: false,
  transcribing: false,
  serviceRunning: false,
  binding: '',
  finalText: null,
  error: '',
};

function native(type, payload = {}) {
  try {
    window.webkit?.messageHandlers?.native?.postMessage(JSON.stringify({ type, ...payload }));
  } catch (e) {
    console.error('native bridge error', e);
  }
}

function apply() {
  els.record.classList.toggle('recording', ui.recording);
  els.dot.classList.toggle('recording', ui.recording);
  els.label.textContent = ui.recording ? '停止录音' : ui.transcribing ? '识别中…' : '开始录音';
  els.record.disabled = ui.transcribing || (!ui.recording && !ui.serviceRunning);

  if (ui.recording) els.status.textContent = '正在录音并实时识别…';
  else if (ui.transcribing) els.status.textContent = '正在转写完整音频…';
  else if (!ui.serviceRunning) els.status.textContent = 'ASR 服务未启动';
  else if (ui.error) els.status.textContent = `转写失败：${ui.error}`;
  else if (ui.finalText !== null) {
    els.status.textContent = ui.finalText ? '转写完成，再按快捷键关闭并注入' : '未识别到语音';
  } else els.status.textContent = '点击按钮开始录音';

  els.hint.textContent = ui.binding
    ? `再按一次 ${ui.binding}：关闭并注入文本`
    : '再按一次快捷键：关闭并注入文本';
}

window.__asrNative = (msg) => {
  if (!msg || typeof msg !== 'object') return;
  switch (msg.type) {
    case 'state':
      ui.recording = Boolean(msg.recording);
      ui.transcribing = Boolean(msg.transcribing);
      ui.serviceRunning = Boolean(msg.serviceRunning);
      if (typeof msg.text === 'string') {
        ui.finalText = msg.text || null;
        if (!ui.recording && !ui.transcribing) els.text.value = msg.text || '';
        if (ui.recording && !msg.text) els.text.value = '';
      }
      ui.error = '';
      apply();
      break;
    case 'partial':
      if (msg.paused) {
        els.status.textContent = '音频较长，实时预览已暂停';
        return;
      }
      if (typeof msg.text === 'string') {
        els.text.value = msg.text;
        if (ui.recording) els.status.textContent = msg.text ? '实时识别中…' : '正在聆听…';
      }
      break;
    case 'final':
      ui.recording = false;
      ui.transcribing = false;
      ui.error = msg.error || '';
      ui.finalText = msg.error ? null : (msg.text || '');
      els.text.value = msg.text || '';
      apply();
      break;
    case 'shortcut':
      ui.binding = msg.binding || '';
      apply();
      break;
    case 'toast':
      if (msg.text) els.status.textContent = msg.text;
      break;
    default:
      break;
  }
};

els.record.addEventListener('click', () => {
  if (ui.transcribing) return;
  if (ui.recording) {
    native('stop-record');
  } else if (ui.serviceRunning) {
    native('start-record');
  }
});

els.close.addEventListener('click', () => native('overlay-close'));

// overlay 不响应键盘事件
document.addEventListener('keydown', (e) => {
  e.preventDefault();
  e.stopPropagation();
}, true);
document.addEventListener('keypress', (e) => {
  e.preventDefault();
  e.stopPropagation();
}, true);
document.addEventListener('keyup', (e) => {
  e.preventDefault();
  e.stopPropagation();
}, true);

document.addEventListener('DOMContentLoaded', () => {
  apply();
  native('ready');
});
