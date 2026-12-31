# 模型插件（plugins）

`plugins/` 是 ASR 模型的来源。应用不把模型写死在代码里，而是读取这里的清单：

- `index.json` —— 插件目录（应用按 `https://raw.githubusercontent.com/tux-dot-fan/tux-asr/main/plugins/index.json` 拉取，失败回退 `cdn.jsdelivr.net`；也内置一份在安装包里当离线快照）。
- `<id>.json` —— 单个插件清单（模型文件 URL、大小、sha256、类型、是否能热词等）。

目录条目用 `"bundled": true/false` 区分两类：

- `bundled: true`（内置）：随安装包提供清单，已下载的显示在 ASR 引擎页的「已安装模型」里；未下载的内置模型也可以在「模型库」弹窗里下载；当前是 5 个 ASR 模型 + 2 个本地 LLM（qwen3-0.6b / 1.7b）。
- `bundled: false`（目录插件）：只列在在线目录里，用户在「模型库」弹窗里点「安装」时才下载清单和文件。当前目录里有 whisper-tiny / whisper-base / whisper-medium / zipformer-en（ASR）和 qwen3-4b / qwen3-8b（本地 LLM）。它们的清单也放在 `plugins/` 下，靠 `manifestSha256` 校验。

内置模型（`sense-voice` / `paraformer-zh` / `paraformer-zh-small` / `whisper-small` / `zipformer-zh`）和目录插件（`whisper-tiny` / `whisper-base` / `whisper-medium` / `zipformer-en` / `qwen3-4b` / `qwen3-8b`）都由 `scripts/gen-plugins.py` 生成。安装包里带一份内置清单，所以断网也能直接用；目录插件只在用户点「安装」时下载。第三方模型只需在 `index.json` 里加一条（`bundled: false`），「模型库」弹窗里就会出现「安装 / 更新 / 卸载」。

## 接口版本（`apiVersion`）

- 当前插件 API 版本：**1**（应用里 `PLUGIN_API_VERSION = 1`）。
- `index.json` 和每个插件清单都要写 `"apiVersion": 1`；不匹配的条目在应用里显示「需要更新应用」，不会被安装或加载。

## `index.json`

```json
{
  "apiVersion": 1,
  "updated": "2026-12-30",
  "plugins": [
    {
      "id": "zipformer-zh",
      "kind": "asr-model",
      "bundled": true,
      "apiVersion": 1,
      "version": "1.0.0",
      "name": "Zipformer zh",
      "description": { "zh": "…", "en": "…" },
      "sizeBytes": 74804122,
      "capabilities": ["zh", "hotwords"],
      "manifest": "zipformer-zh.json",
      "manifestSha256": "<sha256 of zipformer-zh.json>"
    }
  ]
}
```

- `manifest` 是相对 `index.json` 的路径（也接受绝对 URL）。
- `manifestSha256` 校验清单文件本身；文件级校验见下面的 `sha256`。
- 和内置插件同 `id` 的远程条目会被忽略（内置优先）。
- `version` 比已装版本高时，界面显示「可更新」。

## `<id>.json`（插件清单）

```json
{
  "apiVersion": 1,
  "id": "zipformer-zh",
  "kind": "asr-model",
  "version": "1.0.0",
  "type": "transducer",
  "quantization": "int8",
  "hotwords": true,
  "capabilities": ["zh", "hotwords"],
  "name": { "zh": "Zipformer zh", "en": "Zipformer zh" },
  "desc": { "zh": "…", "en": "…" },
  "files": [
    {
      "path": "zipformer-zh/encoder.int8.onnx",
      "url": "https://huggingface.co/…/encoder-epoch-12-avg-4.int8.onnx",
      "sizeBytes": 68778564,
      "minBytes": 62914560,
      "sha256": "…"
    }
  ]
}
```

字段说明：

