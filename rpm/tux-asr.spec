Name:           tux-asr
Version:        1.7.0
Release:        1%{?dist}
Summary:        Offline voice input method for Linux desktops (GJS + GTK4 + WebKitGTK)
License:        GPL-3.0-or-later
URL:            https://github.com/tux-dot-fan/tux-asr
Source0:        %{name}-%{version}.tar.gz
BuildArch:      noarch

Requires:       gjs
Requires:       gtk4
Requires:       webkitgtk6.0
Requires:       gtk3
Requires:       webkit2gtk4.1
Requires:       libadwaita
Requires:       pipewire-utils
Requires:       wl-clipboard
Requires:       curl
Requires:       libnotify

# Docker runs the sherpa-onnx engine and ydotool injects the transcript;
# both are optional (the app falls back to clipboard-only and can be run
# with a remote ASR endpoint), and their package names differ across repos.
Recommends:     docker
Recommends:     moby-engine
Recommends:     ydotool

%description
Press a global shortcut in any application, speak into the floating
overlay, and the recognised text is injected at the cursor (clipboard
plus a Ctrl+V sent through ydotool).

The main window manages a local sherpa-onnx ASR engine running in a
Docker container: pick between SenseVoiceSmall, Paraformer-zh and
Whisper small, download models with pause/resume, tune VAD parameters
and start or stop the service. Recognition never leaves the machine;
the interface covers an AI summary endpoint (OpenAI-compatible or a
local LLM) as well.

Built with GJS, GTK 4 and WebKitGTK 6.0 (libadwaita 1.4+ required).

%prep
%autosetup

%build
# Scripts + web UI only: nothing to compile.

%install
install -d %{buildroot}%{_bindir}
install -d %{buildroot}%{_libexecdir}/tux-asr/ui
install -d %{buildroot}%{_libexecdir}/tux-asr/template
install -d %{buildroot}%{_datadir}/applications
install -d %{buildroot}%{_datadir}/icons/hicolor/scalable/apps

install -m 755 launch.sh overlay-toggle.sh packaging/stop-running-instance.sh %{buildroot}%{_libexecdir}/tux-asr/
install -m 644 asr.js overlay-helper.js %{buildroot}%{_libexecdir}/tux-asr/
install -m 644 ui/* %{buildroot}%{_libexecdir}/tux-asr/ui/
install -d %{buildroot}%{_libexecdir}/tux-asr/plugins
install -m 644 plugins/*.json %{buildroot}%{_libexecdir}/tux-asr/plugins/
install -m 644 template/app.py template/Dockerfile %{buildroot}%{_libexecdir}/tux-asr/template/
install -m 755 packaging/bin/tux-asr %{buildroot}%{_bindir}/tux-asr
install -m 644 packaging/fan.tux.asr.desktop %{buildroot}%{_datadir}/applications/
install -m 644 asr.svg %{buildroot}%{_datadir}/icons/hicolor/scalable/apps/

%post
if [ -x %{_libexecdir}/tux-asr/stop-running-instance.sh ]; then
  %{_libexecdir}/tux-asr/stop-running-instance.sh %{_libexecdir}/tux-asr || :
fi

%preun
if [ "$1" -eq 0 ] && [ -x %{_libexecdir}/tux-asr/stop-running-instance.sh ]; then
  %{_libexecdir}/tux-asr/stop-running-instance.sh --no-relaunch %{_libexecdir}/tux-asr || :
fi

%files
%{_bindir}/tux-asr
%{_libexecdir}/tux-asr
%{_datadir}/applications/fan.tux.asr.desktop
%{_datadir}/icons/hicolor/scalable/apps/asr.svg
%license LICENSE
%doc README.md README.zh-CN.md

%changelog
* Wed Dec 30 2026 tux.fan <664543912@qq.com> - 0.1.0-1
- Initial packaged release
