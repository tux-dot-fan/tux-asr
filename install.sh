#!/bin/bash
# 安装 / 卸载桌面入口。
# 仓库里不写死任何绝对路径：脚本按自身所在目录（跟随符号链接）解析出真实路径，
# 在安装时把解析后的路径写进 ~/.local/share/applications/asr.desktop。
#
# 用法：
#   ./install.sh             安装到应用菜单
#   ./install.sh --uninstall 从应用菜单移除

set -euo pipefail

SELF="$(readlink -f "$0")"
APP_DIR="$(dirname "$SELF")"

DATA_DIR="${XDG_DATA_HOME:-$HOME/.local/share}"
APPS_DIR="$DATA_DIR/applications"
ICONS_DIR="$DATA_DIR/icons/hicolor/scalable/apps"
DESKTOP_FILE="$APPS_DIR/asr.desktop"
ICON_FILE="$ICONS_DIR/asr.svg"

if [ "${1:-}" = "--uninstall" ]; then
  rm -f "$DESKTOP_FILE" "$ICON_FILE"
  update-desktop-database "$APPS_DIR" >/dev/null 2>&1 || true
  echo "已从应用菜单移除：$DESKTOP_FILE"
  exit 0
fi

if [ ! -f "$APP_DIR/launch.sh" ] || [ ! -f "$APP_DIR/asr.desktop" ]; then
  echo "找不到 launch.sh / asr.desktop（当前目录：$APP_DIR）" >&2
  exit 1
fi

mkdir -p "$APPS_DIR" "$ICONS_DIR"
install -m 644 "$APP_DIR/asr.svg" "$ICON_FILE"

# 仓库里的 asr.desktop 用 %k 推导自身目录；复制到 applications/ 后 %k 指向的是
# 安装位置而不是仓库，所以这里把 Exec / Icon / Path 换成安装时解析出的真实路径。
sed -e "s|^Exec=.*|Exec=\"$APP_DIR/launch.sh\"|" \
    -e "s|^Icon=.*|Icon=asr|" \
    -e "s|^Terminal=false|Path=$APP_DIR\\nTerminal=false|" \
    "$APP_DIR/asr.desktop" > "$DESKTOP_FILE"
chmod 755 "$DESKTOP_FILE"

update-desktop-database "$APPS_DIR" >/dev/null 2>&1 || true
gio set "$DESKTOP_FILE" metadata::trusted true 2>/dev/null || true

echo "已安装："
echo "  桌面入口  $DESKTOP_FILE"
echo "  图标      $ICON_FILE"
echo "  Exec      $APP_DIR/launch.sh"
