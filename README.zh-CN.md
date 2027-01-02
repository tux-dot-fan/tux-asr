# ASR 语音输入法

**简体中文** | [English](README.md)

<p align="center">
  <img src="docs/hero-zh.png" alt="ASR 语音输入法" width="100%">
</p>

<p align="center">
  <b>按一下快捷键，说话即成文字。</b><br>
  本地离线的 Linux 桌面语音输入法 —— 浮窗录音、实时转写，识别完自动插入当前输入框。
</p>

<p align="center">
  <img src="https://img.shields.io/badge/%E5%B9%B3%E5%8F%B0-Linux%20%C2%B7%20GNOME%20Wayland-2ea44f" alt="platform">
  <img src="https://img.shields.io/badge/%E6%8A%80%E6%9C%AF%E6%A0%88-GJS%20%C2%B7%20GTK4%20%C2%B7%20WebKitGTK%206.0-5b8df5" alt="stack">
  <img src="https://img.shields.io/badge/%E8%AF%86%E5%88%AB-sherpa--onnx%20%C2%B7%20SenseVoice%20%2F%20Whisper%20%2F%20Paraformer-8b5cf6" alt="models">
  <img src="https://img.shields.io/badge/%E7%95%8C%E9%9D%A2-%E4%B8%AD%E6%96%87%20%2F%20English-ec4899" alt="i18n">
  <img src="https://img.shields.io/badge/%E7%A6%BB%E7%BA%BF%E8%BF%90%E8%A1%8C-%E6%95%B0%E6%8D%AE%E4%B8%8D%E5%87%BA%E6%9C%AC%E6%9C%BA-0ea5e9" alt="offline">
</p>

## 为什么用它

