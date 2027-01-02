# tux-asr × tux-im 集成协议（v1）

**目标**：让 tux-asr 识别出的文本优先通过 tux-im（IBus 输入法引擎）直接提交到当前焦点输入框，替代 `wl-copy + ydotool Ctrl+V` 的模拟粘贴；tux-im 不在、没激活、没焦点或任何失败时，tux-asr 自动回退到原来的注入方式。

**核心原则**：两个项目各自独立发布、独立演进、互不依赖。谁都可以单独安装使用；两者同时存在时通过一个版本化的 session D-Bus 接口协作，不共享文件、不互相启动/停止进程、不锁版本。

---

## 0. 命名空间：倒排域名 `fan.tux.*`

我们的域名是 `tux.fan`，所有对外标识统一用**倒排域名** `fan.tux.<project>`（全部小写）：

| 项目 | 应用 ID / session bus 服务名 | 对象路径 | 接口 | desktop 文件 |
|---|---|---|---|---|
| tux-asr | `fan.tux.asr` | `/fan/tux/asr/Control`（控制对象） | `fan.tux.asr.Control` | `fan.tux.asr.desktop` |
| tux-im | `fan.tux.im` | `/fan/tux/im` | `fan.tux.im.v1`（跨项目协议，带版本号） | `fan.tux.im.desktop` |

规则：

1. **服务名 = 应用 ID**：`fan.tux.<project>`（GTK/Adwaita `application_id`、GApplication 注册的 session bus 名字、desktop 文件名、`StartupWMClass`、autostart 文件名都一致）。
2. **对象路径**：把服务名里的 `.` 换成 `/`，再按需加子对象，例如 `fan.tux.asr` → `/fan/tux/asr`，控制对象 `/fan/tux/asr/Control`。
3. **接口名**：`<服务名>.<InterfaceName>`；**跨项目协议**额外带版本后缀（`fan.tux.im.v1`），**项目自有控制接口**不带版本（`fan.tux.asr.Control`）。
4. **版本升级**：破坏性变更开 `fan.tux.im.v2`（对象路径仍可为 `/fan/tux/im`，或按需 `/fan/tux/im/v2`），旧接口保留至少一个过渡周期。
5. **本项目内部运行文件**（可选）：例如 tux-asr 的 overlay 触发标记文件叫 `$XDG_RUNTIME_DIR/fan.tux.asr-overlay-request`。
6. **用户数据目录不变**：`~/.config/asr-app`、`~/.local/share/asr-app`、`~/.cache/asr-app` 是历史存储路径，为避免升级丢配置/模型，**不随命名空间改名**；只有外部可观测标识（应用 ID / D-Bus / desktop / autostart 文件名）使用 `fan.tux.*`。

**旧命名映射（已废弃，不再探测）**：

| 旧标识 | 新标识 |
|---|---|
| `local.asrapp.Asr`（应用 ID / D-Bus 名字） | `fan.tux.asr` |
| `/local/asrapp/Asr/Control` | `/fan/tux/asr/Control` |
| `local.asrapp.Asr.Control` | `fan.tux.asr.Control` |
| `org.tuxdotfan.TuxIm`（服务名） | `fan.tux.im` |
| `/org/tuxdotfan/TuxIm`（对象路径） | `/fan/tux/im` |
| `org.tuxdotfan.TuxIm.v1`（接口） | `fan.tux.im.v1` |

> 说明：旧 `org.tuxdotfan.*` 命名从未在 tux-im 中落地为可用的 D-Bus 服务（只是协议草案），因此本次直接整体切换，不做双名探测。tux-asr 1.6.0 起只探测 `fan.tux.im`；tux-im 按下面的新名实现即可。

---

## 1. 分工

| 能力 | tux-asr (`fan.tux.asr`) | tux-im (`fan.tux.im`) |
|---|---|---|
| 全局快捷键、overlay 显示 | ✅ 负责 | ❌ 不参与（v1） |
| 录音、音频采集 | ✅ 负责 | ❌ 不参与 |
| ASR 识别（Docker / 模型 / 插件） | ✅ 负责 | ❌ 不参与 |
| 替换词典、AI 校正、AI 总结、历史 | ✅ 负责 | ❌ 不参与 |
| 模型/插件管理、设置 UI | ✅ 负责 | ❌ 不参与 |
| IBus 引擎、输入法模式（拼音/五笔/…） | ❌ 不参与 | ✅ 负责 |
| D-Bus 服务端（状态查询 + 提交文本） | ❌ 只做客户端 | ✅ 负责（`fan.tux.im`） |
| 把最终文本提交到焦点输入框 | 调用方 | ✅ 执行 `commit_text` |
| 注入方式配置与回退逻辑 | ✅ 负责 | ❌ 不参与 |

