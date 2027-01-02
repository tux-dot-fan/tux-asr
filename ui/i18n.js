'use strict';

/*
 * 多语言支持（中文 / English）
 *
 * - 源语言是中文：ui/index.html、ui/overlay.html 里写的就是中文原文。
 * - 静态文案：I18N.applyStatic(root) 扫描 DOM 的文本节点与 placeholder/title 属性，
 *   用「中文原文 → 译文」查表替换；首次扫描时记下原文，切回中文时能还原。
 * - 动态文案：页面脚本里用 t('模板 {x}', { x: val }) 取译文。
 * - 后端（asr.js / GJS）发来的 toast 文案：localizeNative() 按精确表 + 正则表翻译，
 *   表里没有的保持原文（日志文本不翻译）。
 * - 语言选择存在 localStorage['asr.lang']；没有记录时按 navigator.language 判断
 *   （中文环境用 zh，其它用 en）。页面脚本需在处理语言切换时重新渲染动态内容。
 */

const I18N_LANGS = ['zh', 'en'];
const I18N_STORE_KEY = 'asr.lang';

/* 静态/动态文案：键是中文原文（可用 {x} 占位） */
const I18N_STRINGS = {
  en: {
    /* 品牌 / 侧栏 */
    'ASR 语音输入法': 'ASR Voice Input',
    '语音输入法': 'Voice Input',
    '本地离线语音输入': 'Offline dictation',
    'ASR 引擎': 'ASR engine',
    'ASR 模型': 'ASR models',
    '输入测试': 'Input test',
    'AI 校正': 'AI correction',
    '语音输入': 'Voice Input',
    'AI 总结': 'AI Summary',
    '本地 LLM': 'Local LLM',
    '快捷键 / Overlay': 'Shortcut / Overlay',
    '日志': 'Logs',
    '检查中…': 'Checking…',
    '切换语言': 'Switch language',

    /* 容器管理 */
    '添加/选择 ASR 容器，启停并查看资源占用': 'Add / select an ASR container, start or stop it, and watch resource usage',
    '管理本地 ASR 服务（容器）与模型：启停服务、看资源占用，下载/切换模型并调 VAD 参数': 'Manage the local ASR service (container) and its models: start/stop, resource usage, model downloads/switching and VAD parameters',
    '刷新': 'Refresh',
    '立即刷新状态': 'Refresh now',
    '容器列表': 'Containers',
    '添加': 'Add',
    '新服务名称（如 work）': 'New service name (e.g. work)',
    '端口': 'Port',
    '当前服务': 'Current service',
    '启动': 'Start',
    '启动中…': 'Starting…',
    '停止': 'Stop',
    '安装环境': 'Install environment',
    '卸载环境': 'Uninstall environment',
    '下载模型、构建镜像并启动': 'Download the model, build the image and start',
    '停止并删除容器、镜像（及添加的服务目录）': 'Stop and remove the container, image (and the added service directory)',
    '状态': 'State',
    '内存': 'Memory',
    '模型存储': 'Model storage',
    '镜像占用': 'Image size',
    '磁盘剩余': 'Disk free',
    '运行中': 'Running',
    '启动中': 'Starting',
    '已停止': 'Stopped',
    '未部署': 'Not deployed',
    '未安装': 'Not installed',
    '未配置服务': 'No service configured',
    '请添加一个 ASR 服务并安装环境': 'Add an ASR service and install its environment',
    '还没有配置 ASR 服务，按下方表单添加一个': 'No ASR service configured yet — add one with the form below',
    '已经在使用该模型': 'Already using this model',

    /* ASR 模型 */
    '勾选要使用的模型（作用于当前服务），点击模型可展开详情': 'Check the model to use (applies to the current service); click a model to expand details',
    '共享组件：Silero VAD': 'Shared component: Silero VAD',
    '共享组件：Silero VAD 已下载': 'Shared component: Silero VAD downloaded',
    '共享组件：Silero VAD 未下载（下载任意模型时会自动下载）': 'Shared component: Silero VAD not downloaded (fetched automatically with any model)',
    'VAD 参数': 'VAD parameters',
    '保存后应用到所有容器，运行中的容器会自动重启': 'Saved settings apply to all containers; running ones restart automatically',
    '阈值（0.01~0.99）': 'Threshold (0.01–0.99)',
    '最短静音（秒）': 'Min silence (s)',
    '最短语音（秒）': 'Min speech (s)',
    '最长语音段（秒）': 'Max speech segment (s)',
    '自动增益（小声时自动放大音量，最大 8 倍）': 'Auto gain (boost quiet audio, up to 8×)',
    '保存并应用': 'Save & apply',
    '已下载': 'Downloaded',
    '未下载': 'Not downloaded',
    '使用中': 'In use',
    '使用此模型': 'Use this model',
    '先下载模型': 'Download it first',
    '正被服务使用，先切换模型': 'In use by a service — switch the model first',
    '删除': 'Delete',
    '下载': 'Download',
    '暂停': 'Pause',
    '继续': 'Resume',
    '取消': 'Cancel',
    '转写智能纠错': 'Transcript correction',
    '用上面的接口对每次转写做最小修正：只改同音错字与术语，不改写句子、不增删标点；改动过大或拿不准时保留原文': 'Ask the endpoint above for a minimal fix-up of every transcript: only fix homophones and terms — no rewriting, no added or removed punctuation; keep the original when the change is too large or uncertain',
    '转写完成后自动纠错（会多等 0.5–2 秒；用本地 LLM 时需先启动它）': 'Correct each transcript automatically (adds 0.5–2 s; the local LLM must be running when used)',
    '已开启转写智能纠错': 'Transcript correction enabled',
    '已关闭转写智能纠错': 'Transcript correction disabled',
    '退出': 'Quit',
    '历史': 'History',
    '历史记录': 'History',
    '最近 30 条转写结果（本地保存，最多 100 条），可重新复制或注入': 'The last 30 transcripts (kept locally, up to 100), copy or inject them again',
    '清空历史': 'Clear history',
    '替换词典': 'Replacement dictionary',
    '热词 / 替换词典': 'Hotwords / replacement dictionary',
    '每行一条「识别结果 => 想要的内容」，或只写一个词当热词；用于人名、术语、产品名': 'One rule per line: "recognised text => what you want", or just one word to make it a hotword — for names, jargon and product names',
    '近音匹配：同音字自动改写成词表里的写法（只对纯汉字词条生效，如「长鑫存储」→ 长鑫存储/长欣存储）': 'Phonetic matching: homophones are rewritten to the listed spelling (CJK-only entries, e.g. 长鑫存储 catches 长欣存储)',
    '已开启近音匹配': 'Phonetic matching enabled',
    '已关闭近音匹配': 'Phonetic matching disabled',
    '选「Zipformer zh」模型时，纯汉字词条还会自动同步为解码期热词（改动即时生效，无需重启服务）；其它模型只做上面的字面 / 近音替换。': 'With the "Zipformer zh" model, CJK-only entries are also synced as decoding-time hotwords (applied immediately, no restart); other models only use the literal / phonetic rules above.',
    '每行一条「识别结果 => 想要的内容」，用于纠正人名、术语、产品名': 'One rule per line: "recognised text => what you want", for fix-ups like names, jargon and product names',
    '保存词典': 'Save dictionary',
    '已保存 {n} 条': '{n} rules saved',
    '未设置': 'Not set',
    '再点一次确认清空': 'Click again to confirm',
    '清空全部历史': 'Clear the whole history',
    '复制': 'Copy',
    '注入': 'Inject',
    '浮窗': 'Overlay',
    '面板': 'Panel',
    '暂无历史记录，录音或浮窗输入后会自动保存到这里': 'No history yet — recordings and overlay dictations are saved here automatically',
    '历史已清空': 'History cleared',
    '开机自动启动（后台常驻，快捷键随时可用）': 'Start at login (runs in the background so the shortcut always works)',
    '已开启开机自启动（后台常驻）': 'Autostart enabled (background)',
    '已关闭开机自启动': 'Autostart disabled',
    '设置开机自启动失败': 'Failed to change autostart',
    '退出应用': 'Quit application',
    '已暂停': 'paused',
    '用于：{list}': 'used by: {list}',
    '当前服务「{name}」使用模型：{model}。勾选其它已下载模型即可切换（服务会自动重启）': 'Service "{name}" is using: {model}. Check another downloaded model to switch (the service restarts automatically)',
    '请先在「容器管理」中添加服务': 'Add a service on the Containers page first',
    '请先在「ASR 引擎」中添加服务': 'Add a service on the ASR engine page first',

    /* 语音输入 */
    '录音并实时识别，停止后自动复制文本，可编辑后再复制': 'Record with live transcription; the text is copied on stop and stays editable',
    '录音并实时识别，停止后自动复制文本；下方配置热词 / 替换词典，可边测边调': 'Record with live transcription; the text is copied on stop; configure hotwords / replacement dictionary below while you test',
    '开始录音': 'Start recording',
    '停止录音': 'Stop recording',
    '取消': 'Cancel',
    '取消本次输入': 'Discard this dictation',
    '注入后恢复原剪贴板内容': 'Restore the previous clipboard after injecting',
    '注入后恢复原剪贴板内容（否则识别文本留在剪贴板里）': 'Restore the previous clipboard after injecting (otherwise the transcript stays in the clipboard)',
    '注入后会恢复原剪贴板内容': 'Previous clipboard restored after injecting',
    '注入后保留识别文本在剪贴板': 'The transcript stays in the clipboard after injecting',
    '识别中…': 'Transcribing…',
    '点击按钮开始录音，识别结果会实时显示在下方': 'Click the button to record; the transcript appears below in real time',
    '停止录音后自动复制到剪贴板': 'Copied to the clipboard when recording stops',
    '开始 / 停止录音': 'Start / stop recording',
    '识别结果会显示在这里，停止录音后可直接编辑…': 'The transcript appears here — editable after you stop recording…',
    '{n} 字': '{n} chars',
    '清空': 'Clear',
    '复制文本': 'Copy text',
    '正在录音并实时识别…': 'Recording and transcribing…',
    '再次点击按钮停止录音，停止后自动复制完整文本': 'Click again to stop; the full transcript is copied automatically',
    '录音结束，正在转写完整音频…': 'Recording stopped — transcribing the full audio…',
    '请稍候': 'Please wait',
    '音频较长，实时预览已暂停（停止后仍会完整识别）': 'Long audio: live preview paused (the full audio is still transcribed on stop)',
    '实时识别中…': 'Listening…',
    '正在聆听…': 'Listening…',
    '转写完成，可直接编辑': 'Transcription complete — edit directly',
    '未识别到语音': 'No speech detected',
    '转写失败': 'Transcription failed',
    '转写完成，已复制到剪贴板': 'Transcription complete, copied to the clipboard',
    '转写失败：{err}': 'Transcription failed: {err}',
    '文本框为空，没有可总结的内容': 'The text box is empty — nothing to summarize',
    '没有可复制的文本': 'Nothing to copy',

    /* AI 总结 */
    '配置大语言模型接口与总结提示词；在「语音输入」页点击「AI 总结」按钮使用': 'Configure an OpenAI-compatible endpoint and the summary prompt; use it via the "AI Summary" button on the Voice Input page',
    '配置大模型接口（云端 API 或本地 llama.cpp）、总结提示词与转写智能纠错；在「输入测试」页点「AI 总结」按钮使用': 'Configure the model endpoint (cloud API or local llama.cpp), summary prompt and transcript correction; use the "AI Summary" button on the Input test page',
    '模型接口（OpenAI 兼容）': 'Model endpoint (OpenAI-compatible)',
    'API 地址': 'API base URL',
    '模型': 'Model',
    '未配置': 'Not configured',
    '未配置 API Key': 'No API key configured',
    '已配置：{model} @ {url}': 'Configured: {model} @ {url}',
    '已保存（留空保持不变）': 'Saved (leave empty to keep)',
    '总结提示词': 'Summary prompt',
    '作为 system 消息发送，用户内容为文本框里的文本': 'Sent as the system message; the user message is the text box content',
    '例如：请用简洁的中文总结下面内容，保留关键信息，只输出总结结果。': 'e.g. Summarize the following transcript concisely, keep the key points, output only the summary.',
    '保存设置': 'Save settings',

    /* 本地 LLM */
    '用 llama.cpp 容器在本机运行 Qwen3 GGUF 模型，提供 OpenAI 兼容接口，可一键设为 AI 总结后端': 'Run Qwen3 GGUF models locally in a llama.cpp container with an OpenAI-compatible API; one click to use it as the AI summary backend',
    '运行环境': 'Runtime',
    '当前模型': 'Current model',
    '接口地址': 'Endpoint',
    '启动中 / 加载模型…': 'Starting / loading model…',
    '设为 AI 总结接口': 'Use as AI summary backend',
    '设为 AI 接口': 'Use as AI endpoint',
    '本地 LLM 运行环境': 'Local LLM runtime',
    'GGUF 模型': 'GGUF models',
    '下载后可勾选使用；模型存放在 ~/.local/share/asr-app/llm/': 'Download to use; models live in ~/.local/share/asr-app/llm/',
    '容器 {container} · 镜像 {image} · 模型 {model}{missing}；当前 AI 总结接口：{url}': 'container {container} · image {image} · model {model}{missing}; current AI summary endpoint: {url}',
    '容器 {container} · 镜像 {image} · 模型 {model}{missing}；当前 AI 接口：{url}': 'container {container} · image {image} · model {model}{missing}; current AI endpoint: {url}',
    '（未下载）': ' (not downloaded)',
    "未检测到 Docker": "Docker not detected",
    "识别引擎（sherpa-onnx）和本地 LLM 都运行在 Docker 容器里，所以要先装好 Docker 才能启动服务。点「一键安装 Docker」会弹出管理员密码窗口，自动安装 Docker、启动服务并把当前用户加入 docker 组；也可以复制命令到终端手动执行。": "The recognition engine (sherpa-onnx) and the local LLM both run inside Docker containers, so Docker must be installed before a service can start. One-click install opens an administrator password prompt and installs Docker, starts the service and adds your user to the docker group; you can also copy the command and run it in a terminal.",
    "一键安装 Docker": "Install Docker",
    "未安装 Docker": "Docker not installed",
    "Docker 已安装，但服务没有运行": "Docker is installed but the service is not running",
    "Docker 守护进程没有启动（或无法连接）。点下面按钮启动它并设为开机自启；也可以复制命令手动执行。": "The Docker daemon is not running (or cannot be reached). Use the button to start and enable it, or copy the command and run it manually.",
    "启动 Docker 服务": "Start Docker service",
    "Docker 未运行": "Docker not running",
    "当前用户无权访问 Docker": "Your user cannot access Docker",
    "识别服务需要当前用户直接调用 docker。点下面按钮会把当前用户加入 docker 组，并临时给 docker.sock 授权以便立即生效（重新登录后永久生效）；也可以复制命令手动执行。": "The engine is started by your user through the docker CLI. The button adds you to the docker group and temporarily grants access to docker.sock so it works right away (permanent after the next login); you can also copy the command.",
    "修复权限": "Fix permissions",
    "无 Docker 权限": "No Docker permission",
    "缺少 Docker Compose 插件": "Docker Compose plugin is missing",
    "Docker 已就绪，但缺少 docker compose 插件（构建和启动容器需要它）。点下面按钮安装，或复制命令手动执行。": "Docker is ready but the docker compose plugin is missing (needed to build and start containers). Use the button to install it, or copy the command.",
    "安装 Compose 插件": "Install Compose plugin",
    "缺少 Compose 插件": "Compose plugin missing",
    "安装中…（日志里有进度）": "Installing… (progress in Logs)",
    "需要管理员密码": "asks for your admin password",
    "当前系统无法自动安装，请复制命令手动执行": "Automated install is not available on this system — copy the command and run it manually",
    "错误：{detail}": "Error: {detail}",
    "文本注入组件 ydotool 未安装": "ydotool (text injection) is not installed",
    "不影响识别": "does not affect recognition",
    "没装 ydotool 时：如果 tux-im 可用仍会通过 IBus 直接提交；否则识别结果只会复制到剪贴板，需要你手动按 Ctrl+V 粘贴。安装 ydotool 并让 ydotoold 运行后可恢复回退注入。": "Without ydotool: if tux-im is available the text is still committed via IBus; otherwise transcripts are only copied to the clipboard — press Ctrl+V yourself. Install ydotool and run ydotoold to restore the fallback injection.",
    "安装 ydotool": "Install ydotool",
    "复制命令": "Copy command",

    /* 快捷键 / Overlay */
    '全局快捷键 · Overlay 输入': 'Global shortcut · overlay input',
    '按快捷键弹出浮窗录音与识别，再按一次关闭并把文本注入之前的输入框': 'Press the shortcut to pop up a recorder overlay; press again to close it and inject the text into the focused input',
    '注册一个系统快捷键（GNOME 自定义快捷键）：按下时显示浮窗（录音按钮和识别结果，不抢键盘焦点），再按一次隐藏浮窗并把文本注入到之前的输入框（优先通过 tux-im / IBus 提交，否则写入剪贴板后自动 Ctrl+V）。': 'Registers a GNOME custom shortcut: pressing it shows the overlay window (record button + transcript, without stealing keyboard focus); pressing again hides it and injects the text into the previously focused input (tux-im / IBus first, otherwise clipboard + Ctrl+V).',
    '注册快捷键': 'Register shortcut',
    '更新快捷键': 'Update shortcut',
    '移除': 'Remove',
    '未注册': 'Not registered',
    '已注册：{binding}': 'Registered: {binding}',

    /* 日志 */
    '模型下载、环境安装/卸载、模型切换等操作的输出': 'Output of model downloads, environment install/uninstall, model switches, etc.',

    /* 状态胶囊 / 其它 */
    '总结中…': 'Summarizing…',
    '处理中…': 'Working…',
    '展开 / 收起': 'Expand / collapse',
    '默认': 'default',
    ' · 默认': ' · default',
    '未启动': 'Not started',
    '再次点击确认卸载': 'Click again to confirm uninstall',
    '{url} · 容器 {container}{suffix}': '{url} · container {container}{suffix}',
    '服务地址 {url} · 容器 {container} · 模型 {model}': 'Service {url} · container {container} · model {model}',
    '运行中 · {name}': 'Running · {name}',
    '启动中 / 不健康 · {name}': 'Starting / unhealthy · {name}',
    '未部署 · {name}': 'Not deployed · {name}',
    '已停止 · {name}': 'Stopped · {name}',
    '已复制到剪贴板': 'Copied to the clipboard',
    '暂无日志': 'No log yet',

    /* Overlay 浮窗 */
    '开始 / 停止录音（浮窗）': 'Start / stop recording',
    '实时识别中… ': 'Listening… ',
    '再按一次快捷键：关闭并注入文本': 'Press the shortcut again: close and inject the text',
    '再按一次 {binding}：关闭并注入文本': 'Press {binding} again: close and inject the text',
    '正在录音并实时识别…': 'Recording and transcribing…',
    '正在转写完整音频…': 'Transcribing the full audio…',
    'ASR 服务未启动': 'ASR service is not running',
    '转写完成，再按快捷键关闭并注入': 'Done — press the shortcut again to close and inject',
    '点击按钮开始录音': 'Click the button to record',
    '音频较长，实时预览已暂停': 'Long audio: live preview paused',
    '实时识别中…{tail}': 'Listening…{tail}',
    '识别结果…': 'Transcript…',
    '失败：{err}': 'Failed: {err}',
    "插件 / 模型源": "Plugins / model sources",
    "检查更新": "Check for updates",
    "重新获取 GitHub 上的插件清单": "Fetch the plugin index from GitHub again",
    "插件": "Plugin",
    "通过插件清单安装的模型": "Model installed through the plugin index",
    "检查中…": "Checking…",
    "清单地址：{url}；安装前会校验清单与文件的 sha256。插件可携带可选脚本（约定 plugin.js，在应用内运行），只安装你信任的来源。": "Index URL: {url}; the manifest and every file are verified with sha256 before use. Plugins may ship an optional script (convention: plugin.js, runs inside the app) — only install sources you trust.",
    "正在获取插件清单…": "Fetching the plugin index…",
    "清单已获取（{n} 个可用插件）": "Index loaded ({n} available plugins)",
    "清单获取失败：{err}；下面显示的是缓存 / 已安装插件": "Could not fetch the index: {err}; showing cached / installed plugins",
    "清单里暂无可用插件": "No plugins available in the index yet",
    "已安装 v{ver}": "Installed v{ver}",
    "未安装": "Not installed",
    "可更新 → v{ver}": "Update → v{ver}",
    "需要更新应用": "Needs a newer app",
    "更新": "Update",
    "安装": "Install",
    "卸载插件": "Uninstall plugin",
    "LLM 插件": "LLM plugins",
    "该插件需要更新的应用版本（插件 API v{n}，当前 v{cur}）": "This plugin needs a newer app (plugin API v{n}, current v{cur})",
    "插件清单里没有这个插件": "No such plugin in the index",
    "请填写正确的 Base URL（http:// 或 https:// 开头）": "Enter a valid Base URL (starting with http:// or https://)",
    "请填写模型名": "Enter a model name",
    "找不到要编辑的云端模型": "Cloud model to edit was not found",
    "找不到这个云端模型": "Cloud model not found",
    "当前正在使用这个模型，请先切换到其它模型再删除": "This model is currently in use — switch to another one before deleting",
    "当前云端模型还没有填写 API Key，请先在「AI 校正」里编辑": "The active cloud model has no API key yet — edit it in AI correction",
    "本地模型尚未下载，请先在「AI 校正」里下载": "Local model not downloaded yet — download it in AI correction",
    "本地 LLM 未启动，请先在「AI 校正」里启动本地运行环境": "Local LLM is not running — start the local runtime in AI correction",
    "当前云端模型还没有填写 API Key": "The active cloud model has no API key yet",
    "安装向导已完成，随时可以从侧栏再次打开": "Setup wizard completed — reopen it from the sidebar any time",
    "ydotool 已就绪（ydotoold 已启动）": "ydotool is ready (ydotoold started)",
    "ydotool 权限已修复，如果仍提示失败请注销重新登录一次": "ydotool permissions fixed — log out and back in if it still reports a failure",
    "修复 ydotool 权限并启动 ydotoold（需要管理员授权）…": "Fixing ydotool permissions and starting ydotoold (admin authorisation required)…",
    "注入后会恢复原剪贴板内容": "Previous clipboard restored after injecting",
    "注入后保留识别文本在剪贴板": "The transcript stays in the clipboard after injecting",
    "tux-im 不可用，已复制到剪贴板": "tux-im unavailable — copied to clipboard",
    "该模型是当前校对模型，请先切换到其它模型再删除": "This is the active correction model — switch to another model before deleting",
    "只能卸载已安装的插件": "Only installed plugins can be uninstalled",
    "该模型是当前选择的本地 LLM，请先切换再卸载": "This is the selected local LLM — switch to another model before uninstalling",
    "模型插件": "Model plugins",
    "浏览插件": "Browse plugins",
    "ASR 模型": "ASR models",
    "本地 LLM": "Local LLM",
    "关闭": "Close",
    "{n} 个可用插件，已安装 {m} 个": "{n} available plugins, {m} installed",
    "清单获取失败：{err}；显示缓存 / 已安装插件": "Could not fetch the index: {err}; showing cached / installed plugins",
    '端口': 'Port',
    '保存端口': 'Save port',
    '容器内固定 8080，这里改的是本机监听端口；保存后会重建容器（如已安装）': 'The container always listens on 8080; this is the host port. Saving recreates the container if installed.',
    '端口无效，请输入 1024–65535 之间的数字': 'Invalid port — enter a number between 1024 and 65535',
    "ASR 结果": "ASR result",
    "校正结果": "Corrected result",
    "ASR 原始识别结果（模型输出）…": "Raw ASR output (model result)…",
    "校正后的文本（替换词典 + AI 纠错），可编辑；复制 / 注入用这里…": "Corrected text (replacement dictionary + AI correction), editable; copy / inject uses this…",
    "已应用 AI 纠错": "AI correction applied",
    "未启用 AI 纠错（仅替换词典）": "AI correction off (replacement dictionary only)",
    "AI 纠错失败，显示未纠正文本": "AI correction failed — showing uncorrected text",
    "转写 + AI 纠错中…": "Transcribing + AI correcting…",
    "转写中…": "Transcribing…",
    "已替换为 AI 总结结果": "Replaced with AI summary",
    "模型原始输出，不经过替换词典与 AI 纠错；SenseVoice / Whisper 等模型自身会输出标点": "Raw model output, before replacement dictionary and AI correction; SenseVoice / Whisper models produce punctuation themselves",
    "AI 纠错改动过大，已保留原文": "AI correction changed too much — kept the original",
    "AI 返回为空，已保留原文": "AI returned nothing — kept the original",
    "AI 返回了说明而不是文本，已保留原文": "AI returned an explanation instead of text — kept the original",
    "未采用 AI 纠错：{reason}": "AI correction skipped: {reason}",
    "只显示已下载的模型；勾选切换当前服务使用的模型": "Only downloaded models are listed; pick one to use for the current service",
    "浏览 / 下载模型": "Browse / download models",
    "还没有已下载的模型，点「浏览 / 下载模型」去下载。": "No models downloaded yet — click \"Browse / download models\".",
    "＋ 添加服务": "+ Add service",
    "选一个校对模型（云端或本地，只能选一个），并配置纠错开关与总结提示词": "Pick one correction model (cloud or local — only one active) and configure correction and the summary prompt",
    "更换 / 管理模型": "Change / manage models",
    "「转写智能纠错」和「AI 总结」都使用这个模型；可选多个云端 / 本地模型，但只能勾选一个。": "Transcript correction and AI Summary both use this model; you can keep several cloud / local models but only one is selected.",
    "转写完成后自动纠错（只改同音错字 / 术语，不改写句子、不增删标点；改动过大或拿不准时保留原文）": "Correct every transcript (homophones / terms only — no rewriting, no added or removed punctuation; keep the original when the change is too large or uncertain)",
    "总结提示词（作为 system 消息发送）": "Summary prompt (sent as the system message)",
    "纠错和总结都发给上面的当前校对模型；本地模型需要容器在运行（在「更换 / 管理模型」的本地标签页里启动）。": "Both correction and summary go to the selected model above; a local model needs the container running (start it in the Local models tab of \"Change / manage models\").",
    "模型库": "Model library",
    "校对模型": "Correction model",
    "名称": "Name",
    "模型名": "Model name",
    "API Key": "API Key",
    "例如 DeepSeek": "e.g. DeepSeek",
    "留空保持当前 Key": "Leave empty to keep the current key",
    "本地运行环境": "Local runtime",
    "当前服务使用的模型": "Model used by the current service",
    "切换到此模型（服务会自动重启）": "Switch to this model (the service restarts automatically)",
    "正在使用的模型，先切换再删除": "Model in use — switch away before deleting",
    "还没有配置 ASR 服务": "No ASR service configured yet",
    "端口 {port}": "port {port}",
    "当前服务「{name}」使用模型：{model}": "Current service \"{name}\" uses model: {model}",
    "请先添加 ASR 服务": "Add an ASR service first",
    "清单获取失败：{err}；显示缓存 / 已安装模型": "Could not fetch the index: {err}; showing cached / installed models",
    "{n} 个本地模型 · 已下载 {m} 个": "{n} local models · {m} downloaded",
    "{n} 个可选模型 · 已下载 {m} 个": "{n} available models · {m} downloaded",
    "本地模型需要容器运行；下载后可直接勾选为校对模型；正在使用的模型不能删除。": "Local models need the container running; after download you can select one as the correction model; the model in use cannot be deleted.",
    "内置模型随应用提供（未下载的也可以在这里下载）；插件从在线目录安装 / 更新。下载完成后出现在「已安装模型」里，不会自动切换。": "Built-in models ship with the app (you can download them here too); plugins install / update from the online catalog. After download they appear under \"Installed models\" — the current model is not switched automatically.",
    "还没有本地 LLM 模型": "No local LLM models yet",
    "使用此模型做校对 / 总结": "Use this model for correction / summary",
    "内置": "Built-in",
    "下载更多本地模型": "Download more local models",
    "已下载 {m} 个本地模型 · 勾选一个即可用它做校对 / 总结": "{m} local models downloaded · select one to use for correction / summary",
    "勾选哪个模型，「转写智能纠错」和「AI 总结」就用哪个（云端 / 本地共用一个选择）": "Whichever model is selected is used for both transcript correction and AI Summary (cloud and local share one selection)",
    "本地模型来自模型库（内置 + 插件），下载后可直接勾选；删除当前选中的模型前需先切换。": "Local models come from the model library (built-in + plugins); download then select one. Switch away before deleting the selected model.",
    "云端模型可保存多条配置（名称 / Base URL / 模型名 / API Key），随时切换；当前使用的模型不能直接删除，先切到另一个再删。": "You can keep several cloud configs (name / base URL / model / API key) and switch any time; the active model cannot be deleted — switch to another one first.",
    "还没有云端模型，点「添加云端模型」创建一条": "No cloud models yet — click \"Add cloud model\" to create one",
    "添加云端模型": "Add cloud model",
    "编辑": "Edit",
    "API Key 已保存": "API key saved",
    "未设置 API Key": "No API key",
    "当前正在使用，先切换到其它模型再删除": "Currently in use — switch to another model before deleting",
    "云端": "Cloud",
    "本地": "Local",
    "还没有可用的校对模型": "No correction model available yet",
    "容器 {container} · 镜像 {image} · 模型 {model}{missing} · 端口 {port}；容器内固定 8080，这里改的是本机监听端口，保存后会重建容器。": "Container {container} · image {image} · model {model}{missing} · port {port}; the container always listens on 8080 — this is the host port, saving recreates the container.",
    "云端模型": "Cloud models",
    "本地模型": "Local models",
    "保存": "Save",
    "已保存": "Saved",
    "管理本地 ASR 服务与模型：启停服务、选择已安装的模型、下载更多模型、调 VAD 参数": "Manage the local ASR service and models: start/stop the service, pick an installed model, download more models and tune VAD",
    "文本注入方式": "Text injection method",
    "自动：优先 tux-im (IBus)，不可用时回退剪贴板 + ydotool": "Auto: prefer tux-im (IBus), fall back to clipboard + ydotool",
    "仅 tux-im (IBus)，失败时只复制到剪贴板": "tux-im (IBus) only — on failure just copy to clipboard",
    "剪贴板 + ydotool（原方式）": "Clipboard + ydotool (legacy)",
    "使用 wl-copy 写入剪贴板后由 ydotool 发送 Ctrl+V（原方式）。": "Write to the clipboard with wl-copy, then ydotool sends Ctrl+V (legacy behavior).",
    "tux-im 在线：仅通过 IBus 提交；没有焦点输入框或 tux-im 未激活时只复制到剪贴板，不用 ydotool。": "tux-im is online: commit only via IBus; if there is no focused input or tux-im is not active, just copy to the clipboard without ydotool.",
    "未检测到 tux-im（D-Bus 服务不在线）：会复制到剪贴板并提示，不会使用 ydotool。": "tux-im not detected (D-Bus service offline): text is copied to the clipboard with a notice; ydotool is not used.",
    "tux-im 在线：tux-im 激活且有焦点输入框时直接通过 IBus 提交，不覆盖剪贴板；否则自动回退到剪贴板 + ydotool。": "tux-im is online: commit straight via IBus when tux-im is active with a focused input (clipboard untouched); otherwise fall back to clipboard + ydotool.",
    "未检测到 tux-im（D-Bus 服务不在线）：会自动回退到剪贴板 + ydotool；启用 tux-im 后无需配置即可走 IBus 提交。": "tux-im not detected (D-Bus service offline): falls back to clipboard + ydotool; once tux-im is enabled, IBus commit works without configuration.",
    "tux-im 集成（可选）": "tux-im integration (optional)",
    "未检测到": "Not detected",
    "已连接": "Connected",
    "获取 tux-im（GitHub）": "Get tux-im (GitHub)",
    "查看 tux-im 项目": "View tux-im project",
    "已检测到 tux-im 的 IBus 服务；把上方「文本注入方式」改为自动或仅 tux-im 即可启用 IBus 提交。": "tux-im IBus service detected; change “Text injection method” above to Auto or tux-im only to enable IBus commit.",
    "已检测到 tux-im 的 IBus 服务：在 tux-im 激活且有焦点输入框时，识别结果会直接通过 IBus 提交，不覆盖剪贴板。": "tux-im IBus service detected: when tux-im is active with a focused input, transcripts are committed straight through IBus without touching the clipboard.",
    "当前注入方式为剪贴板 + ydotool；推荐安装 tux-im 并改用自动模式：识别结果通过 IBus 直接提交到输入框，不覆盖剪贴板、不依赖 ydotool。": "Injection is set to clipboard + ydotool; installing tux-im and switching to Auto is recommended: transcripts are committed via IBus, without touching the clipboard or needing ydotool.",
    "推荐安装 tux-im：它是 IBus 输入法引擎，识别结果会通过 IBus 直接提交到当前输入框——不覆盖剪贴板、不依赖 ydotool，也不会遇到 Ctrl+V 粘贴失败。当前未检测到 tux-im，自动模式会回退到剪贴板 + ydotool。": "Recommended: install tux-im, an IBus input-method engine that commits transcripts straight into the focused input — no clipboard overwrite, no ydotool, no Ctrl+V paste failures. tux-im is not detected right now, so Auto mode falls back to clipboard + ydotool.",
    "下载管理": "Downloads",
    "正在下载的模型：可暂停 / 继续 / 取消；下载在后台进行，切换页面不会中断": "Models being downloaded: pause / resume / cancel — downloads keep running in the background when you switch pages",
    "打开模型库": "Open model library",
    "当前没有正在下载的模型。在模型库或「校对模型 → 本地模型」里点「下载 / 安装」后会出现在这里。": "No downloads in progress. Start one from the model library or Correction models → Local models and it will show up here.",
    "第 {i}/{n} 个文件": "File {i}/{n}",
    "下载中": "Downloading",
    "安装向导": "Setup wizard",
    "按步骤检查环境并完成配置；每一步都可以返回修改、跳到对应页面，或稍后再做": "Check the environment and finish setup step by step; at every step you can go back, jump to the matching page, or come back later",
    "重新检测": "Re-check",
    "基础依赖": "Dependencies",
    "语音识别": "Speech recognition",
    "AI 校正（可选）": "AI correction (optional)",
    "快捷键与注入": "Shortcut & injection",
    "完成": "Finish",
    "上一步": "Back",
    "下一步 →": "Next →",
    "完成向导": "Finish wizard",
    "向导已完成": "Wizard completed",
    "环境检查": "Environment check",
    "缺失的项可以在这里直接修复；完整详情在「ASR 引擎」页顶部": "Missing items can be fixed right here; full details are at the top of the ASR Engine page",
    "Docker 运行正常，可以构建并启动 ASR 容器，也可以运行本地 LLM。": "Docker is ready: ASR containers can be built and started, and the local LLM can run.",
    "音频录制（pw-record）": "Audio capture (pw-record)",
    "可用": "Ready",
    "可以采集麦克风声音。": "Microphone capture works.",
    "需要安装 PipeWire 的 pw-record（pipewire-bin / pipewire-utils），装好后点右上角「重新检测」。": "Install PipeWire’s pw-record (pipewire-bin / pipewire-utils), then click “Re-check” in the top right.",
    "tux-im（可选）": "tux-im (optional)",
    "已检测到 tux-im 的 IBus 服务：激活 tux-im 且有焦点输入框时，识别结果会直接通过 IBus 提交。": "tux-im IBus service detected: when tux-im is active with a focused input, transcripts are committed straight through IBus.",
    "推荐安装：tux-im 是 IBus 输入法引擎，识别结果会直接提交到输入框，不覆盖剪贴板、不依赖 ydotool。": "Recommended: install tux-im, an IBus input-method engine that commits transcripts straight into the focused input — no clipboard overwrite, no ydotool.",
    "ydotool（可选）": "ydotool (optional)",
    "已安装": "Installed",
    "没有 tux-im 时，用它发送 Ctrl+V 把文本注入输入框。": "Without tux-im, it sends Ctrl+V to inject text into the focused input.",
    "没有 tux-im 时的回退注入方式；如果已启用 tux-im，可以不装。": "Fallback injection when tux-im is unavailable; skip it if tux-im is enabled.",
    "任何一项都可以稍后再补；点上方步骤可随时返回": "Anything can be finished later; click the steps above to go back at any time",
    "选模型、下载和启动都在现有页面完成，这里只检查状态并跳转": "Model selection, downloads and starting the service happen on the existing pages — this step only checks status and links there",
    "未就绪": "Not ready",
    "语音识别需要 Docker 容器。请先完成第 1 步的基础依赖。": "Speech recognition needs Docker containers. Finish the dependencies step first.",
    "去第 1 步": "Go to step 1",
    "识别模型": "Recognition model",
    "推荐 SenseVoiceSmall（默认，自带标点与 ITN）；想更快可换 Paraformer-zh；人名/术语多可换 Zipformer-zh（支持热词）。点「打开模型库」选择并下载。": "Recommended: SenseVoiceSmall (default, punctuation + ITN). For speed pick Paraformer-zh; with many names/terms pick Zipformer-zh (hotwords). Click “Open model library” to choose and download.",
    "ASR 服务": "ASR service",
    "服务地址 {url} · 模型 {model}": "Service {url} · model {model}",
    "在「ASR 引擎」页点「安装环境」（自动下载模型、构建镜像并启动），或点「启动」。": "On the ASR Engine page click “Install environment” (downloads the model, builds the image and starts) or “Start”.",
    "去 ASR 引擎": "Open ASR Engine",
    "下载任务": "Downloads",
    "{n} 个进行中": "{n} in progress",
    "可以在下载管理页暂停 / 继续 / 取消。": "Pause / resume / cancel on the Downloads page.",
    "查看下载管理": "Open Downloads",
    "稍后再说": "Later",
    "云端和本地模型都在「AI 校正」页管理，这里只检查状态并跳转": "Cloud and local models are managed on the AI correction page — this step only checks status and links there",
    "还没有选择校对模型。点「去 AI 校正设置」或「管理云端 / 本地模型」配置。": "No correction model selected yet. Open AI correction or manage cloud / local models to configure one.",
    "容器运行中": "Container running",
    "容器未启动": "Container not running",
    "自动纠错已开启": "Auto-correct on",
    "自动纠错未开启": "Auto-correct off",
    "去 AI 校正设置": "Open AI correction",
    "模型来源": "Model source",
    "启用后，每次最终转写都会发给当前校对模型做最小修正，「AI 总结」也用它。云端不需要下载镜像；本地需要 Docker + 下载 GGUF 并在「本地模型」标签页启动运行环境。": "Once enabled, every final transcript goes to the selected correction model for a minimal fix-up, and AI Summary uses it too. Cloud needs no image download; local needs Docker + a downloaded GGUF and a running local runtime from the Local models tab.",
    "管理云端模型": "Manage cloud models",
    "管理本地模型": "Manage local models",
    "暂不启用": "Not now",
    "快捷键与文本注入": "Shortcut & text injection",
    "快捷键绑定和注入选项都在「快捷键 / Overlay」页设置": "Shortcut binding and injection options live on the Shortcut / Overlay page",
    "全局快捷键": "Global shortcut",
    "已注册": "Registered",
    "已注册：{binding}；按它弹出录音浮窗，再按一次关闭并注入文本。": "Registered: {binding}. Press it to show the recording overlay, press again to close and inject the text.",
    "当前绑定 {binding} 还没有注册；在「快捷键 / Overlay」页点「注册快捷键」即可。": "{binding} is not registered yet — click “Register shortcut” on the Shortcut / Overlay page.",
    "打开快捷键设置": "Open shortcut settings",
    "剪贴板 + ydotool": "Clipboard + ydotool",
    "自动（优先 tux-im）": "Auto (prefer tux-im)",
    "tux-im 已连接": "tux-im connected",
    "tux-im 未检测到": "tux-im not detected",
    "tux-im 激活且有焦点输入框时会直接通过 IBus 提交，不覆盖剪贴板。": "When tux-im is active with a focused input, text is committed straight through IBus without touching the clipboard.",
    "未检测到 tux-im 时自动回退到剪贴板 + ydotool。": "Falls back to clipboard + ydotool when tux-im is not detected.",
    "开机自启动": "Start at login",
    "已开启": "On",
    "未开启": "Off",
    "开机后台常驻，快捷键随时可用。": "Stays running in the background after login so the shortcut always works.",
    "配置汇总": "Summary",
    "随时可以从侧栏回到安装向导调整；每一步都能重来": "Come back to the wizard from the sidebar any time; every step can be redone",
    "就绪": "Ready",
    "Docker 可用": "Docker ready",
    "Docker 未就绪": "Docker not ready",
    "pw-record 可用": "pw-record ready",
    "pw-record 未检测到": "pw-record not detected",
    "ydotool 已安装": "ydotool installed",
    "ydotool 未安装": "ydotool not installed",
    "还没有运行中的 ASR 服务；可以回到第 2 步。": "No ASR service is running yet — go back to step 2.",
    "已配置": "Configured",
    "未选择校对模型": "No correction model selected",
    "注入方式": "Injection method",
    "试一下录音": "Try recording",
    "进入主界面": "Go to main page",
    "ydotool 已安装，但 ydotoold 没有运行": "ydotool is installed, but ydotoold is not running",
    "ydotool 需要后台守护进程 ydotoold 和 /dev/uinput 权限。当前用户可能还没有 input 组权限，导致 ydotoold 启动失败（failed to open uinput device: Permission denied）。点「修复 ydotool」会把当前用户加入 input 组、写入 uaccess 规则并启动 ydotool.service。": "ydotool needs the ydotoold daemon and access to /dev/uinput. The current user is probably not in the input group, so ydotoold failed with \"failed to open uinput device: Permission denied\". \"Fix ydotool\" adds the user to the input group, writes a uaccess udev rule and starts ydotool.service.",
    "修复 ydotool": "Fix ydotool",
    "守护进程未运行": "Daemon not running",
    "ydotool 已安装但 ydotoold 没有运行（缺少 /dev/uinput 权限）：点「修复 ydotool」会把当前用户加入 input 组并启动服务。": "ydotool is installed but ydotoold is not running (missing /dev/uinput permission): \"Fix ydotool\" adds the user to the input group and starts the service.",
    "诊断": "Diagnose",
    "tux-im 诊断": "tux-im diagnostics",
    "正在诊断…": "Diagnosing…",
    "复制结果": "Copy results",
    "结论": "Conclusion",
    "通过": "Pass",
    "失败": "Fail",
    "注意": "Warning",
    "Session bus 连接": "Session bus connection",
    "已连接（{addr}）": "Connected ({addr})",
    "连接失败：{error}": "Connection failed: {error}",
    "D-Bus 服务名 {name}": "D-Bus service name {name}",
    "已注册，拥有者 {owner}": "Registered, owner {owner}",
    "检查失败：{error}": "Check failed: {error}",
    "session bus 上没有进程拥有这个名字": "No process on the session bus owns this name",
    "IBus 守护进程": "IBus daemon",
    "org.freedesktop.IBus 在线，输入法服务在运行": "org.freedesktop.IBus is online — the input method service is running",
    "org.freedesktop.IBus 不存在：IBus 没有运行": "org.freedesktop.IBus is missing: IBus is not running",
    "当前 IBus 输入法": "Current IBus input method",
    "当前引擎：{engine}": "Current engine: {engine}",
    "当前引擎：{engine}（不是 tux-im）": "Current engine: {engine} (not tux-im)",
    "没有找到 ibus 命令，无法读取当前输入法": "The ibus command was not found, so the current input method cannot be read",
    "读取失败：{error}": "Read failed: {error}",
    "IBus 组件文件": "IBus component files",
    "在组件目录找到：{files}": "Found in component directories: {files}",
    "没有在 IBus 组件目录（/usr/share/ibus/component 等）找到 tux-im 组件": "No tux-im component found in the IBus component directories (/usr/share/ibus/component, …)",
    "D-Bus 接口 {iface}": "D-Bus interface {iface}",
    "跳过：服务名未注册，没有可调用的对象": "Skipped: service name is not registered, so there is no object to call",
    "对象 /fan/tux/im 上存在该接口": "The interface exists on /fan/tux/im",
    "在终端手动验证：gdbus call --session --dest fan.tux.im --object-path /fan/tux/im --method fan.tux.im.v1.GetStatus": "Manually verify in a terminal: gdbus call --session --dest fan.tux.im --object-path /fan/tux/im --method fan.tux.im.v1.GetStatus",
    "对象在线，但没有找到该接口（tux-im 版本可能较旧）": "The object is online but the interface is missing (tux-im may be an older version)",
    "GetStatus 调用": "GetStatus call",
    "跳过：服务名未注册": "Skipped: service name is not registered",
    "返回：api_version={api}, enabled={enabled}, has_focus={focus}, engine={engine}": "Returned: api_version={api}, enabled={enabled}, has_focus={focus}, engine={engine}",
    "调用失败：{error}": "Call failed: {error}",
    "tux-im 已响应协议 v1（enabled={enabled}，has_focus={focus}，engine={engine}）。如果界面仍显示未连接，稍后会自动刷新。": "tux-im responded to protocol v1 (enabled={enabled}, has_focus={focus}, engine={engine}). If the UI still shows disconnected, it will refresh shortly.",
    "服务名在线，但协议调用失败：tux-im 可能尚未实现协议 v1、版本不兼容，或引擎状态异常。（{error}）": "The service name is online but the protocol call failed: tux-im may not implement protocol v1 yet, the version is incompatible, or the engine is in an abnormal state. ({error})",
    "IBus 守护进程没有运行，tux-im 无法作为输入法启动，D-Bus 服务也就不存在。": "The IBus daemon is not running, so tux-im cannot start as an input method and its D-Bus service does not exist.",
    "当前 IBus 输入法是 {engine}，不是 tux-im。tux-im 的引擎进程通常只有成为当前输入法时才会启动，所以它的 D-Bus 服务目前不存在；切换到 tux-im 输入法后再诊断。": "The current IBus input method is {engine}, not tux-im. tux-im’s engine process usually starts only when it becomes the active input method, so its D-Bus service does not exist right now; switch to tux-im and diagnose again.",
    "系统里没有找到 tux-im 的 IBus 组件文件：可能还没安装 tux-im，或它安装在非标准位置。": "No tux-im IBus component file was found on the system: tux-im may not be installed, or it lives in a non-standard location.",
    "tux-im 的 IBus 组件文件存在，但没有找到正在运行的 tux-im 引擎进程，D-Bus 服务名也没有注册：请确认 tux-im 输入法已经启用（把当前输入法切换到 tux-im 会启动它的引擎）。": "The tux-im IBus component exists, but no running tux-im engine process was found and the D-Bus service name is not registered: make sure the tux-im input method is enabled (switching to tux-im starts its engine).",
    "无法连接 session bus：{error}": "Cannot connect to the session bus: {error}",
    "诊断过程出错：{error}": "Diagnosis failed: {error}",
    "诊断完成，但无法判断原因。": "Diagnosis finished, but the cause could not be determined.",
    "tux-im 引擎进程": "tux-im engine process",
    "找到进程：{procs}": "Processes found: {procs}",
    "没有找到 ibus-engine-tux-im 运行中的进程（tux-im 引擎未启动）": "No running ibus-engine-tux-im process was found (the tux-im engine is not started)",
    "找到了 tux-im 引擎进程（{procs}），但 D-Bus 服务名没有注册：这个版本可能还没有实现协议 v1 的 D-Bus 服务，或引擎尚未初始化完成。": "tux-im engine processes were found ({procs}) but the D-Bus service name is not registered: this version may not implement the protocol-v1 D-Bus service yet, or the engine has not finished initialising.",
    "浮窗可能抢键盘焦点": "Popup may steal keyboard focus",
    "当前 Wayland 会话既没有 XWayland（无法使用不抢焦点的 X11 notification 浮窗），也没有 layer-shell：浮窗只能退回普通窗口，弹出时会把键盘和输入法焦点从你原来的输入框抢走，导致 IBus 提交 / 粘贴失败。安装 xwayland 后重启应用即可恢复不抢焦点的浮窗。": "This Wayland session has neither XWayland (needed for the non-focus-stealing X11 notification popup) nor layer-shell: the popup falls back to a normal window, which steals keyboard and input-method focus from your previous input field and breaks IBus commit / paste. Install xwayland and restart the app to restore the focus-safe popup.",
  },
};


