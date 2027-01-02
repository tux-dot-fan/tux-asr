# ASR Voice Input

**English** | [简体中文](README.zh-CN.md)

<p align="center">
  <img src="docs/hero.png" alt="ASR Voice Input" width="100%">
</p>

<p align="center">
  <b>Tap a shortcut, speak — and it's text.</b><br>
  An offline voice input method for the Linux desktop: a floating window records, transcribes live,
  and drops the text straight into whatever field has focus.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Platform-Linux%20%C2%B7%20GNOME%20Wayland-2ea44f" alt="platform">
  <img src="https://img.shields.io/badge/Stack-GJS%20%C2%B7%20GTK4%20%C2%B7%20WebKitGTK%206.0-5b8df5" alt="stack">
  <img src="https://img.shields.io/badge/ASR-sherpa--onnx%20%C2%B7%20SenseVoice%20%2F%20Whisper%20%2F%20Paraformer-8b5cf6" alt="models">
  <img src="https://img.shields.io/badge/Runs%20on-CPU%20%C2%B7%20no%20GPU%20needed-22c55e" alt="cpu">
  <img src="https://img.shields.io/badge/Privacy-100%25%20local%20%C2%B7%20offline-0ea5e9" alt="offline">
  <img src="https://img.shields.io/badge/UI-%E4%B8%AD%E6%96%87%20%2F%20English-ec4899" alt="i18n">
</p>

## Why use it

