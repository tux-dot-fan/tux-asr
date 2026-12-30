#!/usr/bin/env -S gjs -m
// Version-drift smoke test for tux-asr.
//
// Constructs exactly the version-gated objects that asr.js depends on:
// the six GI modules, the Adw widgets (ToolbarView needs libadwaita >= 1.4)
// and a WebKitGTK 6.0 WebView. Run under xvfb-run:
//   xvfb-run -a gjs -m scripts/smoke.js
//
// The CI matrix runs this on every supported distro so a newer/older
// distro that breaks the app fails loudly by name.

import Adw from 'gi://Adw?version=1';
import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';
import GLib from 'gi://GLib';
import WebKit from 'gi://WebKit?version=6.0';
import System from 'system';

const app = new Adw.Application({ application_id: 'local.asrapp.AsrSmoke' });

app.connect('activate', () => {
  // Same object graph as the real main window: ToolbarView + HeaderBar + WindowTitle + WebView
  const win = new Adw.ApplicationWindow({ application: app, title: 'smoke' });
  const toolbar = new Adw.ToolbarView();
  const header = new Adw.HeaderBar();
  header.set_title_widget(new Adw.WindowTitle({ title: 'smoke' }));
  toolbar.add_top_bar(header);
  const webview = new WebKit.WebView();
  toolbar.set_content(webview);
  win.set_content(toolbar);
  win.present();

  // Gdk.Display must exist (needs a display server: xvfb / broadway)
  const display = Gdk.Display.get_default();
  if (!display) throw new Error('no Gdk.Display');

  print(
    `smoke ok: gjs=${System.version} gtk=${Gtk.get_major_version()}.${Gtk.get_minor_version()}.${Gtk.get_micro_version()} ` +
      `adw=${Adw.get_major_version()}.${Adw.get_minor_version()}.${Adw.get_micro_version()} ` +
      `webkit=${WebKit.get_major_version()}.${WebKit.get_minor_version()}.${WebKit.get_micro_version()} ` +
      `glib=${GLib.MAJOR_VERSION}.${GLib.MINOR_VERSION}.${GLib.MICRO_VERSION}`
  );
  GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
    app.quit();
    return GLib.SOURCE_REMOVE;
  });
});

const status = app.run([]);
System.exit(status);