**传给 tux-im 的文本**：tux-asr 最终要注入的文本（已过替换词典 + 可选 AI 校正，与目前复制/注入的内容完全一致）。tux-im 不做任何改写、纠错、去标点，只负责提交。

---

## 2. 设计原则

1. **无版本互锁**：tux-asr 不依赖 tux-im 包/进程/文件；tux-im 不依赖 tux-asr。两边各自单独安装、单独运行都完整可用。
2. **失败即回退**：任何 D-Bus 错误（服务不存在、超时、方法不存在、参数不匹配、返回 false、进程崩溃）都按「tux-im 不可用」处理，tux-asr 回退原路径，不向用户报错、不打断录音/注入流程。
3. **提交时判断，不提前判断**：录音期间用户可能切换窗口或输入法，必须在 final 文本生成那一刻查询状态并提交。
4. **探测要便宜**：
   - 第一层：session bus 上 `fan.tux.im` 的 name owner 检查（`NameHasOwner` 或 `Gio.bus_watch_name` 缓存，一次本机 D-Bus 往返，亚毫秒级，不会唤醒/阻塞 tux-im 引擎）。
   - 第二层：`GetStatus()`（tux-im 本地内存返回，不做 IBus 往返），超时 200ms。
   - 第三层：`CommitText(text)`，超时 500ms。
   - 不在热路径上调用 `ibus` CLI、不查 GNOME gsettings、不扫进程。
5. **接口版本化**：协议接口名带 `v1`（`fan.tux.im.v1`），破坏性变更另开 `v2` 接口，v1 至少保留一个过渡周期；新增字段/方法只做加法。
6. **命名空间隔离**：每个项目只在自己的 `fan.tux.<project>` 名字/对象下注册服务，不占用对方前缀；D-Bus 名字冲突时只记日志，不影响主功能。

---

## 3. D-Bus 协议（`fan.tux.im`）

- 总线：session bus
- 服务名：`fan.tux.im`
- 对象路径：`/fan/tux/im`
- 接口：`fan.tux.im.v1`
- 协议版本：`1`

### 3.1 方法

#### `GetStatus() -> a{sv}`

立即返回当前状态（tux-im 本地内存，不访问 IBus，不阻塞）。

| 字段 | 类型 | 含义 |
|---|---|---|
| `api_version` | `u` (uint32) | 协议版本，v1 = 1 |
| `enabled` | `b` | tux-im 引擎当前是否启用（`do_enable` 后 true，`do_disable` 后 false） |
| `has_focus` | `b` | 当前是否有获得焦点的输入上下文（`do_focus_in` / `do_focus_out` 维护；若未实现焦点 hook，可用 `client != null` 近似） |
| `engine` | `s` | 引擎名（如 `tux-im`），用于日志/诊断 |
| `capabilities` | `as` | 可选能力列表，v1 为空数组；未来如 `["preedit"]` |

示例（JSON 表达，实际是 D-Bus variant dict）：

```json
{
  "api_version": 1,
  "enabled": true,
  "has_focus": true,
  "engine": "tux-im",
  "capabilities": []
}
```

#### `CommitText(text: s) -> b`

把 `text` 提交到当前获得焦点的 IBus 输入上下文。

- 返回 `true`：tux-im 已启用、有焦点 client，且已把 commit 交给 IBus（单向调用，IBus 没有应用回执）。
- 返回 `false`：未启用 / 无 client / 无焦点 / `text` 为空 / 内部异常。tux-im 绝不能抛 D-Bus 错误给调用方，一律用返回值表达。
- tux-im 必须在 GLib 主循环线程里调用 IBus 的提交（跨线程回调请 `GLib.idle_add` 排队）。
- 不改写文本、不 trim、不处理标点；按传入内容原样提交。

### 3.2 未来预留（v1 不实现，先写进协议避免以后改名）

- `SetPreedit(text: s) -> b`、`ClearPreedit() -> b`：实时预览（需要 `GetStatus.capabilities` 包含 `"preedit"` 才调用）。
- `fan.tux.im.v2` 接口可用于 tux-im 反向控制 tux-asr（如语音模式、开始/停止录音），不属于本协议 v1 范围。

### 3.3 完整 D-Bus XML