- 🎙 **No window switching**: hit `<Super><Alt>a` in any app, talk into the floating window, and the text lands back at your cursor (prefers committing through **tux-im** over IBus when available, otherwise clipboard + Ctrl+V via `ydotool`). Press the shortcut again to close the window.
- ⚡ **Runs comfortably on a plain CPU**: all models are int8-quantized and use 4 threads by default (`SHERPA_THREADS`) — **no GPU, no CUDA**. The whole engine is one small Docker container a few hundred MB in size, so an ordinary laptop handles it fine.
- 🔒 **Fully local**: recognition, models and AI summaries all run in a local Docker container. Works without network; your voice never leaves the machine.
- 🧠 **Swap models freely**: SenseVoiceSmall (multilingual, punctuated), Paraformer-zh (fastest), Whisper small, Zipformer zh (decoding-time hotwords) — pick one with a radio button and the service restarts automatically.
- ⚙️ **One-command setup in the UI**: build the image and download models from the panel (pause / resume / cancel supported), with live CPU, memory, model storage and free disk.
- ✨ **Handy extras**: edit the transcript before copying, one-click AI summary (OpenAI-compatible endpoint, or a local Qwen3-0.6B / 1.7B), VAD parameters adjustable in the UI.
- 🧰 **Nothing gets lost**: Cancel discards a mis-triggered dictation without injecting anything, the previous clipboard is restored after injecting, and every transcript is kept in a local History panel (copy / re-inject). A replacement dictionary fixes names and jargon.
- 🎯 **Hotwords that survive homophones**: a bare word (`长鑫存储`) in the dictionary also catches homophone spellings (`长欣存储`) via tone-less pinyin matching; with the Zipformer zh model the same list becomes decoding-time hotword biasing. Optional AI correction (your own OpenAI-compatible endpoint or the local Qwen3) polishes each transcript.
- 🌏 **Chinese / English UI**: follows the system language automatically, one-click switch in the sidebar header (see [Languages](#languages)).
- 📦 **A 197 KB native package**: GTK/WebKit come from your distro, nothing is bundled — one `.deb` covers Debian 13+ and Ubuntu 24.04+ with no per-release builds (explained under [Install](#install)).

> Architecture: the UI is local HTML/CSS/JS loaded by WebKitGTK 6.0; the logic and system integration (Docker service management, model downloads, recording, clipboard, shortcuts, text injection) is GJS.

## Screenshots

**① Overlay input (the main act)**: press `<Super><Alt>a` to pop the floating window, speak while it transcribes, press again to close and inject the text at the cursor.

<p>
  <img src="docs/screenshots/en/05-overlay.png" width="620" alt="Overlay window">
</p>

**② Main window**: three working pages — **ASR engine** (services + models + VAD in one place), **Input test** (record, ASR result + corrected result side by side, hotwords) and **AI correction** (cloud endpoint, local llama.cpp, correction toggle) — plus Shortcut/Overlay, History and Logs.

| Input test (record + ASR / corrected results + hotwords) | ASR engine (containers, models, VAD) |
|---|---|
| ![Input test](docs/screenshots/en/02-input-test.png) | ![ASR engine](docs/screenshots/en/01-engine.png) |

| AI correction (endpoint + local LLM + correction) | Shortcut / Overlay settings |
|---|---|
| ![AI correction](docs/screenshots/en/03-ai.png) | ![Shortcut](docs/screenshots/en/04-shortcut.png) |

| Chinese UI (`EN / 中文` toggle) | |
|---|---|
| ![Chinese UI — ASR engine](docs/screenshots/01-engine.png) | ![Chinese UI — AI correction](docs/screenshots/03-ai.png) |

| Dependency guide (Docker missing) | Chinese UI (same guide) |
|---|---|
| ![Dependency guide](docs/screenshots/en/07-deps.png) | ![中文依赖引导](docs/screenshots/07-deps.png) |

| Model library dialog (browse & download) | Correction model dialog (cloud) |
|---|---|
| ![Model library dialog](docs/screenshots/en/08-plugins.png) | ![Correction models](docs/screenshots/en/09-ai-models.png) |

| Correction models: Local LLM tab (models + runtime) | Chinese UI (model library) |
|---|---|
| ![Local LLM tab](docs/screenshots/en/10-ai-local-models.png) | ![模型库弹窗](docs/screenshots/08-plugins.png) |

| Downloads page (pause / resume / cancel) | Chinese UI (same page) |
|---|---|
| ![Downloads page](docs/screenshots/en/11-downloads.png) | ![下载管理](docs/screenshots/11-downloads.png) |

| Setup wizard (first item in the sidebar) | Chinese UI (same page) |
|---|---|
| ![Setup wizard](docs/screenshots/en/12-wizard.png) | ![安装向导](docs/screenshots/12-wizard.png) |

| tux-im diagnostics (when not detected) | Chinese UI (same dialog) |
|---|---|
| ![tux-im diagnostics](docs/screenshots/en/13-tuxim-diag.png) | ![tux-im 诊断](docs/screenshots/13-tuxim-diag.png) |

> Screenshots are UI mock-ups with sample data; real servers, models and numbers depend on your machine.

**History** — every transcript is stored locally and can be copied or injected again:

![History](docs/screenshots/en/06-history.png)

## Languages

The UI ships with Chinese / English copy. Language resolution order: `localStorage['asr.lang']` (set when you click the toggle in the sidebar header) → `navigator.language` (`zh*` → Chinese, anything else → English).

- Implementation: `ui/i18n.js` holds three tables — `I18N_STRINGS` (static and dynamic copy keyed by the Chinese source text, with `{x}` placeholders), `I18N_BACKEND_*` (toast messages sent by the GJS backend: exact table + regex table), `I18N_MODEL_DESC` (model descriptions overridden by id).
- Static copy is translated by `applyI18n()`, which walks DOM text nodes and `placeholder` / `title` attributes and remembers the original so switching back to Chinese restores it. Dynamic copy goes through `t('template', {x: 1})`. Switching language fires `asr-lang-change`: the current state is re-rendered from cached data immediately and the backend re-sends a fresh stats message.
- Not translated: the operation log text in the Logs panel, and user-defined service names (the built-in `默认` / `default` suffix follows the language). Adding a language means adding a code to `I18N_LANGS` and one dictionary to each of the three tables.

## UI layout (sidebar → detail pane)

### ASR engine — containers, models & VAD

The sidebar's **ASR engine** page combines what used to be separate Containers and ASR Models pages:

**Dependency check (guided setup)**
- Every refresh inspects Docker in four stages — binary present → `docker info` (daemon reachable) → permission (`permission denied` on the socket) → `docker compose version` (v2 plugin) — plus whether `ydotool` is on `PATH`
- When something is missing a banner appears at the top of the ASR engine page: what is wrong, a copyable command for your distro (Debian/Ubuntu, Fedora, Arch), and a **one-click button** that runs the fix through `pkexec` (admin password dialog): installs `docker.io`/`moby-engine`/`docker` + the compose plugin, enables the daemon, adds you to the `docker` group and grants an ACL on `/var/run/docker.sock` so it works without re-login; the command output streams into Logs
- `ydotool` is a separate, non-blocking banner ("does not affect recognition"): it checks both the binary and the running `ydotoold` socket (`$XDG_RUNTIME_DIR/.ydotool_socket`). If `ydotoold` failed because the user lacks `/dev/uinput` permission, **Fix ydotool** adds you to the `input` group, writes a `uaccess` udev rule and starts `ydotool.service`; without it transcripts only go to the clipboard
- The sidebar status pill names the problem directly (`Docker not installed` / `Docker not running` / `No Docker permission` / `Compose plugin missing`) instead of just showing the service as stopped
- On distros the app does not recognise (or without `pkexec`) the button is hidden and only the copyable manual command is shown

**Setup wizard** (first item in the sidebar): a 5-step guide — Dependencies → Speech recognition → AI correction (optional) → Shortcut & injection → Finish.
- It only **checks status and links to the existing pages**: model selection / download opens the Model library dialog, installing or starting the service jumps to the ASR Engine page, AI correction options jump to the AI correction page and its cloud / local model dialogs, shortcut & injection options jump to the Shortcut / Overlay page. Nothing is implemented twice — downloads, progress, editing and logs stay in their usual places (progress is also visible on the Downloads page).
- Every step can be revisited: the step chips are clickable, every step has Back, optional steps offer Later / Not now, and the orange dot on the sidebar item stays until you click "Finish wizard" (`config.wizard.completed`). First launch with a fresh config opens the wizard automatically; existing users keep their config and can open it any time.
- Detection covers Docker (4 stages), `pw-record`, `tux-im` (D-Bus presence), `ydotool`, installed model / running service, AI active model + auto-correct, registered shortcut, injection method and autostart; missing items show direct existing actions (install Docker / ydotool, copy manual command) or a jump button.

**Containers**
- **ASR service** card: one card with a service dropdown (multiple services with their own port / container / image / directory), start / stop / install / uninstall buttons and resource stats; "+ Add service" expands the name + port form → creates an instance under `~/.local/share/asr-app/services/<id>` (from `template/`)
- Refreshed every 2.5 s: state, health check, CPU, memory, model storage, image size, free disk
- Install environment: ensure the selected model (and shared VAD) is downloaded → build image → start; build output streams into Logs
- Uninstall environment: removes container and image; a service you added also loses its instance directory and is dropped from the list (the model library stays, managed on the same ASR engine page)
- Default service directory: `~/.local/share/asr-app/services/sherpa-asr` (override with `ASR_SERVICE_DIR`)

#### Models (model plugins)
- Models are **plugins**, not hardcoded: every model is a JSON manifest under [`plugins/`](plugins/README.md) (`plugins/index.json` is the index, `apiVersion: 1`); the app bundles a copy as the offline snapshot and also fetches the same index from GitHub (`raw.githubusercontent.com`, jsDelivr fallback)
- Each manifest lists type (`sense_voice` / `paraformer` / `whisper` / `transducer`), capabilities (`hotwords`, `punctuation`, …), per-file URL + `sizeBytes` + `minBytes` + `sha256`; downloads verify size and sha256, and re-download when it does not match
- The online catalog adds optional plugins on top of the bundled ones (`"bundled": false` in `plugins/index.json`): **Whisper tiny / base / medium**, an English **Zipformer en** transducer, and **Qwen3-4B / Qwen3-8B** GGUF for the local LLM. They are only downloaded when you install them; their manifests also live in `plugins/` and are verified with `manifestSha256`
- The ASR engine page lists **only downloaded models** (radio picks the model for the current service; Delete removes the files of a built-in model, Uninstall plugin removes a plugin + its files); **Browse / download models** opens the **Model library** dialog with **ASR models / Local LLM** tabs that list every option: built-in models not downloaded yet (badge Built-in, button Download), catalog plugins (badge Plugin, Install / Update / Uninstall) and downloaded ones (badge Downloaded, Delete). Downloading never switches the current model automatically; incompatible entries (`apiVersion != 1`) are greyed with "Needs a newer app"
- Installed plugins are registered from `~/.local/share/asr-app/plugins/<id>/plugin.json` and appear in the installed list / library with a **Plugin** badge; model files still go into the shared library below
- **Downloads page** (in the sidebar after Logs): lists every model download in progress (ASR models and local LLM GGUF, including plugin installs) with a progress bar, file, downloaded / total, percent, speed and file index; **Pause / Resume** toggles the transfer, **Cancel** aborts and cleans up the `.part` file. Downloads continue in the background while you switch pages; when nothing is downloading it explains where to start one and links to the Model library
- An optional `plugin.js` (declared in the manifest with URL + sha256, or dropped into the plugin directory) is dynamically imported with GJS `await import(fileUrl)` after checking its `apiVersion`; it may export `env(ctx)` (extra container env), `onInstall(ctx)` and `onUninstall(ctx)`. It runs inside the app without sandboxing — only install sources you trust (schema and hook API: [`plugins/README.md`](plugins/README.md))
- Bundled model library at `~/.local/share/asr-app/models/`, one subdirectory per model; shared `silero_vad.onnx`
- Model list (expand to see description, files, size, status):
  | id | name | type | size (int8) | notes |
  |---|---|---|---|---|
  | `sense-voice` | SenseVoiceSmall | sense_voice | ~239 MB | multilingual, punctuation + ITN, default |
  | `paraformer-zh` | Paraformer-zh | paraformer | ~227 MB | Chinese non-autoregressive, fast, no punctuation |
  | `paraformer-zh-small` | Paraformer-zh-small | paraformer | ~82 MB | lightweight Chinese model |
  | `whisper-small` | Whisper small | whisper | ~375 MB | multilingual, slower on CPU, Chinese by default |
  | `zipformer-zh` | Zipformer zh | transducer | ~77 MB | Chinese, no punctuation, slower; the only model with decoding-time hotwords |
- Selecting a downloaded model switches the model of the **current service**: the compose env vars are rewritten, the image is rebuilt if `template/app.py` / `Dockerfile` changed, then `docker compose up -d --force-recreate` restarts the service
- Download / delete models; a model in use by the service cannot be deleted
- Download progress shows file name, index, downloaded/total, percentage and speed
- Pause / resume / cancel while downloading: pause drops the current connection, resume uses `curl -C -`; cancel terminates the download and removes the `.part` file
- **VAD parameters** (card at the bottom of the ASR engine page, global, saved to `services.json` and applied to all containers):
  - `threshold` (0.01–0.99, default 0.5; lower = more sensitive, higher = more noise-tolerant)
  - `min_silence_duration` (seconds, default 0.4)
  - `min_speech_duration` (seconds, default 0.25)
  - `max_speech_duration` (seconds, default 20)
  - `auto_gain` (boost quiet audio toward peak, up to 8×)
  - Saving regenerates the compose file and restarts running containers; the image is rebuilt first if the service code changed
- Legacy models that lived in `services/.../models` are hard-linked into the shared library on startup (no extra disk usage)

### Input test

The **Input test** page is where you exercise the pipeline from the panel (the screenshot above shows it with the hotword card at the bottom):
- Click "Start recording": `pw-record` captures 16 kHz mono PCM
- Two result boxes side by side: **ASR result** (read-only, raw model output; live preview while recording goes here) and **Corrected result** (replacement dictionary + optional AI correction; editable, this is what gets copied / injected)
- Punctuation in the **ASR result** box comes from the ASR model itself, not from the LLM: SenseVoiceSmall and Whisper output punctuation/ITN natively, while Paraformer-zh and Zipformer do not. The LLM correction never runs on the ASR box and never adds or removes punctuation
- While recording, audio so far is sent for recognition every 1.5 s and the raw text appears live in the ASR box; click again to stop, run the full transcription and copy the final text to the clipboard (`wl-copy`)
- After stopping the text box is editable; "Copy text" copies the edited content again; live preview pauses after 45 s while the final pass still covers the whole recording
- **Replacement dictionary** (card below the editor): one rule per line — `recognised => wanted` (`->`, `→` also work, `#` comments) — or just a single word to make it a **hotword**. Rules are applied to the corrected result (the ASR box keeps the raw model output for comparison), so names and jargon come out right without a bigger model
- **Phonetic matching** (on by default, checkbox in the card): a tone-less pinyin pass rewrites homophone windows to the listed spelling — add `长鑫存储` and `长欣存储` / `长心存储` are corrected too (CJK-only entries, multi-reading characters matched leniently; turn it off in the card if you only want literal replacements)
- **Decoding-time hotwords**: pick the `Zipformer zh` model and the CJK-only entries of the same dictionary are written to `<models>/zipformer-zh/hotwords.txt` and used as sherpa-onnx hotwords (`modified_beam_search`, `modeling_unit=cjkchar`, score 1.5). The container watches the file's mtime and rebuilds the recognizer in place, so edits apply without restarting the service. Other models ignore this (sherpa-onnx only supports hotwords on transducer models)

### History
- Every final transcript is appended to `~/.local/share/asr-app/history.jsonl` (last 100 entries kept; the panel lists the newest 30)
- Each row shows time and source (Overlay / Panel) with **Copy** and **Inject** buttons; Inject runs the same clipboard + `ydotool` path as the overlay
- "Clear history" asks for a second click before wiping the file

### AI correction — endpoint, summary prompt, transcript correction, local LLM

The **AI correction** page merges the OpenAI-compatible endpoint settings, the summary prompt, the transcript-correction toggle and the local llama.cpp container:
- The page has two cards: **Current correction model** (active provider + **Change / manage models** button) and **Correction** (auto-correct toggle + summary prompt + Save). Both correction and AI Summary use the selected model; cloud and local models share one selection (only one can be active)
- Config lives in `~/.config/asr-app/ai.json` (mode 600): `{ models: [{id, name, base_url, model, api_key}], activeId: "cloud:<id>" | "local:<modelId>", prompt }`. The old flat format `{base_url, api_key, model, prompt}` is migrated automatically into one cloud entry that becomes active
- **Correction model dialog** (`Change / manage models`):
  - **Cloud models** tab: keep several OpenAI-compatible configs (name / base URL / model / API key); radio selects the active one immediately; Add / Edit opens an inline form (API key is never echoed back — leave empty to keep the current one); the active model cannot be deleted
  - **Local models** tab: all local GGUF models (built-in + plugins) with Download / Delete and radio selection, plus a runtime strip: container status, host port (editable, default 8080; container always listens on 8080 inside), Start / Stop / Install environment / Uninstall environment. Saving a port validates 1024–65535 and conflicts, rewrites the compose file and recreates the container; "Download more local models" jumps to the Model library's Local LLM tab
- Click "AI Summary" on the Input test page: the corrected-result box content is sent as the user message to
  `<API base>/chat/completions` (JSON, `temperature=0.3`), and `choices[0].message.content` is written back into the text box and copied to the clipboard
- Requests use `curl`; an empty result, non-2xx HTTP status or an `error` field surfaces the failure reason in the UI
- **Transcript correction** (card in the AI panel): when enabled, every final transcript is sent to the same endpoint with a minimal-fix prompt (only replace individual wrong characters/terms; never rewrite, never swap synonyms, never add or remove punctuation); the dictionary entries are passed as the vocabulary. A reply is discarded and the original kept (status badge explains why) when it contains an explanation/refusal, is empty, or changes the text too much — length change >50% or edit distance > max(4, ~20% of the text). Failures fall back to the uncorrected text. Adds 0.5–2 s when on
- Local models run through the `llama.cpp` container (`ghcr.io/ggml-org/llama.cpp:server`, `http://127.0.0.1:<port>/v1`); selecting a local model as the correction model also makes the container load it (recreated when running) and checks that the model is downloaded and the container is running before calling the endpoint
- **Local LLM models are plugins too** (`kind: "llm-model"` in the same `plugins/index.json`, single GGUF file with size + sha256): they are listed in the Model library's Local LLM tab and in the Correction model dialog's Local models tab (badge Plugin for installed ones); the active local model cannot be deleted or uninstalled

### Shortcut / Overlay
- Registers a command in GNOME custom shortcuts (`gsettings`, default `<Super><Alt>a`) running `overlay-toggle.sh`
- On key press: show a borderless overlay (unfocusable, page swallows keys), start recording and show the transcript; press again (or click ✕): stop → final transcription → hide overlay → inject the final text (see "Text injection & tux-im" below)
- Without `ydotool` (and without tux-im) it degrades to "Copied to clipboard, press Ctrl+V" plus a notification
- Pressing the shortcut when the app is not running launches it (`ASR_START_OVERLAY=1`): the cold-start path probes `/health` and starts recording **before** the overlay is drawn, so the first words are not lost
- The overlay has **Cancel** (discard the recording/transcript, inject nothing) next to ✕ (close and inject); after injecting, the previous clipboard content is restored about 0.6 s later (toggle in this panel, `inject.restoreClipboard`)

#### Text injection & tux-im integration (optional)

`inject.method` (config `services.json`, also selectable in the Shortcut / Overlay panel) controls how the final text reaches the focused field:

- `auto` (default): if **tux-im** is running, active as the current IBus engine and has a focused input context, the text is committed directly through IBus (`fan.tux.im.v1` → `CommitText`), so the clipboard is not touched and no synthetic Ctrl+V is needed. In every other case it falls back to the legacy path (`wl-copy` + `ydotool` Ctrl+V, restoring the previous clipboard).
- `ibus`: only try tux-im; on failure just copy to the clipboard and notify (no `ydotool`).
- `clipboard`: legacy `wl-copy` + `ydotool` path only.

tux-im project: [github.com/tux-dot-fan/tux-im](https://github.com/tux-dot-fan/tux-im). Full spec: [`docs/tux-im-protocol-v1.md`](docs/tux-im-protocol-v1.md). When tux-im is not detected, a **Diagnose** button (Shortcut / Overlay card and wizard step 1) opens a checklist dialog: session bus, `fan.tux.im` name owner, IBus daemon, current IBus engine, tux-im IBus component files, running `ibus-engine-tux-im` process, interface presence and `GetStatus` — each with pass / fail / warning and details, a plain-language conclusion (e.g. component installed but no D-Bus name, or engine running but protocol v1 not implemented), a hint with the manual `gdbus` command, and **Copy results** for bug reports. Naming follows the reverse-DNS namespace of `tux.fan`: app IDs and session bus names are `fan.tux.asr` / `fan.tux.im`, with objects under `/fan/tux/...` (tux-asr's own control object is `/fan/tux/asr/Control` on interface `fan.tux.asr.Control`). Protocol v1 (session D-Bus): bus name `fan.tux.im`, object `/fan/tux/im`, interface `fan.tux.im.v1` with `GetStatus() -> a{sv}` (`api_version`, `enabled`, `has_focus`, `engine`, `capabilities`) and `CommitText(s) -> b`. tux-asr watches the bus name via `Gio.bus_watch_name` (no process wake-up), then calls `GetStatus` (200 ms timeout) and `CommitText` (500 ms timeout). Either project works standalone: if tux-im is absent, old or returns false, tux-asr silently falls back; tux-im never depends on tux-asr. Logs record which path was taken (`injected via tux-im (IBus)` or the fallback reason).
- Closing the main window only hides it: the app stays in the background so the shortcut keeps working. **Quit** in the sidebar exits for real
- **Start at login** toggle writes `~/.config/autostart/fan.tux.asr.desktop`, launching with `--hidden` (no window at login, shortcut ready immediately)

### Logs
- Model downloads, environment install/uninstall, model switches, build output, etc.

## Repository layout

```
asr/
├── asr.js               # GJS entry: main window/overlay, WebKit bridge, service/model management, shortcut, injection
├── launch.sh            # launcher wrapper (logs environment and output)
├── install.sh           # install / uninstall the desktop entry (resolves the real path at install time)
├── overlay-toggle.sh    # command invoked by the global shortcut: D-Bus toggle, launch app if not running
├── plugins/             # model plugins: index.json + <id>.json manifests (bundled + catalog) + README (schema / hooks)
├── template/            # ASR runtime template
│   ├── app.py           # FastAPI + sherpa-onnx server (sense_voice / paraformer / whisper)
│   └── Dockerfile
├── ui/
│   ├── index.html       # main window (sidebar + detail panes)
│   ├── style.css
│   ├── app.js
│   ├── overlay.html     # overlay window
│   ├── overlay.css
│   ├── i18n.js          # languages (中文 / English): tables + t() + static-copy translation
│   └── overlay.js
├── asr.svg              # app icon
├── asr.desktop          # desktop entry (source checkout, uses %k)
├── LICENSE              # GPL-3.0-or-later
├── debian/              # .deb packaging (debhelper, Architecture: all)
├── rpm/tux-asr.spec     # .rpm packaging (Fedora / openSUSE)
├── PKGBUILD             # Arch package
├── packaging/           # files shared by all packages (launcher wrapper, .desktop)
├── scripts/             # check-versions.sh, smoke.js, gen-plugins.py (used by CI / to regenerate manifests)
├── .github/workflows/   # CI: version check, .deb/.rpm/pkg.tar.zst, distro smoke matrix, release
├── docs/screenshots/    # Chinese screenshots (README.zh-CN.md)
├── docs/screenshots/en/ # English screenshots (this README)
├── docs/hero.png        # hero image for this README
├── docs/hero-zh.png     # hero image for README.zh-CN.md
├── README.md            # English (this file)
└── README.zh-CN.md      # 简体中文
```

## Install

Prebuilt packages for every release (built by CI, no compiling): **.deb**, **.rpm**, **Arch package** and a plain tarball.

```bash
# Debian 13+ / Ubuntu 24.04+ / Mint 22 / Pop!_OS
sudo apt install ./tux-asr_1.7.0-1_all.deb

# Fedora 39+ / openSUSE
sudo dnf install ./tux-asr-1.7.0-1.fc44.noarch.rpm

# Arch Linux
sudo pacman -U tux-asr-1.7.0-1-any.pkg.tar.zst

# Any other distro / no root
tar -xzf tux-asr-1.7.0.tar.gz && cd tux-asr-1.7.0 && ./launch.sh
```

The package installs `/usr/bin/tux-asr`, the payload in `/usr/lib/tux-asr` and the app-menu entry; after installing, open **ASR Voice Input** from the menu.

**Upgrading while it runs is safe and needs no manual restart**: the maintainer scripts (deb `postinst`, rpm `%post`, pacman `post_install`/`post_upgrade`) stop the instance that is still executing the old code and relaunch the new version in the background (`--hidden`, via `systemd-run --user`) so the global shortcut keeps working. Removing the package (`prerm` / `%preun` / `pre_remove`) stops the daemon too. If the background relaunch is not possible (no systemd user session), the script prints a hint to start the app once from the menu.

- **Depends**: `gjs` (≥ 1.72), GTK 4, WebKitGTK 6.0, libadwaita (≥ 1.4), `pw-record`, `wl-copy`, `curl`, `notify-send`. The package manager installs these for you.
- **Recommends**: Docker (runs the ASR engine and the local LLM) and `ydotool` (fallback text injection with Ctrl+V; optional if you use tux-im). apt / dnf install Recommends by default; without Docker the UI still starts but the recognition service cannot run (clicking "Install environment" logs that `/usr/bin/docker` is missing) — install it yourself (`sudo apt install docker.io`, on Fedora `sudo dnf install moby-engine`) and make sure your user can talk to the daemon (`sudo usermod -aG docker $USER`, then log in again; `docker info` must work without sudo). Without `ydotool` the app degrades to clipboard-only copy.
- **Minimum baseline**: Debian 13, Ubuntu 24.04, Fedora 39, current Arch. The single gate is `Adw.ToolbarView` → libadwaita 1.4; older releases such as Debian 12 (libadwaita 1.2) or Ubuntu 22.04 (no WebKitGTK 6.0) are not supported.
- Every push to `main` builds all packages and smoke-tests the real app on `ubuntu:24.04`, `debian:trixie`, `fedora:latest` and `archlinux:latest`, so a distro that drifts fails CI by name. A `v*` tag publishes the packages to this repo's Releases.
- The Docker image and the ASR models are **not** in the package: the UI builds the image and downloads the model on first use (CPU only, no GPU needed).

### Why the ~197 KB package is an advantage

The `.deb` is **197 KB** (`tux-asr_1.7.0-1_all.deb`), the `.rpm` 201 KB, the Arch package 194 KB. Not because it is crippled — because it bundles **nothing**:

- GTK 4, WebKitGTK 6.0, libadwaita, GJS, PipeWire, `curl`, `notify-send` are declared as `Depends` and installed **from your distro**, already matching the desktop session you are running. The app can never ship a second GTK or WebKit that fights with the system one.
- The ASR engine (sherpa-onnx) lives in a Docker image and the models (80–375 MB each) are downloaded on demand when you press *Install environment*.
- It is architecture-independent (`Architecture: all` / `BuildArch: noarch` / `arch=any`): the **same file** works on x86_64 and aarch64.

What that buys you:

1. **One file per distro family, not per release.** `tux-asr_1.7.0-1_all.deb` is the *only* Ubuntu/Debian package — there is no "24.04 build" vs "26.04 build" to pick. `apt` resolves the correct GTK/WebKit/libadwaita builds from your archive (we only pin `gjs >= 1.72` and `libadwaita >= 1.4`, the two APIs we actually need), so the same download installs on Debian 13, Debian 14, Ubuntu 24.04, Ubuntu 26.04, Mint 22 or Pop!_OS.
2. **No bundled runtime, no security lag.** When your distro patches WebKitGTK for a CVE, this app picks the fix up automatically. A bundled copy (AppImage/Flatpak) would keep shipping the old WebKit for months.
3. **Install, upgrade and remove in milliseconds** — no 200–300 MB download for users who already run a GNOME desktop, and if something is missing `apt` / `dnf` / `pacman` tells you the exact package name up front instead of the app failing at startup.
4. **Easy to audit and verify:** `dpkg-deb -c` lists 20 small files, the whole payload is plain text (JS/HTML/CSS) plus two template files, and every release publishes `SHA256SUMS`.
5. **You never wonder which version to download.** Pick the line for your distro (deb / rpm / Arch), install it, and the package manager handles the rest. The one thing to check is the baseline: the distro must ship gjs ≥ 1.72, GTK 4, WebKitGTK 6.0 and libadwaita ≥ 1.4 — that is Debian 13+, Ubuntu 24.04+, Fedora 39+, current Arch, and CI smoke-tests exactly those four on every push.

Bundling the desktop stack instead (AppImage / Flatpak) would be 150–300 MB, would still have to punch holes for `docker.sock`, `/dev/uinput` and PipeWire, and would go stale between releases — a bad trade for a 197 KB app.

## Run from source

```bash
git clone git@github.com:tux-dot-fan/tux-asr.git
cd tux-asr
./launch.sh        # or ./asr.js / gjs -m asr.js
```

Every path is derived from the script / repository location (`readlink -f "$0"`, `import.meta.url`),
so the repo runs from anywhere — no hard-coded absolute paths.

Dependencies (already present on the author's machine): `gjs`, `gir1.2-adw-1`, `gir1.2-webkit-6.0`, `gir1.2-gtk-4.0`,
`pw-record` (pipewire-bin), `curl`, `docker`, `wl-copy`, `ydotool` (with `ydotoold` running),
`gsettings`, `notify-send`.

## Install to the app menu (source checkout)

```bash
./install.sh              # installs ~/.local/share/applications/asr.desktop
./install.sh --uninstall  # removes it
```

`install.sh` resolves the real repository path at install time and writes it into the installed `.desktop`
(`Exec` / `Path`) and icon. The in-repo `asr.desktop` derives the script directory from `%k` (its own path),
so double-clicking it inside the repo also works.

## Logs and config

- `~/.cache/asr-app/launch.log`: environment and stdout/stderr for each launcher invocation
- `~/.cache/asr-app/asr-app.log`: app startup, activation, overlay, injection and model/service operations
- `~/.config/asr-app/services.json`: service list, current service, per-service model, VAD params, shortcut
- `~/.config/asr-app/ai.json`: AI summary endpoint and prompt (mode 600)
- `~/.local/share/asr-app/history.jsonl`: transcript history (100 entries)
- `~/.config/autostart/fan.tux.asr.desktop`: written by the autostart toggle
- Debug: `gtk-launch asr` simulates the desktop entry; `ASR_AUTOTEST` injects a JS snippet

## Environment variables (optional)

| variable | default | meaning |
|---|---|---|
| `ASR_SERVICE_DIR` | `~/.local/share/asr-app/services/sherpa-asr` | directory of the built-in (default) service |
| `ASR_SERVICE_URL` | `http://127.0.0.1:8100` | URL of the default service |
| `ASR_CONTAINER` / `ASR_IMAGE` | `sherpa-asr` / `sherpa-asr:local` | container / image name of the default service |
| `ASR_DOCKER` | `/usr/bin/docker` | path to the docker executable |
| `ASR_RECORDER` | `pw-record` | recorder command (replaceable for debugging) |
| `ASR_DISABLE_INJECT` | empty | set to `1` to only use the clipboard, no Ctrl+V |
| `ASR_START_OVERLAY` | empty | set to `1` to show the overlay right after startup |
| `ASR_AUTOTEST` | empty | debug: JS snippet injected after the main page loads |

Server-side (`template/app.py`) env vars generated into the compose file:
`ASR_MODEL_TYPE`, `ASR_MODEL_FILE`, `ASR_TOKENS_FILE`, `ASR_ENCODER_FILE`, `ASR_DECODER_FILE`,
`ASR_LANGUAGE`, `ASR_VAD_FILE`, `ASR_VAD_THRESHOLD`, `ASR_VAD_MIN_SILENCE`, `ASR_VAD_MIN_SPEECH`,
`ASR_VAD_MAX_SPEECH`, `ASR_AUTO_GAIN`, `SHERPA_THREADS` (default 4).

## Notes and limitations

- Live preview re-recognizes "everything recorded so far" roughly every 1.5–3 s — it is not word-by-word streaming; the final pass after stopping is authoritative.
- Switching models restarts the current service, which is briefly unavailable.
- `paraformer` models produce no punctuation; `whisper` defaults to Chinese; `sense_voice` is multilingual with punctuation.
- On GNOME Wayland, Mutter does not implement wlr-layer-shell (so `gtk4-layer-shell` cannot help). The overlay therefore runs as a small separate GTK3 + WebKit2 helper in an **X11 notification window via XWayland** (`_NET_WM_WINDOW_TYPE_NOTIFICATION`, `accept_focus=false`, no taskbar, keep-above): it is clickable and stays above normal windows, but never becomes the active window, so keyboard and IBus input-method focus stay in your text field. Requires XWayland (`xwayland` package) and `gir1.2-gtk-3.0` / `gir1.2-webkit2-4.1`. On compositors with layer-shell (KDE, wlroots) or when XWayland is unavailable, it falls back to an in-process GTK4 window using layer-shell when supported (otherwise a normal window that may steal focus; the Shortcut / Overlay page warns in that case).
- Text injection depends on `ydotool` (`ydotoold` running and `/dev/uinput` accessible to the user).
- On the author's machine `docker` is aliased to `podman` in zsh; the app always calls `/usr/bin/docker`.
- Closing the window hides the app (background daemon behaviour); use the sidebar **Quit** item to stop it.
- Clipboard restore reads the clipboard text (up to 200k chars) with `wl-paste` before injecting and writes it back afterwards; if the clipboard holds an image or huge content it is left untouched.