- 🎙 **不用切窗口**：在任何应用里按 `<Super><Alt>a` 弹出浮窗说话，识别完自动写回光标处（有 tux-im 时优先通过 IBus 直接提交，否则写入剪贴板 + `ydotool` 发 Ctrl+V），再按一次快捷键关闭浮窗。
- ⚡ **普通 CPU 就能轻松跑**：模型都是 int8 量化版，默认 4 线程（`SHERPA_THREADS`），**不需要显卡 / CUDA**，一个几百 MB 的小容器即可，老笔记本也流畅。
- 🔒 **完全本地**：识别、模型、AI 总结都跑在本机 Docker 容器里，断网可用，语音不出门。
- 🧠 **模型随你换**：SenseVoiceSmall（多语种、带标点）、Paraformer-zh（最快）、Whisper small、Zipformer zh（解码期热词），勾选即切换，服务自动重启。
- ⚙️ **一条命令装好环境**：界面里一键构建镜像、下载模型（支持暂停 / 续传 / 取消），随时看到 CPU、内存、模型存储、磁盘剩余。
- ✨ **顺手的能力**：转写文本可编辑再复制、一键 AI 总结（OpenAI 兼容接口，也可用本地 Qwen3-0.6B / 1.7B），VAD 参数界面可调。
- 🧰 **不会丢内容**：浮窗有「取消」按钮，误按快捷键可以整次丢弃、不注入任何文本；注入后自动还回你原来的剪贴板；每次转写都会进本地「历史」，可重新复制或注入；「替换词典」用来纠正人名和术语。
- 🎯 **热词不怕同音字**：词典里只写一个词（如 `长鑫存储`），近音匹配会把同音写法（`长欣存储`）也改过来；换成 Zipformer zh 模型时同一份词表还会作为解码期热词生效；可选「智能纠错」用你自己的接口或本地 Qwen3 对每次转写做最小修正。
- 🌏 **中文 / English 双语界面**：跟随系统语言自动选择，品牌区右侧一键切换（见[多语言](#多语言)）。
- 📦 **约 197 KB 的原生包**：GTK/WebKit 用发行版自带的、什么都不捆，一个 `.deb` 覆盖 Debian 13+ 与 Ubuntu 24.04+，不用按系统版本挑包（详见[安装](#安装)）。

> 架构：界面由 WebKitGTK 6.0 加载本地 HTML/CSS/JS，逻辑与系统交互（Docker 服务管理、模型下载、录音、剪贴板、快捷键、文本注入）由 GJS 完成。

## 界面预览

**① 浮窗输入（主角）**：按下 `<Super><Alt>a` 弹出浮窗，边说话边转写，再按一次关闭并把文本注入光标处。

<p>
  <img src="docs/screenshots/05-overlay.png" width="620" alt="Overlay 浮窗">
</p>

**② 主界面**：三个工作页 —— **ASR 引擎**（容器 + 模型 + VAD 合在一页）、**输入测试**（面板录音、ASR 结果 + 校正结果双栏、热词测试）、**AI 校正**（云端接口、本地 llama.cpp、智能纠错开关），外加快捷键 / Overlay、历史、日志。

| 输入测试（录音 + ASR / 校正结果 + 热词） | ASR 引擎（容器、模型、VAD） |
|---|---|
| ![输入测试](docs/screenshots/02-input-test.png) | ![ASR 引擎](docs/screenshots/01-engine.png) |

| AI 校正（接口 + 本地 LLM + 纠错） | 快捷键 / Overlay 设置 |
|---|---|
| ![AI 校正](docs/screenshots/03-ai.png) | ![快捷键](docs/screenshots/04-shortcut.png) |

| 英文界面（`EN / 中文` 一键切换） | |
|---|---|
| ![English UI — ASR engine](docs/screenshots/en/01-engine.png) | ![English UI — AI correction](docs/screenshots/en/03-ai.png) |

| 依赖引导（缺 Docker 时） | 英文界面（同款引导） |
|---|---|
| ![依赖引导](docs/screenshots/07-deps.png) | ![Dependency guide](docs/screenshots/en/07-deps.png) |

| 模型库弹窗（浏览 + 下载） | 校对模型弹窗（云端模型） |
|---|---|
| ![模型库弹窗](docs/screenshots/08-plugins.png) | ![校对模型](docs/screenshots/09-ai-models.png) |

| 校对模型 · 本地模型（模型 + 运行环境） | 英文界面（模型库） |
|---|---|
| ![本地模型](docs/screenshots/10-ai-local-models.png) | ![Model library](docs/screenshots/en/08-plugins.png) |

| 下载管理（暂停 / 继续 / 取消） | 英文界面（同页） |
|---|---|
| ![下载管理](docs/screenshots/11-downloads.png) | ![Downloads page](docs/screenshots/en/11-downloads.png) |

| 安装向导（侧栏第一项） | 英文界面（同页） |
|---|---|
| ![安装向导](docs/screenshots/12-wizard.png) | ![Setup wizard](docs/screenshots/en/12-wizard.png) |

| tux-im 诊断（未检测到时） | 英文界面（同弹窗） |
|---|---|
| ![tux-im 诊断](docs/screenshots/13-tuxim-diag.png) | ![tux-im diagnostics](docs/screenshots/en/13-tuxim-diag.png) |

> 截图为界面示意（示例数据），实际显示的服务器、模型与统计数据取决于本机状态。

**历史** —— 每次转写都存在本地，可重新复制或注入：

![历史记录](docs/screenshots/06-history.png)

## 多语言

界面内置中文 / English 两套文案，语言优先级：`localStorage['asr.lang']`（用户在品牌区右侧按钮里选过）→ `navigator.language`（`zh*` 用中文，其它用英文）。

- 实现：`ui/i18n.js` 里三张表 —— `I18N_STRINGS`（静态 + 动态文案，键为中文原文，支持 `{x}` 占位）、`I18N_BACKEND_*`（后端 GJS 发来的 toast 文案：精确表 + 正则表）、`I18N_MODEL_DESC`（模型描述按 id 覆盖）。
- 静态文案用 `applyI18n()` 扫描 DOM 文本节点与 `placeholder` / `title` 属性替换，并记住原文，切回中文能还原；动态文案在页面脚本里走 `t('模板', {x: 1})`；切换语言时 `asr-lang-change` 事件触发整体重绘并用缓存的数据立即刷新，同时通知后端补发一份最新状态。
- 不翻译的部分：`日志` 面板里的操作日志、用户自定义的服务名（内置默认名里的「（默认）」会按语言替换）。新增语言只需在 `I18N_LANGS` 加语言码、在三张表里补一份字典。

## 界面结构（左侧导航 → 右侧详情）

### ASR 引擎 —— 容器、模型与 VAD

侧栏的 **ASR 引擎** 页把原来的「容器管理」和「ASR 模型」两页合在了一起：

**依赖检查（引导安装）**
- 每次刷新都会检查 Docker 的四步：可执行文件是否存在 → `docker info`（daemon 能否连上）→ 权限（socket 报 `permission denied`）→ `docker compose version`（v2 插件），以及 `ydotool` 是否在 `PATH` 里
- 缺东西时在 ASR 引擎页顶部弹出提示卡：说明哪里不对、给出对应发行版（Debian/Ubuntu、Fedora、Arch）可复制的命令，并有**一键按钮**走 `pkexec` 弹管理员密码窗口自动修复：安装 `docker.io`/`moby-engine`/`docker` 与 compose 插件、启动 daemon、把当前用户加入 `docker` 组并给 `/var/run/docker.sock` 临时 ACL（立即生效，免重新登录），命令输出实时写到「日志」页
- `ydotool` 单独用一条不阻塞的提示卡（标注「不影响识别」）：同时检查可执行文件和运行中的 `ydotoold` socket（`$XDG_RUNTIME_DIR/.ydotool_socket`）。如果 `ydotoold` 因缺少 `/dev/uinput` 权限启动失败，「修复 ydotool」会把当前用户加入 `input` 组、写入 `uaccess` udev 规则并启动 `ydotool.service`；不可用时识别结果只会复制到剪贴板
- 侧栏底部状态胶囊直接写原因（未安装 Docker / Docker 未运行 / 无 Docker 权限 / 缺少 Compose 插件），而不是只显示服务已停止
- 不认识的发行版（或没有 `pkexec`）会隐藏一键按钮，只保留可复制的命令

**安装向导**（侧栏第一项）：五步引导 —— 基础依赖 → 语音识别 → AI 校正（可选）→ 快捷键与注入 → 完成。
- 向导只做**状态检查 + 跳转**，不重复实现任何界面：选模型 / 下载打开模型库弹窗，安装或启动服务跳到「ASR 引擎」页，AI 校正跳到「AI 校正」页及其云端 / 本地模型弹窗，快捷键与注入跳到「快捷键 / Overlay」页；下载进度、编辑、日志都留在原处（进度也会同步显示在下载管理页）。
- 每一步都能回头：步骤条可点击、每一步都有「上一步」，可选步骤有「稍后再说 / 暂不启用」；侧栏橙色小圆点会保留到点「完成向导」为止（写入 `config.wizard.completed`）。全新配置首次启动默认打开向导，已有配置不受影响，随时可从侧栏进入。
- 检测覆盖：Docker（四阶段）、`pw-record`、`tux-im`（D-Bus 在线状态）、`ydotool`、已安装模型 / 服务是否运行、AI 当前模型与自动纠错、快捷键是否注册、注入方式、开机自启；缺失项直接给现有操作（安装 Docker / ydotool、复制手动命令）或跳转按钮。

**容器**
- **ASR 服务** 卡：一张卡里放下拉选择服务（可配置多个 ASR 服务，独立端口 / 容器 / 镜像 / 目录）、启动 / 停止 / 安装环境 / 卸载环境按钮和资源统计；点「＋ 添加服务」展开名称 + 端口表单 → 在 `~/.local/share/asr-app/services/<id>` 生成实例（模板来自 `template/`）
- 每 2.5 秒刷新：状态、健康检查、CPU、内存、模型存储、镜像占用、磁盘剩余
- 安装环境：确保选中模型（及共享 VAD）已下载 → 构建镜像 → 启动，构建输出实时显示在日志
- 卸载环境：删除容器和镜像；添加的服务还会删实例目录并从列表移除（模型库保留，在同一页「ASR 引擎」里管理）
- 默认服务实例目录 `~/.local/share/asr-app/services/sherpa-asr`（可用 `ASR_SERVICE_DIR` 覆盖）

#### 模型（模型插件）
- 模型不再是写死在代码里的：每个模型都是 [`plugins/`](plugins/README.md) 下的一份 JSON 清单（`plugins/index.json` 是目录，`apiVersion: 1`）；安装包里带一份离线快照，应用还会从 GitHub 拉同一份目录（`raw.githubusercontent.com`，失败回退 jsDelivr）
- 清单写明类型（`sense_voice` / `paraformer` / `whisper` / `transducer`）、能力标注（`hotwords`、`punctuation` 等）、每个文件的 URL + `sizeBytes` + `minBytes` + `sha256`；下载会校验大小与 sha256，不匹配删除重下
- 在线目录在内置模型之外提供可选插件（`plugins/index.json` 里 `"bundled": false`）：**Whisper tiny / base / medium**、英文 **Zipformer en** transducer、以及本地 LLM 的 **Qwen3-4B / Qwen3-8B** GGUF；只有你点安装时才会下载，清单同样在 `plugins/` 里并用 `manifestSha256` 校验
- ASR 引擎页只列**已下载的模型**（单选切换当前服务使用的模型；内置模型点「删除」只删文件，插件点「卸载插件」连清单一起删）；「浏览 / 下载模型」打开 **模型库弹窗**，分 **ASR 模型 / 本地 LLM** 两个标签页，列出全部可选项：还没下载的内置模型（标「内置」，按钮「下载」）、目录插件（标「插件」，安装 / 更新 / 卸载）、已下载的（标「已下载」，可删除）。下载完成后不会自动切换当前模型；API 版本不兼容的条目（`apiVersion != 1`）会灰掉并标注「需要更新应用」
- 已装插件登记在 `~/.local/share/asr-app/plugins/<id>/plugin.json`，在已安装列表 / 模型库里带「插件」标签；模型文件仍下载到共享模型库
- **下载管理页**（侧栏「日志」后面）：列出所有正在进行的下载（ASR 模型、本地 LLM GGUF，含插件安装），显示进度条、文件、已下载 / 总大小、百分比、速度和当前是第几个文件；**暂停 / 继续**切换传输，**取消**中止并清理 `.part` 文件。切换页面时下载在后台继续；没有下载时给出空状态说明和「打开模型库」按钮
- 可选的 `plugin.js`（清单里声明 URL + sha256，或直接放进插件目录）会按 `apiVersion` 校验后用 GJS 的 `await import(fileUrl)` 动态加载，可导出 `env(ctx)`（额外容器环境变量）、`onInstall(ctx)`、`onUninstall(ctx)`；脚本在应用内运行、没有沙箱——只装你信任的来源（格式与钩子 API 见 [`plugins/README.md`](plugins/README.md)）
- 模型库目录 `~/.local/share/asr-app/models/`，每个模型一个子目录；共享 `silero_vad.onnx`
- 模型列表（可展开/收起查看描述、文件、大小、状态）：
  | id | 名称 | 类型 | 大小(int8) | 说明 |
  |---|---|---|---|---|
  | `sense-voice` | SenseVoiceSmall | sense_voice | ~239MB | 多语种、带标点与 ITN，默认 |
  | `paraformer-zh` | Paraformer-zh | paraformer | ~227MB | 中文非自回归、速度快、无标点 |
  | `paraformer-zh-small` | Paraformer-zh-small | paraformer | ~82MB | 中文轻量版 |
  | `whisper-small` | Whisper small | whisper | ~375MB | 多语种，CPU 较慢，默认中文 |
  | `zipformer-zh` | Zipformer zh | transducer | ~73MB | 中文、无标点、较慢；唯一支持解码期热词的模型 |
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

### 输入测试

**输入测试** 页用来在面板里走通整条链路（上方截图里页面底部就是热词卡片）：
- 点击「开始录音」：`pw-record` 录制 16kHz 单声道 PCM
- 两个并排文本框：**ASR 结果**（只读，模型原始输出；录音中的实时预览显示在这里）和 **校正结果**（替换词典 + 可选 AI 纠错；可编辑，复制 / 注入用这里的文本）
- **ASR 结果框里的标点是 ASR 模型自己输出的，不是大模型加的**：SenseVoiceSmall 和 Whisper 原生带标点/ITN，Paraformer-zh 和 Zipformer 不带；AI 纠错只在「校正结果」框生效，也不会增删标点
- 录音中每 1.5 秒把已录音频送去识别，原始文本实时上屏到 ASR 结果框；再次点击停止做完整识别，校正后的文本自动复制到剪贴板（`wl-copy`）
- 停止后文本框可编辑，「复制文本」再次复制编辑后的内容；超过 45 秒暂停实时预览，最终仍完整识别
- **替换词典**（文本框下方的卡片）：每行一条 `识别结果 => 想要的内容`（`->`、`→` 也可以，`#` 开头是注释），或**只写一个词当热词**；作用于校正结果（ASR 结果框保留模型原始输出便于对比）
- **近音匹配**（默认开，卡片里可关）：按无声调拼音把同音片段改成词表里的写法 —— 写上 `长鑫存储`，识别成 `长欣存储`／`长心存储` 也会被纠正（只对纯汉字词条生效，多音字按可能的读音宽松匹配）
- **解码期热词**：切到 `Zipformer zh` 模型后，词典里的纯汉字词条会写入 `<models>/zipformer-zh/hotwords.txt` 并作为 sherpa-onnx 热词使用（`modified_beam_search`、`modeling_unit=cjkchar`、score 1.5）；容器按文件 mtime 原地重建 recognizer，改完词典即时生效、不用重启服务。其它模型不支持（sherpa-onnx 只有 transducer 模型支持热词）

### 历史
- 每次最终转写追加到 `~/.local/share/asr-app/history.jsonl`（保留最近 100 条；面板列出最新 30 条）
- 每条显示时间和来源（浮窗 / 面板），带「复制」和「注入」按钮；注入走和浮窗相同的剪贴板 + `ydotool` 路径
- 「清空历史」需要点第二次确认才会清空

### AI 校正 —— 接口、总结提示词、转写纠错、本地 LLM

**AI 校正** 页把 OpenAI 兼容接口设置、总结提示词、转写智能纠错开关和本地 llama.cpp 容器合在了一起：
- 页面只有两张卡：**当前校对模型**（显示选中的模型 +「更换 / 管理模型」按钮）和 **校对功能**（自动纠错开关 + 总结提示词 + 保存）。纠错和 AI 总结都用选中的模型；云端和本地共用同一个选择，只能勾选一个
- 配置保存在 `~/.config/asr-app/ai.json`（权限 600）：`{ models: [{id, name, base_url, model, api_key}], activeId: "cloud:<id>" | "local:<modelId>", prompt }`；旧格式 `{base_url, api_key, model, prompt}` 会自动迁移成一条云端模型并设为当前
- **校对模型弹窗**（「更换 / 管理模型」）：
  - **云端模型** 标签页：可保存多条 OpenAI 兼容配置（名称 / Base URL / 模型名 / API Key），单选立即切换当前模型；「添加云端模型」/「编辑」展开内联表单（API Key 不回显，留空保持原值）；当前使用的模型不能删除
  - **本地模型** 标签页：列出全部本地 GGUF 模型（内置 + 插件），可下载 / 删除 / 单选切换；底部是运行环境条：容器状态、本机端口（默认 8080，容器内固定 8080，可改并保存）、启动 / 停止 / 安装环境 / 卸载环境；保存端口会校验 1024–65535 和冲突、重写 compose 并在已安装时重建容器；「下载更多本地模型」跳到模型库的本地 LLM 标签页
- 在「输入测试」页点击「AI 总结」按钮：把「校正结果」框内容作为 user 消息发送到
  `<API 地址>/chat/completions`（JSON，`temperature=0.3`），把返回的
  `choices[0].message.content` 写入文本框并自动复制到剪贴板，可继续编辑或再次复制
- 请求用 `curl` 发送，结果为空、HTTP 非 2xx 或返回 `error` 时会在页面提示失败原因
- **转写智能纠错**（AI 面板里的卡片）：打开后每次最终转写都会按最小修正提示词发给同一接口（只替换个别错字/术语，不改写、不换近义词、不增删标点）；词典词条作为词汇表一起给模型。回复是说明/拒绝、为空、或改动过大（长度变化 >50% 或编辑距离 > max(4, 原文约 20%)）时直接丢弃并保留原文，状态标签会标明原因；失败时同样保留原文。开启后每次多等 0.5–2 秒
- 本地模型用 `llama.cpp` 容器（`ghcr.io/ggml-org/llama.cpp:server`，`http://127.0.0.1:<端口>/v1`）运行；把某个本地模型选为校对模型时，容器会切换加载它（运行中会重建）；调用前会检查模型已下载、容器在运行，否则给出明确错误提示
- **本地 LLM 模型同样插件化**（同一份 `plugins/index.json` 里的 `kind: "llm-model"`，单个 GGUF 文件带大小 + sha256）：在模型库的本地 LLM 标签页和校对模型弹窗的本地模型标签页里列出（已装插件带「插件」标签）；当前选中的本地模型不能删除 / 卸载

### 快捷键 / Overlay
- 在 GNOME 自定义快捷键中注册一条命令（`gsettings`，默认 `<Super><Alt>a`），命令为 `overlay-toggle.sh`
- 按快捷键：显示无边框浮窗（不可聚焦、页面拦截键盘），自动开始录音并显示识别结果；
  再按一次（或点 ✕）：停止录音 → 最终转写 → 隐藏浮窗 → 注入最终文本（见下方「文本注入与 tux-im 集成」）
- `ydotool`（且没有 tux-im）不可用时退化为「已复制到剪贴板，请按 Ctrl+V」并弹通知
- 应用没在运行时按快捷键会启动应用（`ASR_START_OVERLAY=1`）：冷启动会先探测 `/health` 并**先开始录音再画浮窗**，开头那几秒不会丢
- 浮窗有**取消**按钮（丢弃本次录音/转写，不注入任何文本）和 ✕（关闭并注入）；注入后约 0.6 秒自动还回你原来的剪贴板（本面板可关，配置项 `inject.restoreClipboard`）

#### 文本注入与 tux-im 集成（可选）

`inject.method`（配置项在 `services.json`，也可在「快捷键 / Overlay」面板里选）控制最终文本怎么进焦点输入框：

- `auto`（默认）：如果 **tux-im** 在运行、是当前激活的 IBus 引擎且有获得焦点的输入上下文，就直接通过 IBus 提交（`fan.tux.im.v1` → `CommitText`），不碰剪贴板、不用模拟 Ctrl+V；其他任何情况都回退旧路径（`wl-copy` + `ydotool` 发 Ctrl+V，并恢复原剪贴板）。
- `ibus`：只尝试 tux-im；失败时只复制到剪贴板并提示，不调用 `ydotool`。
- `clipboard`：只走旧的 `wl-copy` + `ydotool` 路径。

tux-im 项目：[github.com/tux-dot-fan/tux-im](https://github.com/tux-dot-fan/tux-im)。完整协议见 [`docs/tux-im-protocol-v1.md`](docs/tux-im-protocol-v1.md)。未检测到 tux-im 时，快捷键卡片和安装向导第 1 步会显示「**诊断**」按钮，弹出一份检查清单：Session bus 连接、`fan.tux.im` 服务名拥有者、IBus 守护进程、当前 IBus 输入法、tux-im 的 IBus 组件文件、运行中的 `ibus-engine-tux-im` 进程、接口是否存在以及 `GetStatus` 调用；每项给出通过 / 失败 / 注意与细节，并给出通俗结论（例如组件已安装但没有 D-Bus 服务名，或引擎在跑但未实现协议 v1）、手动 `gdbus` 验证命令和「复制结果」按钮，方便反馈问题。命名使用 `tux.fan` 的倒排域名空间：应用 ID 和 session bus 服务名是 `fan.tux.asr` / `fan.tux.im`，对象路径在 `/fan/tux/...` 下（tux-asr 自己的控制对象是 `/fan/tux/asr/Control`，接口 `fan.tux.asr.Control`）。协议 v1（session D-Bus）：服务名 `fan.tux.im`，对象 `/fan/tux/im`，接口 `fan.tux.im.v1`，方法 `GetStatus() -> a{sv}`（`api_version`、`enabled`、`has_focus`、`engine`、`capabilities`）和 `CommitText(s) -> b`。tux-asr 用 `Gio.bus_watch_name` 监听服务名（不唤醒进程），提交时调 `GetStatus`（超时 200ms）和 `CommitText`（超时 500ms）。两个项目互不依赖：tux-im 不在、版本旧或返回 false 时 tux-asr 静默回退；tux-im 也不依赖 tux-asr。日志会记录实际走的路径（`injected via tux-im (IBus)` 或回退原因）。
- 关闭主窗口只是隐藏：应用继续在后台运行，快捷键照常可用；侧栏的**退出**才会真正退出
- **开机自动启动**开关会写入 `~/.config/autostart/fan.tux.asr.desktop`，以 `--hidden` 启动（登录后不弹窗，快捷键立即生效）

### 日志
- 模型下载、环境安装/卸载、模型切换、构建输出等

## 目录结构

```
asr/
├── asr.js               # GJS 入口：主窗口/overlay、WebKit 桥接、服务/模型管理、快捷键、注入
├── launch.sh            # 桌面入口包装脚本（记录启动环境与输出）
├── install.sh           # 安装 / 卸载桌面入口（安装时解析真实路径）
├── overlay-toggle.sh    # 全局快捷键调用的命令：D-Bus 切换 overlay，未运行则启动应用
├── plugins/             # 模型插件：index.json + <id>.json 清单（内置 + 目录插件）+ README（格式 / 钩子说明）
├── template/            # ASR 运行环境模板
│   ├── app.py           # FastAPI + sherpa-onnx 服务端（支持 sense_voice / paraformer / whisper）
│   └── Dockerfile
├── ui/
│   ├── index.html       # 主界面（左侧导航 + 右侧面板）
│   ├── style.css
│   ├── app.js
│   ├── overlay.html     # 浮窗界面
│   ├── overlay.css
│   ├── i18n.js          # 多语言（中文 / English）：文案表 + t() + 静态文案替换
│   └── overlay.js
├── asr.svg              # 应用图标
├── asr.desktop          # 桌面入口（源码方式，用 %k 自定位）
├── LICENSE              # GPL-3.0-or-later
├── debian/              # .deb 打包（debhelper，Architecture: all）
├── rpm/tux-asr.spec     # .rpm 打包（Fedora / openSUSE）
├── PKGBUILD             # Arch 包
├── packaging/           # 三种包共用的文件（启动包装、.desktop）
├── scripts/             # check-versions.sh、smoke.js、gen-plugins.py（CI / 重新生成清单）
├── .github/workflows/   # CI：版本校验、三种包构建、发行版冒烟矩阵、发 Release
├── docs/screenshots/    # 中文界面截图（README 用）
├── docs/screenshots/en/ # 英文界面截图
├── docs/hero.png        # README（English）顶部 hero 图
├── docs/hero-zh.png     # 本文件顶部 hero 图
├── README.md            # English
└── README.zh-CN.md      # 简体中文（本文件）
```

## 安装

每个 Release 都有 CI 打好的包（不用自己编译）：**.deb**、**.rpm**、**Arch 包**，外加一个纯 tarball。

```bash
# Debian 13+ / Ubuntu 24.04+ / Mint 22 / Pop!_OS
sudo apt install ./tux-asr_1.7.0-1_all.deb

# Fedora 39+ / openSUSE
sudo dnf install ./tux-asr-1.7.0-1.fc44.noarch.rpm

# Arch Linux
sudo pacman -U tux-asr-1.7.0-1-any.pkg.tar.zst

# 其它发行版 / 不想用 root
tar -xzf tux-asr-1.7.0.tar.gz && cd tux-asr-1.7.0 && ./launch.sh
```

包装的是 `/usr/bin/tux-asr`、`/usr/lib/tux-asr` 里的主体和菜单入口；装完后从应用菜单打开 **ASR 语音输入法**。

**运行中直接升级也是安全的，不需要手动重启**：维护脚本（deb `postinst`、rpm `%post`、pacman `post_install`/`post_upgrade`）会先停掉还在跑旧代码的实例，再以 `--hidden` 后台启动新版本（`systemd-run --user`），全局快捷键保持可用。卸载时（`prerm` / `%preun` / `pre_remove`）也会停掉后台进程。如果后台重启起不来（没有 systemd 用户会话），脚本会打印提示：从菜单启动一次即可。

- **Depends**：`gjs`（≥ 1.72）、GTK 4、WebKitGTK 6.0、libadwaita（≥ 1.4）、`pw-record`、`wl-copy`、`curl`、`notify-send`，包管理器会自动装。
- **Recommends**：Docker（跑识别引擎和本地 LLM）和 `ydotool`（回退用的 Ctrl+V 注入；用 tux-im 时可不装）。apt / dnf 默认会装 Recommends；没有 Docker 时界面仍能启动，但识别服务跑不起来（点「安装环境」会在日志里报找不到 `/usr/bin/docker`），需要自己装：`sudo apt install docker.io`（Fedora：`sudo dnf install moby-engine`），并让当前用户能访问 daemon：`sudo usermod -aG docker $USER` 后重新登录（或确保 `docker info` 不用 sudo 能通）。缺 `ydotool` 则退化为只写剪贴板。
- **最低版本**：Debian 13、Ubuntu 24.04、Fedora 39、当前 Arch。唯一卡点是 `Adw.ToolbarView` 需要 libadwaita 1.4；更老的系统（Debian 12 的 libadwaita 1.2、没有 WebKitGTK 6.0 的 Ubuntu 22.04）不支持。
- 每次推 `main` 都会构建三种包，并在 `ubuntu:24.04`、`debian:trixie`、`fedora:latest`、`archlinux:latest` 容器里跑真实应用的冒烟测试；哪个发行版漂移了 CI 直接红并按名字报出来。打 `v*` tag 才会把包发到 Release。
- Docker 镜像和识别模型**不进包**：首次使用时由界面构建镜像、下载模型（纯 CPU，不需要显卡）。

### 包只有几十 KB，为什么反而是优势

`.deb` 只有 **197 KB**（`tux-asr_1.7.0-1_all.deb`），`.rpm` 201 KB，Arch 包 194 KB。小不是因为功能残缺，而是因为它**什么都不捆**：

- GTK 4、WebKitGTK 6.0、libadwaita、GJS、PipeWire、`curl`、`notify-send` 全部写进 `Depends`，由**发行版自己**安装，天然和你正在用的桌面会话配套，绝不会出现「应用自带一份 GTK/WebKit 和系统那份打架」。
- 识别引擎（sherpa-onnx）在 Docker 镜像里，模型（每个 80–375 MB）由界面「安装环境」时按需下载。
- 与架构无关（`Architecture: all` / `BuildArch: noarch` / `arch=any`）：x86_64 和 aarch64 用**同一个文件**。

这样换来的是：

1. **一个发行版家族只需要一个文件，不用按版本挑。** `tux-asr_1.7.0-1_all.deb` 是 Ubuntu/Debian 唯一的包 —— 不存在「24.04 版」和「26.04 版」之分，`apt` 会从你的软件源里自动配好对应的 GTK/WebKit/libadwaita（我们只卡真正用到的两个 API：`gjs >= 1.72`、`libadwaita >= 1.4`）。同一个下载文件装在 Debian 13、Debian 14、Ubuntu 24.04、Ubuntu 26.04、Mint 22、Pop!_OS 上都行。
2. **不捆运行时，安全更新不滞后。** 发行版一修 WebKitGTK 的 CVE，这个应用自动跟着吃到补丁；而自带 WebKit 的 AppImage / Flatpak 会继续用几个月前的旧版本。
3. **装、升级、卸载都是毫秒级**：对已经在跑 GNOME 桌面的用户来说不用再下 200–300 MB；缺依赖时 `apt` / `dnf` / `pacman` 直接告诉你装哪个包，而不是应用启动时才崩。
4. **可审计、可校验**：`dpkg-deb -c` 只列出 20 来个文本文件（JS/HTML/CSS + 两个模板），每个 Release 都带 `SHA256SUMS`。
5. **用户不用纠结版本**：按发行版选对应行（deb / rpm / Arch）装上，剩下交给包管理器。唯一要确认的是基线：系统需提供 gjs ≥ 1.72、GTK 4、WebKitGTK 6.0、libadwaita ≥ 1.4 —— 也就是 Debian 13+、Ubuntu 24.04+、Fedora 39+、当前 Arch，这四个 CI 每次 push 都会实机冒烟。

反过来，如果把整套桌面栈捆进去（AppImage / Flatpak），体积会变成 150–300 MB，还得为 `docker.sock`、`/dev/uinput`、PipeWire 到处开洞，而且两次发布之间就过期了 —— 对这么小的应用并不划算。

## 从源码运行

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

## 安装到应用菜单（源码方式）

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
- `~/.local/share/asr-app/history.jsonl`：转写历史（100 条）
- `~/.config/autostart/fan.tux.asr.desktop`：开机自启动开关写入的条目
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
- GNOME Wayland 的 Mutter 不实现 wlr-layer-shell（装 `gtk4-layer-shell` 也没用），所以浮窗由一个独立的 GTK3 + WebKit2 小进程通过 **XWayland 的 X11 notification 窗口**承载（`_NET_WM_WINDOW_TYPE_NOTIFICATION`、`accept_focus=false`、不进任务栏、保持置顶）：鼠标可点击、浮在普通窗口之上，但永远不会成为活动窗口，键盘和 IBus 输入法焦点留在你原来的输入框里。需要 XWayland（`xwayland` 包）以及 `gir1.2-gtk-3.0` / `gir1.2-webkit2-4.1`。在支持 layer-shell 的合成器（KDE、wlroots）或没有 XWayland 的环境下，会退回进程内 GTK4 窗口（支持时用 layer-shell，否则是普通窗口，可能抢焦点，快捷键页面会给出提示）。
- 文本注入依赖 `ydotool`（需要 `ydotoold` 在运行且用户可访问 `/dev/uinput`）。
- 本机 `docker` 在 zsh 里被 alias 成了 `podman`，应用内部固定调用 `/usr/bin/docker`。
- 关闭窗口只是隐藏（后台常驻）；要退出请用侧栏「退出」。
- 还原剪贴板会在注入前用 `wl-paste` 读取文本（最多 20 万字符）并在注入后写回；剪贴板里是图片或超大内容时不动它。