/* 模型描述（来自 asr.js 的 MODELS / LLM_MODELS 常量，按 id 覆盖英文） */
const I18N_MODEL_DESC = {
  en: {
    'sense-voice': 'Multilingual (zh/en/ja/ko/yue) with punctuation and ITN; fast on CPU — the recommended default.',
    'paraformer-zh': 'Non-autoregressive Chinese model, extremely fast; output has no punctuation — good for short Chinese phrases.',
    'paraformer-zh-small': 'Lightweight Chinese Paraformer (int8, ~82MB); less memory, slightly lower accuracy.',
    'whisper-small': 'Multilingual Whisper small; slower on CPU, Chinese by default.',
    'zipformer-zh': 'Chinese Zipformer transducer (int8, ~73MB): the only model with decoding-time hotwords (contextual biasing) — pick it when names/jargon matter; no punctuation and slower than SenseVoice.',
    'qwen3-0.6b': '~378MB, fast on CPU, good for summarising / rewriting / simple Q&A.',
    'qwen3-1.7b': '~1.03GB, a bit better quality, slower than 0.6B on CPU.',
  },
};

/* 后端（GJS）发来的 toast 文案翻译：精确表 + 正则表（顺序敏感，更具体的放前面） */
const I18N_BACKEND_EXACT = {
  en: {
    '已暂停下载': 'Download paused',
    '继续下载': 'Download resumed',
    '正在取消下载…': 'Cancelling download…',
    '有任务进行中，请稍候': 'A task is running — please wait',
    '本地 LLM 环境已就绪': 'Local LLM environment is ready',
    '已取消下载': 'Download cancelled',
    '本地 LLM 已卸载（含模型文件）': 'Local LLM uninstalled (model files removed)',
    '本地 LLM 已启动': 'Local LLM started',
    '本地 LLM 已停止': 'Local LLM stopped',
    '该模型尚未下载，请先点「下载」': 'Model not downloaded yet — click "Download" first',
    '模型尚未下载，请先下载模型': 'Model not downloaded yet — download it first',
    '本地 LLM 容器已启动，模型加载中…': 'Local LLM container started, model still loading…',
    '模型已下载': 'Model downloaded',
    '该模型是当前选择的模型，请先切换再删除': 'This model is selected — switch first, then delete',
    '请输入服务名称': 'Enter a service name',
    '端口需为 1024-65535 的整数': 'Port must be an integer between 1024 and 65535',
    'VAD 阈值需在 0.01 ~ 0.99 之间': 'VAD threshold must be between 0.01 and 0.99',
    '静音最短时长需在 0.05 ~ 5 秒之间': 'Min silence must be 0.05–5 s',
    '语音最短时长需在 0.05 ~ 5 秒之间': 'Min speech must be 0.05–5 s',
    '语音最长时长需在 1 ~ 60 秒之间': 'Max speech must be 1–60 s',
    'VAD 设置已保存并应用': 'VAD settings saved and applied',
    '请填写 API 地址和模型名': 'Enter the API base URL and model name',
    'AI 设置已保存': 'AI settings saved',
    '文本框为空，没有可总结的内容': 'The text box is empty — nothing to summarize',
    '请先在「AI 总结」页填写 API Key 并保存': 'Set and save an API key on the AI Summary page first',
    '请先在「AI 校正」页填写 API Key 并保存': 'Set and save an API key on the AI correction page first',
    '请先在「AI 总结」页配置 API 地址和模型': 'Configure the API base URL and model on the AI Summary page first',
    '请先在「AI 校正」页配置 API 地址和模型': 'Configure the API base URL and model on the AI correction page first',
    'AI 总结完成，已复制到剪贴板': 'Summary complete, copied to the clipboard',
    '请先添加或选择一个 ASR 服务': 'Add or select an ASR service first',
    '当前服务已在使用该模型': 'The current service already uses this model',
    '全局快捷键已移除': 'Global shortcut removed',
    '还没有配置 ASR 服务': 'No ASR service configured yet',
    '选中的 ASR 服务未启动，请先启动服务': 'The selected ASR service is not running — start it first',
    '已复制到剪贴板': 'Copied to the clipboard',
    '已注入文本': 'Text injected',
    '已复制到剪贴板，请按 Ctrl+V 粘贴': 'Copied — press Ctrl+V to paste',
    '已复制到剪贴板（注入已禁用）': 'Copied to clipboard (injection disabled)',
    '已复制到剪贴板，请按 Ctrl+V': 'Copied — press Ctrl+V',
    "未识别的发行版，请按提示命令手动安装": "Unsupported distribution — copy the shown command and install manually",
    "缺少 pkexec（无法弹出管理员授权窗口），请按命令手动执行": "pkexec is missing (cannot show the authorisation dialog) — run the shown command manually",
    "ydotool 安装完成": "ydotool installed",
    "ydotool 安装失败（详见日志）": "ydotool install failed (see Logs)",
    "修复 ydotool 失败（详见日志）": "ydotool repair failed (see Logs)",
    "Docker 安装/修复完成": "Docker installed / repaired",
    "Docker 安装/修复失败（详见日志）；也可以按提示命令在终端手动执行": "Docker install/repair failed (see Logs); you can also run the shown command in a terminal",
    "插件清单里没有这个插件": "No such plugin in the index",
    "只能卸载已安装的插件": "Only installed plugins can be uninstalled",
  },
};

