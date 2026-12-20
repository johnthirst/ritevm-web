# ritevm — mruby 3.4.0 Ruby Playground & Bytecode VM (WebAssembly)

### ▶ [Try it live in your browser → https://johnthirst.github.io/ritevm-web/](https://johnthirst.github.io/ritevm-web/)

Zero-dependency C89 virtual machine for **mruby 3.x** RITE `0300` bytecode (also tested on **IBM i**, Linux, and Windows), running directly in your browser via WebAssembly (`wasm32-wasi`).

## Features
- **Live Ruby (`.rb`) editor:** Type, edit, or load any Ruby file — compiled in-browser to RITE `0300` bytecode by `mrbc.wasm` (mruby 3.4.0) and executed on `ritevm.wasm`.
- **10 numbered Ruby examples** in [`examples/`](examples/) (`01_HelloWorld.rb` through `10_Mandelbrot.rb`).
- **Precompiled `.mrb` runner** in [`samples/`](samples/) — including Mandelbrot, JSON parser, Scheme/Lisp interpreter, 9×9 Sudoku solver, Struct, Time, Regexp, UTF-8, and a Z-machine v3 interpreter (`zmachine.mrb`) that can run `.z3` interactive fiction stories like Zork.
- **VM tools:** Built-in `--time` execution stats, `-d` RITE `0300` bytecode disassembler, and `--gc-stress` mode.

## Licensing
- `ritevm.wasm`, the web interface (`index.html`, `runner.js`, `ritevm-worker.js`), and `examples/*.rb`: Copyright © 2026 John Hirst — [All Rights Reserved](LICENSE).
- Third-party components (`mrbc.wasm` from mruby 3.4.0 under the MIT License, and `wasi-libc`): see [THIRD_PARTY_LICENSES.txt](THIRD_PARTY_LICENSES.txt).