```xml
<node>
  <interface name="fan.tux.im.v1">
    <method name="GetStatus">
      <arg name="status" type="a{sv}" direction="out"/>
    </method>
    <method name="CommitText">
      <arg name="text" type="s" direction="in"/>
      <arg name="accepted" type="b" direction="out"/>
    </method>
  </interface>
</node>
```

### 3.4 超时与错误约定（客户端）

| 调用 | 超时 | 失败处理 |
|---|---|---|
| name owner 检查 | 不适用（缓存或 100ms） | 视为不在 → 回退 |
| `GetStatus` | 200ms | 回退 |
| `CommitText` | 500ms | 回退 |

以下情况一律视为「tux-im 不可用」：`NameHasNoOwner`、`ServiceUnknown`、`UnknownMethod`、`UnknownInterface`、`Timeout`、`InvalidArgs`、连接失败、返回 `false`、`api_version` 缺失或 < 1。

---

## 4. tux-im 侧要做的

### 4.1 职责

1. 在 IBus 引擎进程里向 session bus 申请名字 `fan.tux.im`，注册对象 `/fan/tux/im`，实现接口 `fan.tux.im.v1`。
2. 维护状态：
   - `do_enable`：`enabled = true`，记录当前 `client`（`IBus.InputContext`）
   - `do_disable`：`enabled = false`，`client = null`，`has_focus = false`
   - `do_focus_in` / `do_focus_out`（建议实现）：`has_focus = true / false`
3. `GetStatus()`：返回上表字段，纯内存读取，必须立刻返回。
4. `CommitText(text)`：
   - 若 `!enabled || !client || !has_focus || !text` → 返回 `false`
   - 否则把 `IBus.Text.new_from_string(text)` 通过 `client.commit_text(...)` 提交（跨线程用 `GLib.idle_add`），成功交给 IBus 后返回 `true`
   - 任何异常捕获后返回 `false`，绝不抛 D-Bus 错误
5. **不依赖 tux-asr**：没有 tux-asr 时服务照常注册（没人调用而已）；tux-asr 卸载/未安装不影响 tux-im 正常打字。
6. **不写死 tux-asr 的路径/配置**；不读取 tux-asr 的文件；不启动/停止 tux-asr。
7. 名字被占用（例如异常残留另一个实例）只记日志，不影响输入法本身。

### 4.2 建议实现位置（tux-im 仓库）

- 新增模块：`tux_im/ipc/dbus_service.py`（或 `tux_im/commit_service.py`）
- 常量：
  ```python
  TUXIM_BUS_NAME = "fan.tux.im"
  TUXIM_OBJECT_PATH = "/fan/tux/im"
  TUXIM_IFACE = "fan.tux.im.v1"
  TUXIM_API_VERSION = 1
  ```
- 在 `engine.py` 生命周期 hook 里接入（`do_enable` / `do_disable` / `do_focus_in` / `do_focus_out`），所有 hook 继续包 `try/except`，D-Bus 服务出错不能 kill 引擎。
- 使用 `Gio.bus_own_name` + `Gio.DBusConnection.register_object`（GLib 主循环，和 IBus 引擎一致，不引入新依赖）。
- tux-im 自己的应用 ID / desktop 文件请同步使用 `fan.tux.im` / `fan.tux.im.desktop`，不要再使用 `org.tuxdotfan.*`。

### 4.3 tux-im 侧验收测试

- 单测（无需真实 IBus，mock client）：
  - 初始 / `do_disable` 后：`GetStatus.enabled == false`，`CommitText("x")` 返回 false 且不调用 client
  - `do_enable` + `do_focus_in`：`GetStatus` 各字段正确，`CommitText("你好")` 返回 true，client 收到一次 `"你好"`
  - `do_focus_out` 后：`CommitText` 返回 false
  - `CommitText("")` 返回 false，不调用 client
  - client 抛异常时返回 false，不向外抛错
  - `do_disable` 后状态清零
- 联调：tux-im 单独使用时（无 tux-asr）打字一切正常；`gdbus call --session --dest fan.tux.im --object-path /fan/tux/im --method fan.tux.im.v1.GetStatus` 有输出。

---

## 5. tux-asr 侧要做的

### 5.1 职责

1. 抽象注入后端 `injectText(text)`，配置项 `inject.method`：
   - `auto`（默认）：先尝试 tux-im，失败回退原剪贴板 + ydotool 路径
   - `ibus`：只走 tux-im；失败时仍复制到剪贴板并提示（不调 ydotool）
   - `clipboard`：完全保持旧行为
