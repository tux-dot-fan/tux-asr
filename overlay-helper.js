#!/usr/bin/env -S gjs
// tux-asr 浮窗辅助进程（GTK3 + WebKit2 4.1，运行在 XWayland/X11 上）
//
// 为什么单独一个进程：GNOME/Mutter 的 Wayland 会话不支持 wlr-layer-shell，
// 普通 Gtk4 窗口（哪怕 focusable=false）弹出时仍会被合成器激活，把键盘和
// IBus 输入法焦点从原来的输入框抢走。X11 的 _NET_WM_WINDOW_TYPE_NOTIFICATION
// + accept_focus=false 窗口在 GNOME Wayland (XWayland) 下不会成为 active window，
// 键盘/输入法焦点留在原窗口；鼠标点击按钮仍然正常。
//
// 与主进程（GJS/GTK4）通过 stdin/stdout 的行分隔 JSON 通信：
//   主进程 -> helper: {"kind":"control","action":"show"|"hide"|"quit"}
//                     {"kind":"ui","msg":{...}}            // 会话里发给浮窗页面的消息
//   helper -> 主进程: {"kind":"ui","msg":{...}}           // overlay.js 通过 native() 发出的消息
//                     {"kind":"log","line":"..."}
//
// 用法: GDK_BACKEND=x11 gjs overlay-helper.js <overlay.html 的 file:// URI>

imports.gi.versions.Gdk = '3.0';
imports.gi.versions.Gtk = '3.0';
imports.gi.versions.WebKit2 = '4.1';

const Gdk = imports.gi.Gdk;
const Gtk = imports.gi.Gtk;
const WebKit2 = imports.gi.WebKit2;
const GLib = imports.gi.GLib;
const Gio = imports.gi.Gio;

let UnixInputStreamCtor = null;
try {
  // GJS 1.90+ 用 GioUnix.InputStream，直接访问 Gio.UnixInputStream 会打印迁移警告
  const GioUnix = imports.gi.GioUnix;
  if (GioUnix && GioUnix.InputStream) UnixInputStreamCtor = GioUnix.InputStream;
} catch (e) {
  /* old gjs */
}
if (!UnixInputStreamCtor) UnixInputStreamCtor = Gio.UnixInputStream;

const WIDTH = 480;
const HEIGHT = 230;
const TOP_MARGIN = 48;

const OUT = GLib.IOChannel.unix_new(1);
function send(obj) {
  try {
    OUT.write_chars(JSON.stringify(obj) + '\n', -1);
    OUT.flush();
  } catch (e) {
    /* stdout closed: parent is gone; quit below */
  }
}

function log(line) {
  send({ kind: 'log', line: String(line) });
}

const overlayUri = ARGV[0] || '';
if (!overlayUri) {
  log('missing overlay URI argument');
  imports.system.exit(2);
}

Gtk.init(null);

const win = new Gtk.Window({ type: Gtk.WindowType.TOPLEVEL });
win.set_decorated(false);
win.set_resizable(false);
win.set_default_size(WIDTH, HEIGHT);
// 关键：X11 notification 窗口 + 不接受焦点 -> GNOME Wayland (XWayland) 不会激活它
win.set_type_hint(Gdk.WindowTypeHint.NOTIFICATION);
win.set_accept_focus(false);
win.set_skip_taskbar_hint(true);
win.set_skip_pager_hint(true);
win.set_keep_above(true);
win.set_title('ASR 语音输入');
win.connect('delete-event', () => {
  win.hide();
  return true;
});

const webview = new WebKit2.WebView();
webview.set_size_request(WIDTH, HEIGHT);
const ucm = webview.get_user_content_manager();
ucm.register_script_message_handler('native');
ucm.connect('script-message-received::native', (manager, value) => {
  let raw = '';
  try {
    if (value && typeof value.to_string === 'function') raw = value.to_string();
    else if (value && typeof value.get_js_value === 'function') raw = value.get_js_value().to_string();
    else raw = String(value);
  } catch (e) {
    log('script message read error: ' + (e.message || e));
    return;
  }
  let msg = null;
  try {
    msg = JSON.parse(raw);
  } catch (e) {
    log('script message json error: ' + (e.message || e));
    return;
  }
  send({ kind: 'ui', msg });
});

win.add(webview);
win.connect('destroy', () => {
  try { Gtk.main_quit(); } catch (e) { /* ignore */ }
});

function placeWindow() {
  if (GLib.getenv('ASR_OVERLAY_OFFSCREEN') === '1') {
    win.move(-10000, -10000);
    return;
  }
  try {
    const screen = win.get_screen();
    const geo = screen.get_monitor_geometry(screen.get_primary_monitor());
    const x = Math.round(geo.x + (geo.width - WIDTH) / 2);
    const y = geo.y + TOP_MARGIN;
    win.move(x, y);
  } catch (e) {
    /* keep default placement */
  }
}

function showWindow() {
  win.show_all();
  placeWindow();
  // 再等布局完成调整一次（X11 window manager 可能在 map 时重排）
  GLib.timeout_add(GLib.PRIORITY_DEFAULT, 60, () => {
    placeWindow();
    return false;
  });
}

function evaluateInPage(msg) {
  const json = JSON.stringify(msg).replace(/</g, '\\u003c');
  const script = `window.__asrNative && window.__asrNative(${json});`;
  try {
    webview.evaluate_javascript(script, -1, null, null, null, (v, res) => {
      try {
        v.evaluate_javascript_finish(res);
      } catch (e) {
        /* page might be loading */
      }
    });
  } catch (e) {
    log('evaluate error: ' + (e.message || e));
  }
}

// 先加载页面但窗口保持隐藏，直到主进程发送 show
webview.load_uri(overlayUri);

const stdin = new Gio.DataInputStream({
  base_stream: new UnixInputStreamCtor({ fd: 0, close_fd: false }),
});
function readNextLine() {
  stdin.read_line_async(GLib.PRIORITY_DEFAULT, null, (s, res) => {
    try {
      const [line] = s.read_line_finish_utf8(res);
      if (line === null || line === undefined) {
        // 主进程关闭了 stdin：退出
        win.destroy();
        return;
      }
      const text = line.trim();
      if (!text) {
        readNextLine();
        return;
      }
      let msg = null;
      try {
        msg = JSON.parse(text);
      } catch (e) {
        log('stdin json error: ' + (e.message || e));
        readNextLine();
        return;
      }
      if (msg.kind === 'ui' && msg.msg) {
        evaluateInPage(msg.msg);
      } else if (msg.kind === 'control') {
        if (msg.action === 'show') showWindow();
        else if (msg.action === 'hide') win.hide();
        else if (msg.action === 'quit') {
          win.destroy();
          return;
        }
      }
      readNextLine();
    } catch (e) {
      log('stdin read error: ' + (e.message || e));
    }
  });
}
readNextLine();

Gtk.main();
