# ASR 语音输入法（GJS + GTK4 + WebKitGTK）

一个本地离线的**语音输入法**：在任何应用里按全局快捷键（默认 `<Super><Alt>a`）弹出浮窗说话，
识别结果自动注入当前获得焦点的输入框（写入剪贴板 + `ydotool` 发 Ctrl+V），不用切窗口、不联网。

配套的主从式界面（左侧导航：容器管理 / ASR 模型 / 语音输入 / AI 总结 / 本地 LLM / 快捷键·Overlay / 日志）
负责管理本机的 sherpa-onnx 识别服务与模型（跑在 Docker 容器里），也支持在面板里直接录音转写、编辑文本、AI 总结。

界面用 WebKitGTK 6.0 加载本地 HTML/CSS/JS，逻辑与系统交互（Docker 服务管理、模型下载、录音、剪贴板、快捷键、文本注入）由 GJS 完成。

## 界面预览

| 容器管理（选中服务状态 / 资源占用） | ASR 模型（下载进度 + VAD 参数） |
|---|---|
| ![容器管理](docs/screenshots/01-containers.png) | ![ASR 模型](docs/screenshots/02-models.png) |

| 语音输入（录音中实时识别） | 快捷键 / Overlay |
|---|---|
| ![语音输入](docs/screenshots/03-voice-input.png) | ![快捷键](docs/screenshots/04-shortcut.png) |

| AI 总结（OpenAI 兼容接口） | Overlay 浮窗（`<Super><Alt>a` 唤出） |
|---|---|
| ![AI 总结](docs/screenshots/06-ai.png) | ![Overlay 浮窗](docs/screenshots/05-overlay.png) |

> 截图为界面示意（示例数据），实际显示的服务器、模型与统计数据取决于本机状态。

## 界面结构（左侧导航 → 右侧详情）

### 容器管理
- 服务列表：可配置多个 ASR 服务（独立端口 / 容器 / 镜像 / 目录），点选切换当前服务
- 添加服务：填名称 + 端口 → 在 `~/.local/share/asr-app/services/<id>` 生成实例（模板来自 `template/`）
- 启动 / 停止选中服务；每 2.5 秒刷新：状态、健康检查、CPU、内存、模型存储、镜像占用、磁盘剩余
- 安装环境：确保选中模型（及共享 VAD）已下载 → 构建镜像 → 启动，构建输出实时显示在日志
- 卸载环境：删除容器和镜像；添加的服务还会删实例目录并从列表移除（模型库保留，在「ASR 模型」中管理）
- 默认服务实例目录 `~/.local/share/asr-app/services/sherpa-asr`（可用 `ASR_SERVICE_DIR` 覆盖）

### ASR 模型
- 模型库目录 `~/.local/share/asr-app/models/`，每个模型一个子目录；共享 `silero_vad.onnx`
- 模型列表（可展开/收起查看描述、文件、大小、状态）：
  | id | 名称 | 类型 | 大小(int8) | 说明 |
  |---|---|---|---|---|
  | `sense-voice` | SenseVoiceSmall | sense_voice | ~239MB | 多语种、带标点与 ITN，默认 |
  | `paraformer-zh` | Paraformer-zh | paraformer | ~227MB | 中文非自回归、速度快、无标点 |
  | `paraformer-zh-small` | Paraformer-zh-small | paraformer | ~82MB | 中文轻量版 |
  | `whisper-small` | Whisper small | whisper | ~375MB | 多语种，CPU 较慢，默认中文 |
- 勾选（radio）已下载的模型即切换**当前服务**使用的模型：写入 compose 环境变量，
  若服务代码（`template/app.py`/`Dockerfile`）有变化会先重新构建，然后 `docker compose up -d --force-recreate` 重启服务
- 下载 / 删除模型；被服务使用的模型不允许删除
- 下载时显示进度条（文件名、文件序号、已下载/总量、百分比、速度）
- 下载中可以「暂停 / 继续 / 取消」：暂停会中断当前连接，继续时用 `curl -C -` 断点续传；
  取消会终止下载并删除对应的 `.part` 文件