2. 用 GJS `Gio` 实现 D-Bus 客户端：
   - 启动时用 `Gio.bus_watch_name_on_connection` 监听 `fan.tux.im` 的 owner 变化，缓存 `present` 布尔值（热路径零额外调用）
   - 提交时流程：
     ```text
     if method == 'clipboard': clipboardInject(text)
     if !present: fallback(text)           // 名字不在，直接回退
     status = GetStatus(timeout=200ms)     // 失败/超时 -> fallback
     if status.api_version < 1 || !status.enabled || !status.has_focus:
         fallback(text)
     ok = CommitText(text, timeout=500ms)  // 异常/超时 -> fallback
     if ok: log('injected via tux-im (IBus)'); return
     fallback(text)
     ```
   - `fallback(text)`：`auto`/`clipboard` 模式走现有 `wl-copy + ydotool`（无 ydotool 则提示已复制）；`ibus` 模式只 `wl-copy` + 提示「tux-im 不可用，已复制到剪贴板」
3. 所有 D-Bus 调用异步/带超时，不能卡住录音结束流程或 UI；日志记录走了哪条路径及原因（如「tux-im 未运行」「tux-im 未激活/无焦点」「CommitText 返回 false」）。
4. 不新增对 tux-im 包、文件、进程的依赖；不自动启动 tux-im；不修改 tux-im 配置。
5. 除注入后端外，其他行为不变：快捷键、overlay、录音、识别、AI 校正、历史、剪贴板内容（成功走 IBus 时不再覆盖剪贴板）。

### 5.2 tux-asr 自己的对外可观测接口（`fan.tux.asr`）

tux-asr 同样遵循 `fan.tux.*` 命名，供快捷键脚本和调试工具调用：

| 项 | 值 |
|---|---|
| 应用 ID / session bus 服务名 | `fan.tux.asr` |
| 控制对象路径 | `/fan/tux/asr/Control` |
| 接口 | `fan.tux.asr.Control` |
| 方法 | `ToggleOverlay()`、`ShowOverlay()`、`HideOverlay()`（均无参数、无返回值） |

快捷键调用的 `overlay-toggle.sh` 实际命令：

```bash
gdbus call --session --dest fan.tux.asr --object-path /fan/tux/asr/Control --method fan.tux.asr.Control.ToggleOverlay
```

tux-im 不应调用这些方法（v1 协议是单向的：tux-asr → tux-im）；它们只是 tux-asr 自己的桌面集成入口。

### 5.3 tux-asr 侧验收测试

- 用 mock D-Bus 服务（或 GJS harness 注入假 proxy）覆盖矩阵：
  - 名字不在 → 走剪贴板，不调用 GetStatus
  - `GetStatus` 超时 / 报错 / 返回 `enabled=false` / `has_focus=false` / `api_version=0` → 走剪贴板
  - `CommitText` 返回 true → 不写剪贴板、不调 ydotool
  - `CommitText` 返回 false / 超时 / `UnknownMethod` → 走剪贴板
  - 连续多次调用、tux-im 中途消失 → 不崩、不卡
- 联调手工清单：
  1. 只装 tux-asr：识别后仍按旧方式粘贴/提示
  2. 只装 tux-im：正常打字不受影响
  3. 两者都跑 + tux-im 激活 + 焦点在 GTK 输入框：触发语音 → 文字直接出现在输入框，剪贴板未被改，日志显示 IBus 路径
  4. 切到其它输入法（tux-im 非激活）→ 回退剪贴板
  5. 录音中途切窗口 / 切输入法 → final 时按当时状态决定，不崩
  6. 杀掉 tux-im 进程 → 自动回退

---

## 6. 兼容与演进规则

- **不互锁**：两仓库不共享版本号、不互相加包依赖、不检查对方版本号；只通过本 D-Bus 接口通信。
- **接口版本**：`fan.tux.im.v1` 字段/方法只增不改；破坏性变更开 `fan.tux.im.v2`，v1 保留至少一个过渡周期。
- **命名空间稳定**：`fan.tux.im` / `fan.tux.asr` 是项目永久标识，不随内部重构改名；新增能力用新接口/新字段，不更换服务名和对象路径。
- **向前兼容**：`GetStatus` 返回 dict 中未知字段客户端忽略；新能力通过 `capabilities` 声明，客户端只在支持时使用。
- **缺失即降级**：任何一方缺失、旧版本、报错、超时，都回退到各自原有行为，用户无感。
- **实现语言无关**：协议只有 D-Bus，tux-im 用 Python/Gio，tux-asr 用 GJS/Gio，互不 import、不共享代码。

