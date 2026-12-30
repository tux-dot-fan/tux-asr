#!/bin/sh
# Stop the running tux-asr instance after install/upgrade, and (best effort) relaunch
# the new version in the background (--hidden) so the global shortcut keeps working
# without the user manually reopening the app.
#
# Called by: debian/postinst (configure), debian/prerm (remove), rpm %post / %preun,
#            PKGBUILD post_install / post_upgrade / pre_remove.
# Usage: stop-running-instance.sh [--no-relaunch] [APP_DIR]

set -eu

RELAUNCH=1
if [ "${1:-}" = "--no-relaunch" ]; then
  RELAUNCH=0
  shift
fi

APP_DIR="${1:-/usr/lib/tux-asr}"
SCRIPT="$APP_DIR/asr.js"
# escape dots so the pgrep pattern only matches this install location
ESC_SCRIPT=$(printf '%s' "$SCRIPT" | sed 's/\./\\./g')
PATTERN="gjs -m $ESC_SCRIPT"

is_running() {
  pgrep -f "$PATTERN" >/dev/null 2>&1
}

if ! is_running; then
  exit 0
fi

echo "tux-asr: stopping the running previous instance..."
pkill -f "$PATTERN" >/dev/null 2>&1 || true

i=0
while [ "$i" -lt 15 ]; do
  if ! is_running; then
    break
  fi
  sleep 0.2
  i=$((i + 1))
done
if is_running; then
  pkill -9 -f "$PATTERN" >/dev/null 2>&1 || true
  sleep 0.3
fi

if [ "$RELAUNCH" -ne 1 ]; then
  exit 0
fi

# The desktop user who invoked sudo (scripts themselves run as root).
USER_NAME="${SUDO_USER:-}"
if [ -z "$USER_NAME" ] || [ "$USER_NAME" = "root" ]; then
  USER_NAME="$(logname 2>/dev/null || true)"
fi
case "$USER_NAME" in
  "" | root) USER_NAME="" ;;
esac

if [ -n "$USER_NAME" ] && id -u "$USER_NAME" >/dev/null 2>&1; then
  uid_num=$(id -u "$USER_NAME")
  # systemd-run --user starts the app inside the user's session manager, which already
  # carries WAYLAND_DISPLAY / DISPLAY / DBUS_SESSION_BUS_ADDRESS for the desktop.
  if [ -S "/run/user/$uid_num/bus" ] && [ -x /usr/bin/systemd-run ]; then
    su -s /bin/sh "$USER_NAME" -c \
      "XDG_RUNTIME_DIR=/run/user/$uid_num DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/$uid_num/bus systemd-run --user --quiet --collect --unit=tux-asr-relaunch-$$ /usr/bin/tux-asr --hidden" \
      >/dev/null 2>&1 || true
  fi
fi

sleep 1
if is_running; then
  echo "tux-asr: new version started in the background (shortcut is ready)."
else
  echo "tux-asr: start \"ASR Voice Input\" from the app menu once to re-enable the global shortcut."
fi
exit 0