- **VAD 参数**（模型页底部的卡片，全局设置，保存到 `services.json` 并应用到所有容器）：
  - 阈值 `threshold`（0.01~0.99，默认 0.5；调低更敏感，调高更抗噪）
  - 最短静音 `min_silence_duration`（秒，默认 0.4）
  - 最短语音 `min_speech_duration`（秒，默认 0.25）
  - 最长语音段 `max_speech_duration`（秒，默认 20）
  - 自动增益 `auto_gain`（小声时按峰值自动放大，最大 8 倍）
  - 保存后重新生成 compose 并重启运行中的容器；服务代码有变化时会先重新构建镜像
- 旧版放在 `services/.../models` 的模型会在启动时用硬链接迁移到共享模型库（不额外占空间）

### 语音输入
- 点击「开始录音」：`pw-record` 录制 16kHz 单声道 PCM
- 录音中每 1.5 秒把已录音频送去识别，文本实时上屏；再次点击停止做完整识别，文本自动复制到剪贴板（`wl-copy`）
- 停止后文本框可编辑，「复制文本」再次复制编辑后的内容；超过 45 秒暂停实时预览，最终仍完整识别

### AI 总结
- 配置页（保存在 `~/.config/asr-app/ai.json`，权限 600）：
  - API 地址（OpenAI 兼容，默认 `https://api.deepseek.com/v1`）
  - 模型名（默认 `deepseek-chat`）
  - API Key（保存后不在页面回显，留空表示保持不变）
  - 总结提示词（作为 system 消息）
- 在「语音输入」页点击「AI 总结」按钮：把文本框内容作为 user 消息发送到
  `<API 地址>/chat/completions`（JSON，`temperature=0.3`），把返回的
  `choices[0].message.content` 写入文本框并自动复制到剪贴板，可继续编辑或再次复制
- 请求用 `curl` 发送，结果为空、HTTP 非 2xx 或返回 `error` 时会在页面提示失败原因

### 快捷键 / Overlay
- 在 GNOME 自定义快捷键中注册一条命令（`gsettings`，默认 `<Super><Alt>a`），命令为 `overlay-toggle.sh`
- 按快捷键：显示无边框浮窗（不可聚焦、页面拦截键盘），自动开始录音并显示识别结果；
  再按一次（或点 ✕）：停止录音 → 最终转写 → 隐藏浮窗 → `wl-copy` 写剪贴板 → `ydotool` 发 Ctrl+V 注入之前的输入框
- `ydotool` 不可用时退化为「已复制到剪贴板，请按 Ctrl+V」并弹通知
- 应用没在运行时按快捷键会启动应用（`ASR_START_OVERLAY=1`）并直接显示浮窗

### 日志
- 模型下载、环境安装/卸载、模型切换、构建输出等

## 目录结构

```
asr/
├── asr.js               # GJS 入口：主窗口/overlay、WebKit 桥接、服务/模型管理、快捷键、注入
├── launch.sh            # 桌面入口包装脚本（记录启动环境与输出）
├── install.sh           # 安装 / 卸载桌面入口（安装时解析真实路径）
├── overlay-toggle.sh    # 全局快捷键调用的命令：D-Bus 切换 overlay，未运行则启动应用
├── template/            # ASR 运行环境模板
│   ├── app.py           # FastAPI + sherpa-onnx 服务端（支持 sense_voice / paraformer / whisper）
│   └── Dockerfile
├── ui/
│   ├── index.html       # 主界面（左侧导航 + 右侧面板）
│   ├── style.css
│   ├── app.js
│   ├── overlay.html     # 浮窗界面
│   ├── overlay.css
│   └── overlay.js
├── asr.svg              # 应用图标
├── asr.desktop          # 桌面入口
├── docs/screenshots/    # README 用的界面截图
└── README.md
```

## 运行

```bash
git clone git@github.com:tux-dot-fan/tux-asr.git
cd tux-asr
./launch.sh        # 或 ./asr.js / gjs -m asr.js
```

