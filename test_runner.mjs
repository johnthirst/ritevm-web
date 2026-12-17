import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const web = path.dirname(fileURLToPath(import.meta.url));
const wasmtime = process.env.WASMTIME || String.raw`C:\jthjava\jthwasm\wasmtime.exe`;
const wasmPath = path.join(web, "ritevm.wasm");
const workerSource = readFileSync(path.join(web, "ritevm-worker.js"), "utf8");

async function browserRun(mrbBytes, flags = [], stdin = "", progArgs = [], extraFiles = []) {
  const messages = [];
  const context = vm.createContext({
    TextEncoder, TextDecoder, Uint8Array, DataView, Map, BigInt, WebAssembly, Date, Math,
    performance,
    fetch: async () => ({
      ok: true,
      arrayBuffer: async () => Uint8Array.from(readFileSync(wasmPath)).buffer
    }),
    postMessage: (msg) => messages.push(msg)
  });
  vm.runInContext(workerSource, context);
  await context.onmessage({
    data: { mrb: Uint8Array.from(mrbBytes).buffer, flags, progArgs, extraFiles, stdin }
  });
  const done = messages.find((m) => m.type === "done");
  return {
    output: messages.filter((m) => m.type === "output").map((m) => m.text).join(""),
    code: done ? done.code : -1,
    status: done ? done.message : "missing done"
  };
}

const samples = [
  "18_mandelbrot.mrb",
  "19_json.mrb",
  "20_lisp.mrb",
  "21_sudoku.mrb",
  "24_struct.mrb",
  "25_time.mrb",
  "no_mruby_regexp.mrb",
  "no_mruby_utf8.mrb"
];

for (const name of samples) {
  test(`browser worker matches Wasmtime: ${name}`, async () => {
    const samplePath = path.join(web, "samples", name);
    const mrb = readFileSync(samplePath);
    const expected = execFileSync(
      wasmtime,
      [`--dir=${path.join(web, "samples")}::/samples`, wasmPath, `/samples/${name}`],
      { encoding: "utf8" }
    );
    const actual = await browserRun(mrb);
    assert.equal(actual.code, 0, actual.status);
    assert.equal(actual.output, expected);
  });
}

test("browser worker supports -d disassembler", async () => {
  const mrb = readFileSync(path.join(web, "samples", "18_mandelbrot.mrb"));
  const actual = await browserRun(mrb, ["-d"]);
  assert.equal(actual.code, 0);
  assert.match(actual.output, /irep #0/);
});

test("browser worker supports --time flag", async () => {
  const mrb = readFileSync(path.join(web, "samples", "18_mandelbrot.mrb"));
  const actual = await browserRun(mrb, ["--time"]);
  assert.equal(actual.code, 0);
  assert.match(actual.output, /=== Timing: exec=/);
});

const zorkDir = String.raw`C:\jthjava\rvlinux\tests`;
if (existsSync(path.join(zorkDir, "czech.z3"))) {
  test("browser worker runs zmachine.mrb + czech.z3 (368 tests)", async () => {
    const mrb = readFileSync(path.join(web, "samples", "zmachine.mrb"));
    const czech = readFileSync(path.join(zorkDir, "czech.z3"));
    const actual = await browserRun(mrb, [], "", ["czech.z3"], [{ name: "czech.z3", bytes: Uint8Array.from(czech).buffer }]);
    assert.equal(actual.code, 0, actual.status);
    assert.match(actual.output, /Passed: 349, Failed: 0, Print tests: 19/);
  });
}

if (existsSync(path.join(zorkDir, "zork1.z3"))) {
  test("browser worker runs zmachine.mrb + zork1.z3 with stdin commands", async () => {
    const mrb = readFileSync(path.join(web, "samples", "zmachine.mrb"));
    const zork = readFileSync(path.join(zorkDir, "zork1.z3"));
    const cmd = "open mailbox\ntake leaflet\nread leaflet\nquit\ny\n";
    const actual = await browserRun(mrb, [], cmd, ["-s", "12345", "zork1.z3"], [{ name: "zork1.z3", bytes: Uint8Array.from(zork).buffer }]);
    assert.equal(actual.code, 0, actual.status);
    assert.match(actual.output, /WELCOME TO ZORK!/);
  });
}