const I18N_BACKEND_PATTERNS = {
  en: [
    [/^应用失败：(.*)$/s, 'Apply failed: $1'],
    [/^安装失败：(.*)$/s, 'Install failed: $1'],
    [/^启动失败：(.*)$/s, 'Failed to start: $1'],
    [/^端口无效，请输入 1024–65535 之间的数字$/s, 'Invalid port — enter a number between 1024 and 65535'],
    [/^端口未变化（(.+)）$/s, 'Port unchanged ($1)'],
    [/^端口 (.+) 已被 ASR 服务「(.+)」使用$/s, 'Port $1 is already used by ASR service "$2"'],
    [/^端口 (.+) 已被占用，请换一个端口$/s, 'Port $1 is already in use — pick another one'],
    [/^已保存端口 (.+)，容器已重建$/s, 'Port $1 saved, container recreated'],
    [/^已保存端口 (.+)（容器尚未创建，下次启动生效）$/s, 'Port $1 saved (container not created yet; takes effect next start)'],
    [/^保存端口失败：(.*)$/s, 'Failed to save port: $1'],
    [/^已保存云端模型：(.+)$/s, 'Cloud model saved: $1'],
    [/^已添加云端模型：(.+)$/s, 'Cloud model added: $1'],
    [/^已删除云端模型：(.+)$/s, 'Cloud model deleted: $1'],
    [/^已切换到 (.+)$/s, 'Switched to $1'],
    [/^已清理 (\d+) 个无效的自定义快捷键条目（它们会导致系统快捷键设置打不开）$/s, 'Removed $1 invalid custom-keybinding entries (they break the system keyboard shortcuts panel)'],
    [/^无法打开浏览器，请手动访问：(.+)$/s, 'Could not open a browser — visit: $1'],
    [/^注入方式已切换为：(.+)$/s, 'Injection method switched to: $1'],
    [/^该模型是当前使用的本地模型，请先切换再删除$/s, 'This is the local model in use — switch before deleting'],
    [/^停止失败：(.*)$/s, 'Failed to stop: $1'],
    [/^切换失败：(.*)$/s, 'Switch failed: $1'],
    [/^下载失败：(.*)$/s, 'Download failed: $1'],
    [/^创建服务目录失败：(.*)$/s, 'Failed to create the service directory: $1'],
    [/^AI 总结失败：(.*)$/s, 'AI summary failed: $1'],
    [/^写入快捷键列表失败：(.*)$/s, 'Failed to update the shortcut list: $1'],
    [/^设置快捷键 (.+) 失败：(.*)$/s, 'Failed to set shortcut $1: $2'],
    [/^实时识别失败：(.*)$/s, 'Live transcription failed: $1'],
    [/^无法启动录音：(.*)$/s, 'Cannot start recording: $1'],
    [/^(.+) 下载完成$/s, '$1 download complete'],
    [/^(.+) 已删除$/s, '$1 deleted'],
    [/^已将 AI 总结接口设为本地 (.+)$/s, 'AI summary endpoint set to local $1'],
    [/^正在启动 (.+)…$/s, 'Starting $1…'],
    [/^正在停止 (.+)…$/s, 'Stopping $1…'],
    [/^(.+) 已启动$/s, '$1 started'],
    [/^(.+) 已停止$/s, '$1 stopped'],
    [/^端口 (\d+) 已被其他服务占用$/s, 'Port $1 is already used by another service'],
    [/^已添加服务「(.+)」，请点击「安装环境」$/s, 'Service "$1" added — click "Install environment"'],
    [/^快捷键已注册：(.+)$/s, 'Shortcut registered: $1'],
    [/^替换词典已保存（(\d+) 条）$/s, 'Replacement dictionary saved ($1 rules)'],
    [/^插件需要更新的应用（API v(.+)）$/s, 'This plugin needs a newer app (plugin API v$1)'],
    [/^插件正被服务「(.+)」使用，请先切换模型$/s, 'Plugin is used by service(s) "$1" — switch models first'],
    [/^插件已卸载：(.+)$/s, 'Plugin uninstalled: $1'],
    [/^插件安装失败：(.+)$/s, 'Plugin install failed: $1'],
    [/^插件卸载失败：(.+)$/s, 'Plugin uninstall failed: $1'],
  ],
};

