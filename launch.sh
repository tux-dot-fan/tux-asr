#!/bin/bash
# 桌面入口启动包装脚本：记录启动环境和输出，便于排查从桌面/文件管理器启动的问题。
# 用法：由 asr.desktop 的 Exec 调用；也可以直接在终端运行 ./launch.sh 对比。
# 路径按脚本自身所在目录推导（跟随符号链接），仓库可以放在任意位置。

SELF="$(readlink -f "$0")"
SELF_DIR="$(dirname "$SELF")"

LOG_DIR="${XDG_CACHE_HOME:-$HOME/.cache}/asr-app"
LOG_FILE="$LOG_DIR/launch.log"
mkdir -p "$LOG_DIR"

{
  echo "=== $(date -Is) desktop launch ==="
  echo "PWD=$PWD"
  echo "PATH=$PATH"
  echo "DISPLAY=$DISPLAY WAYLAND_DISPLAY=$WAYLAND_DISPLAY XDG_RUNTIME_DIR=$XDG_RUNTIME_DIR"
  echo "XDG_CURRENT_DESKTOP=$XDG_CURRENT_DESKTOP DBUS_SESSION_BUS_ADDRESS=$DBUS_SESSION_BUS_ADDRESS"
  echo "args: $*"
} >> "$LOG_FILE" 2>&1

exec >> "$LOG_FILE" 2>&1
exec /usr/bin/gjs -m "$SELF_DIR/asr.js" "$@"
