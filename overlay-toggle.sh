#!/bin/bash
# 全局快捷键调用的脚本：切换 overlay 的显示/隐藏。
# 优先通过 D-Bus 通知正在运行的应用；如果应用没在跑，就启动它并直接显示 overlay。
# 启动路径按脚本自身所在目录推导，仓库可以放在任意位置。
SELF="$(readlink -f "$0")"
SELF_DIR="$(dirname "$SELF")"

if gdbus call --session \
    --dest local.asrapp.Asr \
    --object-path /local/asrapp/Asr/Control \
    --method local.asrapp.Asr.Control.ToggleOverlay >/dev/null 2>&1; then
  exit 0
fi
# 应用可能已经在运行、只是 D-Bus 控制接口不可用：第二实例会把 activate 转发给主实例，
# 用这个标记文件告诉主实例这次 activate 是要显示浮窗，而不是打开主窗口
RUN_DIR="${XDG_RUNTIME_DIR:-${TMPDIR:-/tmp}}"
: > "$RUN_DIR/asr-overlay-request" 2>/dev/null || true
ASR_START_OVERLAY=1 setsid "$SELF_DIR/launch.sh" >/dev/null 2>&1 < /dev/null &
