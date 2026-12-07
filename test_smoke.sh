#!/usr/bin/env bash
set -euo pipefail
make
# Dummy video driver allows CI/headless sandbox verification without a desktop display.
timeout 3s env SDL_VIDEODRIVER=dummy ./yulin_native >/tmp/yulin_sdl_smoke.log 2>&1 || status=$?
status=${status:-0}
if [[ "$status" -ne 124 && "$status" -ne 0 ]]; then
  cat /tmp/yulin_sdl_smoke.log
  exit "$status"
fi
printf 'SDL2 window/render loop smoke test passed\n'
