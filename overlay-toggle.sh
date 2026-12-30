#!/bin/bash
# 全局快捷键调用的脚本：切换 overlay 的显示/隐藏。
# 优先通过 D-Bus 通知正在运行的应用；如果应用没在跑，就启动它并直接显示 overlay。
if gdbus call --session \
    --dest local.asrapp.Asr \
    --object-path /local/asrapp/Asr/Control \
    --method local.asrapp.Asr.Control.ToggleOverlay >/dev/null 2>&1; then
  exit 0
fi
ASR_START_OVERLAY=1 setsid /home/dean/Code/research/asr/launch.sh >/dev/null 2>&1 < /dev/null &