---

## 7. 边界与已知限制

- IBus `commit_text` 是单向调用，没有「目标应用已插入」的回执；`CommitText` 返回 true 只代表 tux-im 已启用、有焦点上下文并把文本交给 IBus。只读输入框等极端情况可能没有实际插入。
- 只有 tux-im 是当前激活的 IBus 引擎且焦点在输入上下文时才能提交；用户使用其它输入法或焦点不在输入框时回退。
- 部分不经过 IBus 的应用（游戏、个别终端）即使 tux-im 激活也可能收不到，回退路径仍保留。
- 录音期间切换焦点：final 文本会提交到当时获得焦点的窗口（与现在 ydotool 粘贴语义一致）。
- v1 不做 preedit（实时预览仍由 tux-asr overlay 显示）；v2 再讨论。

---

## 8. 给 tux-im agent 的任务清单（照此实现即可）

1. 在 tux-im 仓库新增 D-Bus 服务模块（建议 `tux_im/ipc/dbus_service.py`），常量见 §4.2（`fan.tux.im` / `/fan/tux/im` / `fan.tux.im.v1`）。
2. 在引擎进程里 own name `fan.tux.im`，注册 `/fan/tux/im`，实现 `fan.tux.im.v1` 的 `GetStatus` 和 `CommitText`（XML 见 §3.3）。
3. 在 `engine.py` 的 `do_enable` / `do_disable` 以及 `do_focus_in` / `do_focus_out` 中更新状态（不存在的 hook 需补上，全部包 `try/except`）。
4. `CommitText` 只在 `enabled && client && has_focus && text` 时调用 `client.commit_text(IBus.Text.new_from_string(text))` 并返回 true，否则返回 false；异常一律吞掉返回 false；主循环线程安全。
5. 不引入对 tux-asr 的任何依赖、不读它的文件、不启动它；没有 tux-asr 时服务照常存在。
6. 按 §4.3 写单测（mock client 覆盖 enabled/focus/text 矩阵 + 异常），跑通现有测试（ruff/mypy/pytest）。
7. 用 `gdbus call --session --dest fan.tux.im --object-path /fan/tux/im --method fan.tux.im.v1.GetStatus` 验证服务可查。
8. 把 tux-im 的应用 ID / desktop 文件统一到 `fan.tux.im` / `fan.tux.im.desktop`（如原本用了 `org.tuxdotfan.*` 一并改掉）。
9. 在 tux-im README / 文档里加一小节「与 tux-asr 的 D-Bus 集成」，链接本文档。

## 9. 给 tux-asr 的任务清单（已于 1.6.0 完成）

1. 注入后端抽象 + `inject.method` 配置（`auto` / `ibus` / `clipboard`，默认 `auto`）。
2. GJS `Gio` D-Bus 客户端：name owner 监听缓存 + `GetStatus`（200ms）+ `CommitText`（500ms），按 §5.1 流程实现回退与日志。
3. 保持原剪贴板 + ydotool 路径作为回退，行为不变；成功走 IBus 时不覆盖剪贴板。
4. 按 §5.3 写 mock 测试并跑手工联调清单。
5. 在设置/文档里说明注入方式，日志能看出走了哪条路径。
6. 自身标识全部切换到 `fan.tux.asr`（应用 ID、控制对象 `/fan/tux/asr/Control`、接口 `fan.tux.asr.Control`、desktop/autostart 文件名）；旧 autostart 文件自动迁移到 `fan.tux.asr.desktop`。

---

## 10. 协议速查

- 命名空间：`fan.tux.*`（倒排域名）
- tux-im 服务名：`fan.tux.im`
- tux-im 对象路径：`/fan/tux/im`
- tux-im 接口：`fan.tux.im.v1`
- tux-im 方法：`GetStatus() -> a{sv}`、`CommitText(s) -> b`
- 版本：`api_version = 1`
- 探测顺序：name owner（缓存）→ GetStatus（200ms）→ CommitText（500ms）→ 失败回退旧方式
- tux-asr 服务名：`fan.tux.asr`
- tux-asr 控制对象：`/fan/tux/asr/Control`，接口 `fan.tux.asr.Control`（`ToggleOverlay` / `ShowOverlay` / `HideOverlay`）
- 手动验证：
  ```bash
  gdbus call --session --dest fan.tux.im --object-path /fan/tux/im --method fan.tux.im.v1.GetStatus
  ```