let i18nCurrent = 'zh';
const i18nTextOrig = new WeakMap();
const i18nAttrOrig = new WeakMap();

function i18nDetect() {
  try {
    const saved = localStorage.getItem(I18N_STORE_KEY);
    if (saved && I18N_LANGS.includes(saved)) return saved;
  } catch (e) {
    /* localStorage 不可用时忽略 */
  }
  const nav = (typeof navigator !== 'undefined' && (navigator.language || navigator.userLanguage)) || 'zh';
  return String(nav).toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

function i18nLang() {
  return i18nCurrent;
}

/* 取译文：key 是中文原文，vars 替换 {x} 占位；没有译文时原样返回 */
function t(key, vars) {
  let s = key;
  if (i18nCurrent !== 'zh') {
    const dict = I18N_STRINGS[i18nCurrent];
    if (dict && Object.prototype.hasOwnProperty.call(dict, key)) s = dict[key];
  }
  if (vars) {
    for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(String(vars[k]));
  }
  return s;
}

/* 模型描述：英文环境按模型 id 覆盖，没有就退回后端给的中文描述 */
function tModelDesc(id, fallback) {
  const dict = I18N_MODEL_DESC[i18nCurrent];
  if (dict && id && Object.prototype.hasOwnProperty.call(dict, id)) return dict[id];
  return fallback || '';
}

/* 后端消息翻译：精确表 → 正则表 → 原文 */
function localizeNative(text) {
  if (typeof text !== 'string' || !text || i18nCurrent === 'zh') return text;
  const exact = I18N_BACKEND_EXACT[i18nCurrent];
  if (exact && Object.prototype.hasOwnProperty.call(exact, text)) return exact[text];
  const rules = I18N_BACKEND_PATTERNS[i18nCurrent] || [];
  for (const [re, rep] of rules) {
    if (re.test(text)) return text.replace(re, rep);
  }
  return text;
}

function i18nTranslateAttrs(el) {
  if (!el || el.nodeType !== 1 || !el.getAttribute) return;
  for (const attr of ['placeholder', 'title', 'aria-label']) {
    const val = el.getAttribute(attr);
    if (val === null) continue;
    let orig;
    let rec = i18nAttrOrig.get(el);
    if (!rec) {
      rec = {};
      i18nAttrOrig.set(el, rec);
    }
    if (!Object.prototype.hasOwnProperty.call(rec, attr)) rec[attr] = val;
    orig = rec[attr];
    const key = orig.trim();
    if (!key) continue;
    const dict = I18N_STRINGS[i18nCurrent] || {};
    const tr = i18nCurrent !== 'zh' && Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : orig;
    if (el.getAttribute(attr) !== tr) el.setAttribute(attr, tr);
  }
}

/* 翻译 root 下所有静态文案（文本节点 + 属性）；可反复调用 */
function applyI18n(root) {
  const scope = root || document;
  if (!scope || typeof document === 'undefined') return;
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null);
  const dict = I18N_STRINGS[i18nCurrent] || {};
  let node = walker.nextNode();
  while (node) {
    if (node.nodeType === 3) {
      if (!i18nTextOrig.has(node)) i18nTextOrig.set(node, node.nodeValue);
      const orig = i18nTextOrig.get(node);
      const m = orig.match(/^(\s*)([\s\S]*?)(\s*)$/);
      const key = m ? m[2] : orig;
      if (key && Object.prototype.hasOwnProperty.call(dict, key)) {
        const next = m[1] + dict[key] + m[3];
        if (node.nodeValue !== next) node.nodeValue = next;
      } else if (node.nodeValue !== orig) {
        node.nodeValue = orig;
      }
    } else {
      i18nTranslateAttrs(node);
    }
    node = walker.nextNode();
  }
}

