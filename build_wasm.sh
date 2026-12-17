#!/bin/sh
# web/build_wasm.sh - Rebuild web/ritevm.wasm using wasi-sdk
set -eu

SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$SCRIPT_DIR/.." && pwd)
WASI_SDK="${WASI_SDK:-/var/tmp/wasi-sdk}"

"$WASI_SDK/bin/clang" \
    --sysroot="$WASI_SDK/share/wasi-sysroot" \
    -std=c89 -O2 -Wl,--strip-all -Wall -Wextra -Werror \
    -D_WASI_EMULATED_PROCESS_CLOCKS \
    -o "$SCRIPT_DIR/ritevm.wasm" \
    "$ROOT/rite_load.c" "$ROOT/rite_vm.c" "$ROOT/rite_core.c" \
    "$ROOT/rite_regexp.c" "$ROOT/rite_sql.c" "$ROOT/main.c" \
    -lm -lwasi-emulated-process-clocks

ls -lh "$SCRIPT_DIR/ritevm.wasm"