所有路径都按脚本 / 仓库自身所在目录推导（`readlink -f "$0"`、`import.meta.url`），
仓库放在任何位置都能直接跑，没有写死的绝对路径。

依赖（本机已具备）：`gjs`、`gir1.2-adw-1`、`gir1.2-webkit-6.0`、`gir1.2-gtk-4.0`、
`pw-record`（pipewire-bin）、`curl`、`docker`、`wl-copy`、`ydotool`（ydotoold 守护进程）、
`gsettings`、`notify-send`。

## 安装到应用菜单

```bash
./install.sh              # 安装到应用菜单（~/.local/share/applications/asr.desktop）
./install.sh --uninstall  # 卸载
```

`install.sh` 在安装时解析出仓库的真实路径，写进安装后的 `.desktop`（`Exec` / `Path`）与图标。
仓库里的 `asr.desktop` 直接用 `%k`（桌面文件自身路径）推导脚本目录，所以在仓库里双击也能启动。

## 日志与配置

- `~/.cache/asr-app/launch.log`：桌面入口每次被调用时的环境与 stdout/stderr
- `~/.cache/asr-app/asr-app.log`：应用自身的启动、激活、overlay、注入、模型/服务操作记录
- `~/.config/asr-app/services.json`：服务列表、当前服务、每个服务的模型、VAD 参数、快捷键配置
- `~/.config/asr-app/ai.json`：AI 总结接口与提示词（权限 600）
- 调试：`gtk-launch asr` 模拟桌面入口；`ASR_AUTOTEST` 注入 JS 片段

## 环境变量（可选）

| 变量 | 默认 | 说明 |
|---|---|---|
| `ASR_SERVICE_DIR` | `~/.local/share/asr-app/services/sherpa-asr` | 默认（内置）服务的目录 |
| `ASR_SERVICE_URL` | `http://127.0.0.1:8100` | 默认服务的地址 |
| `ASR_CONTAINER` / `ASR_IMAGE` | `sherpa-asr` / `sherpa-asr:local` | 默认服务的容器名 / 镜像名 |
| `ASR_DOCKER` | `/usr/bin/docker` | docker 可执行文件路径 |
| `ASR_RECORDER` | `pw-record` | 录音程序（调试可替换） |
| `ASR_DISABLE_INJECT` | 空 | 设为 `1` 时只用剪贴板、不发送 Ctrl+V |
| `ASR_START_OVERLAY` | 空 | 设为 `1` 时启动后直接显示 overlay |
| `ASR_AUTOTEST` | 空 | 调试用：主页面加载后注入执行的 JS 片段 |

服务端（`template/app.py`）读取的环境变量由应用生成进 compose：
`ASR_MODEL_TYPE`、`ASR_MODEL_FILE`、`ASR_TOKENS_FILE`、`ASR_ENCODER_FILE`、`ASR_DECODER_FILE`、
`ASR_LANGUAGE`、`ASR_VAD_FILE`、`ASR_VAD_THRESHOLD`、`ASR_VAD_MIN_SILENCE`、`ASR_VAD_MIN_SPEECH`、
`ASR_VAD_MAX_SPEECH`、`ASR_AUTO_GAIN`、`SHERPA_THREADS`。

## 说明与限制

- 实时预览是对「目前已录音频」重复识别，约 1.5～3 秒刷新一次，不是逐字流式；最终结果以停止后的完整识别为准。
- 切换模型会重启当前服务，期间短暂不可用。
- `paraformer` 系列输出不带标点；`whisper` 默认中文识别；`sense_voice` 多语种带标点。
- Overlay 在 GNOME Wayland 下没有 layer-shell 可用，是「无边框普通窗口 + 不可聚焦 + 页面拦截键盘」。
- 文本注入依赖 `ydotool`（需要 `ydotoold` 在运行且用户可访问 `/dev/uinput`）。
- 本机 `docker` 在 zsh 里被 alias 成了 `podman`，应用内部固定调用 `/usr/bin/docker`。