/* 切换语言：存下来、翻译静态文案、派发 asr-lang-change 让页面重新渲染动态内容 */
function setLang(lang, root) {
  if (!I18N_LANGS.includes(lang) || lang === i18nCurrent) {
    if (I18N_LANGS.includes(lang)) applyI18n(root);
    return i18nCurrent;
  }
  i18nCurrent = lang;
  try {
    localStorage.setItem(I18N_STORE_KEY, lang);
  } catch (e) {
    /* 忽略 */
  }
  i18nApplyLangAttr();
  applyI18n(root);
  try {
    document.dispatchEvent(new CustomEvent('asr-lang-change', { detail: { lang } }));
  } catch (e) {
    /* 旧引擎没有 CustomEvent 时忽略 */
  }
  return i18nCurrent;
}

function i18nInit(root) {
  i18nCurrent = i18nDetect();
  i18nApplyLangAttr();
  applyI18n(root);
  return i18nCurrent;
}

function i18nApplyLangAttr() {
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = i18nCurrent === 'zh' ? 'zh-CN' : 'en';
  }
}

/* 语言切换按钮：在 index.html 的侧栏底部 */
function i18nBindToggle(btn) {
  if (!btn) return;
  const render = () => {
    btn.textContent = i18nCurrent === 'zh' ? 'EN' : '中文';
    btn.title = t('切换语言');
  };
  render();
  btn.addEventListener('click', () => {
    setLang(i18nCurrent === 'zh' ? 'en' : 'zh', document);
    render();
  });
  document.addEventListener('asr-lang-change', render);
}