- `kind`：`asr-model`（识别模型，默认）或 `llm-model`（本地 llama.cpp 的 GGUF 模型，见下）。
- `type`：仅 `asr-model` 需要，`sense_voice` / `paraformer` / `whisper` / `transducer`（对应 `template/app.py` 支持的四种 sherpa-onnx 解码方式；`env` 由应用按 type 自动生成）。
- `files[].path`：`asr-model` 下是相对共享模型目录 `~/.local/share/asr-app/models/` 的路径，不允许 `..` 或绝对路径；`llm-model` 下是单个文件名（不能带 `/`），落在 `~/.local/share/asr-app/llm/`。
- `minBytes`：完整性下限（下载后小于它直接报错，可避免 404 页面被当成模型文件）。
- `sizeBytes`：显示用的大小；下载进度也用它做除数。
- `sha256`：可选；有就在下载完成后校验，不匹配删除重下。
- `hotwords`：只有 `transducer` 模型支持解码期热词（词典里的纯汉字词条会同步成 `hotwords.txt`）。
- `script`（可选，见下）。

### `llm-model`（本地 LLM）清单

本地 LLM 模型（Qwen3 GGUF）也是插件，只是 `kind` 不同：

```json
{
  "apiVersion": 1,
  "id": "qwen3-0.6b",
  "kind": "llm-model",
  "version": "1.0.0",
  "capabilities": ["local-llm", "qwen3"],
  "name": { "zh": "Qwen3-0.6B（Q4_K_M）", "en": "Qwen3-0.6B (Q4_K_M)" },
  "desc": { "zh": "…", "en": "…" },
  "files": [
    {
      "path": "Qwen3-0.6B-Q4_K_M.gguf",
      "url": "https://huggingface.co/…/Qwen3-0.6B-Q4_K_M.gguf",
      "sizeBytes": 396705472,
      "minBytes": 377487360,
      "sha256": "…"
    }
  ]
}
```

- `files` 必须恰好 1 项，`path` 只能是文件名（下载到 `~/.local/share/asr-app/llm/<path>`）。
- 这类条目在「模型库」弹窗的本地 LLM 标签页、以及「AI 校正 → 更换 / 管理模型 → 本地模型」里列出，可下载 / 删除 / 选为当前校对模型；已装插件带「插件」标签。
- 本地 LLM 插件目前不支持脚本钩子（`script` 仅对 `asr-model` 生效）。

## 可选脚本钩子（`plugin.js`）

清单可以不写，也可以显式声明：

```json
"script": {
  "path": "plugin.js",
  "url": "https://raw.githubusercontent.com/tux-dot-fan/tux-asr/main/plugins/<id>/plugin.js",
  "sha256": "…"
}
```

- 安装插件时按 `url` 下载到 `~/.local/share/asr-app/plugins/<id>/plugin.js` 并校验 `sha256`；没声明 `script` 时，如果目录里直接有 `plugin.js` 也会在启动/安装时探测。
- 通过 GJS 的 `await import(fileUrl + '?t=' + Date.now())` 动态加载；导出的 `apiVersion` 必须等于 1，否则拒绝加载。

```js
// plugin.js
export const apiVersion = 1;

/** 可选：同步返回额外环境变量，合并进容器的 environment */
export function env(ctx) {
  return { MY_PLUGIN_FLAG: '1' };
}

/** 可选：安装完成 / 卸载前调用（可异步） */
export async function onInstall(ctx) {
  ctx.log('installed');
}
export async function onUninstall(ctx) {
  ctx.log('bye');
}
```

`ctx` 内容：`{ apiVersion, modelId, modelsDir, pluginDir, appDir, log(msg), services }`。

⚠️ 脚本在应用进程里运行，**没有沙箱**（权限等同于应用本身）。所以只安装你信任的来源的插件；官方目录里的插件由仓库的 `index.json` 统一下发并带 `sha256` 校验。

## 发布一个第三方插件

1. 写好 `<id>.json`（和可选的 `plugin.js`），传到可访问的地址（例如 GitHub 上的 `plugins/` 目录）。
2. 在 `index.json` 的 `plugins` 里加一条：`id`、`apiVersion: 1`、`version`、`name`、`description`、`sizeBytes`、`manifest`（相对路径或完整 URL）、`manifestSha256`。
3. 应用里点「检查更新」，看到条目后点「安装」即可。

内置模型用脚本生成（会从上游 HEAD/API 读取真实大小和 sha256，并校验 `minBytes` 不小于真实大小）：

```bash
python3 scripts/gen-plugins.py
```
