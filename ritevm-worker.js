"use strict";

const EBADF = 8, EINVAL = 28, ENOENT = 44;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const outDecoders = [null, new TextDecoder(), new TextDecoder()];

let memory = null;
let outBuf = "";
const moduleCache = new Map();

class ProcExit extends Error {
  constructor(code) {
    super("exit " + code);
    this.code = code;
  }
}

function flush() {
  if (outBuf) {
    postMessage({ type: "output", text: outBuf });
    outBuf = "";
  }
}

function writeOut(fd, bytes) {
  outBuf += outDecoders[fd].decode(bytes, { stream: true });
  if (outBuf.includes("\n") || outBuf.length >= 1024) flush();
}

function view() {
  return new DataView(memory.buffer);
}

function makeWasi(args, initialFiles, stdinText) {
  const argBytes = args.map((s) => encoder.encode(s + "\0"));
  const stdinBytes = encoder.encode(stdinText || "");
  let stdinPos = 0;

  const files = new Map();
  for (const [name, bytes] of initialFiles.entries()) {
    files.set(name, new Uint8Array(bytes));
  }
  const fds = new Map();
  let nextFd = 4;

  function cleanPath(ptr, len) {
    const raw = decoder.decode(new Uint8Array(memory.buffer, ptr, len));
    return raw.replace(/^\.\//, "").replace(/^\/+/, "");
  }

  function writeFilestat(ptr, size, filetype) {
    const v = view();
    new Uint8Array(memory.buffer, ptr, 64).fill(0);
    v.setUint8(ptr + 16, filetype);
    v.setBigUint64(ptr + 32, BigInt(size), true);
  }

  const wasi = {
    args_sizes_get(argcPtr, argvBufSizePtr) {
      const v = view();
      let total = 0;
      for (const b of argBytes) total += b.length;
      v.setUint32(argcPtr, argBytes.length, true);
      v.setUint32(argvBufSizePtr, total, true);
      return 0;
    },
    args_get(argvPtr, argvBufPtr) {
      const v = view();
      const mem = new Uint8Array(memory.buffer);
      let off = argvBufPtr;
      for (let i = 0; i < argBytes.length; i++) {
        v.setUint32(argvPtr + i * 4, off, true);
        mem.set(argBytes[i], off);
        off += argBytes[i].length;
      }
      return 0;
    },
    environ_sizes_get(countPtr, bufSizePtr) {
      const v = view();
      v.setUint32(countPtr, 0, true);
      v.setUint32(bufSizePtr, 0, true);
      return 0;
    },
    environ_get() {
      return 0;
    },
    clock_time_get(clockId, _precision, timePtr) {
      const v = view();
      let ns;
      if (clockId === 0) {
        ns = BigInt(Date.now()) * 1000000n;
      } else {
        const ms = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
        ns = BigInt(Math.round(ms * 1000000));
      }
      v.setBigUint64(timePtr, ns, true);
      return 0;
    },
    random_get(bufPtr, bufLen) {
      const out = new Uint8Array(memory.buffer, bufPtr, bufLen);
      for (let i = 0; i < bufLen; i++) out[i] = (Math.random() * 256) | 0;
      return 0;
    },
    fd_prestat_get(fd, bufPtr) {
      if (fd !== 3) return EBADF;
      const v = view();
      v.setUint8(bufPtr, 0); /* PREOPENTYPE_DIR */
      v.setUint32(bufPtr + 4, 1, true); /* "." */
      return 0;
    },
    fd_prestat_dir_name(fd, pathPtr, pathLen) {
      if (fd !== 3 || pathLen < 1) return EBADF;
      new Uint8Array(memory.buffer, pathPtr, 1)[0] = 46; /* '.' */
      return 0;
    },
    path_filestat_get(dirfd, _flags, pathPtr, pathLen, statPtr) {
      if (dirfd !== 3) return EBADF;
      const name = cleanPath(pathPtr, pathLen);
      if (name === "." || name === "") {
        writeFilestat(statPtr, 0, 3);
        return 0;
      }
      const data = files.get(name);
      if (!data) return ENOENT;
      writeFilestat(statPtr, data.length, 4);
      return 0;
    },
    path_open(dirfd, _dirflags, pathPtr, pathLen, oflags, _fsRightsBase, _fsRightsInh, _fdflags, openedFdPtr) {
      if (dirfd !== 3) return EBADF;
      const name = cleanPath(pathPtr, pathLen);
      const create = (oflags & 1) !== 0; /* O_CREAT */
      const trunc = (oflags & 8) !== 0;  /* O_TRUNC */
      let data = files.get(name);
      if (!data) {
        if (!create) return ENOENT;
        data = new Uint8Array(0);
        files.set(name, data);
      } else if (trunc) {
        data = new Uint8Array(0);
        files.set(name, data);
      }
      const fd = nextFd++;
      fds.set(fd, { name, data, pos: 0 });
      view().setUint32(openedFdPtr, fd, true);
      return 0;
    },
    fd_fdstat_get(fd, statPtr) {
      const v = view();
      new Uint8Array(memory.buffer, statPtr, 24).fill(0);
      if (fd <= 2) {
        v.setUint8(statPtr, 2); /* CHARACTER_DEVICE */
      } else if (fd === 3) {
        v.setUint8(statPtr, 3); /* DIRECTORY */
      } else if (fds.has(fd)) {
        v.setUint8(statPtr, 4); /* REGULAR_FILE */
      } else {
        return EBADF;
      }
      v.setBigUint64(statPtr + 8, 0xffffffffffffffffn, true);
      v.setBigUint64(statPtr + 16, 0xffffffffffffffffn, true);
      return 0;
    },
    fd_filestat_get(fd, statPtr) {
      if (fd <= 2) { writeFilestat(statPtr, 0, 2); return 0; }
      if (fd === 3) { writeFilestat(statPtr, 0, 3); return 0; }
      const h = fds.get(fd);
      if (!h) return EBADF;
      writeFilestat(statPtr, h.data.length, 4);
      return 0;
    },
    fd_fdstat_set_flags() {
      return 0;
    },
    fd_advise() {
      return 0;
    },
    fd_tell(fd, offPtr) {
      const h = fds.get(fd);
      if (!h) return EBADF;
      view().setBigUint64(offPtr, BigInt(h.pos), true);
      return 0;
    },
    fd_read(fd, iovs, count, nreadPtr) {
      const v = view();
      let total = 0;
      if (fd === 0) {
        for (let i = 0; i < count; i++) {
          const ptr = v.getUint32(iovs + i * 8, true);
          const len = v.getUint32(iovs + i * 8 + 4, true);
          const avail = Math.max(0, stdinBytes.length - stdinPos);
          const n = Math.min(len, avail);
          if (n > 0) {
            new Uint8Array(memory.buffer, ptr, n).set(stdinBytes.subarray(stdinPos, stdinPos + n));
            stdinPos += n;
            total += n;
          }
          if (n < len) break;
        }
        v.setUint32(nreadPtr, total, true);
        return 0;
      }
      const h = fds.get(fd);
      if (!h) return EBADF;
      for (let i = 0; i < count; i++) {
        const ptr = v.getUint32(iovs + i * 8, true);
        const len = v.getUint32(iovs + i * 8 + 4, true);
        const avail = Math.max(0, h.data.length - h.pos);
        const n = Math.min(len, avail);
        if (n > 0) {
          new Uint8Array(memory.buffer, ptr, n).set(h.data.subarray(h.pos, h.pos + n));
          h.pos += n;
          total += n;
        }
        if (n < len) break;
      }
      v.setUint32(nreadPtr, total, true);
      return 0;
    },
    fd_seek(fd, offsetBig, whence, newOffPtr) {
      const h = fds.get(fd);
      if (!h) return EBADF;
      const off = Number(offsetBig);
      let next;
      if (whence === 0) next = off;
      else if (whence === 1) next = h.pos + off;
      else if (whence === 2) next = h.data.length + off;
      else return EINVAL;
      if (next < 0) return EINVAL;
      h.pos = next;
      view().setBigUint64(newOffPtr, BigInt(h.pos), true);
      return 0;
    },
    fd_write(fd, iovs, count, nwrittenPtr) {
      const v = view();
      let total = 0;
      if (fd === 1 || fd === 2) {
        for (let i = 0; i < count; i++) {
          const ptr = v.getUint32(iovs + i * 8, true);
          const len = v.getUint32(iovs + i * 8 + 4, true);
          writeOut(fd, new Uint8Array(memory.buffer, ptr, len));
          total += len;
        }
        v.setUint32(nwrittenPtr, total, true);
        return 0;
      }
      const h = fds.get(fd);
      if (!h) return EBADF;
      for (let i = 0; i < count; i++) {
        const ptr = v.getUint32(iovs + i * 8, true);
        const len = v.getUint32(iovs + i * 8 + 4, true);
        const chunk = new Uint8Array(memory.buffer, ptr, len);
        const end = h.pos + len;
        if (end > h.data.length) {
          const grown = new Uint8Array(end);
          grown.set(h.data, 0);
          h.data = grown;
        }
        h.data.set(chunk, h.pos);
        h.pos = end;
        files.set(h.name, h.data);
        total += len;
      }
      v.setUint32(nwrittenPtr, total, true);
      return 0;
    },
    fd_close(fd) {
      if (fds.has(fd)) {
        const h = fds.get(fd);
        files.set(h.name, h.data);
        fds.delete(fd);
        return 0;
      }
      return (fd <= 3) ? 0 : EBADF;
    },
    path_unlink_file(dirfd, pathPtr, pathLen) {
      if (dirfd !== 3) return EBADF;
      const name = cleanPath(pathPtr, pathLen);
      files.delete(name);
      return 0;
    },
    proc_exit(code) {
      throw new ProcExit(code);
    }
  };
  return { wasi, files };
}

async function getModule(url) {
  if (!moduleCache.has(url)) {
    moduleCache.set(
      url,
      fetch(url)
        .then((resp) => {
          if (!resp.ok) throw new Error("Failed to fetch " + url + " (" + resp.status + ")");
          return resp.arrayBuffer();
        })
        .then((buf) => WebAssembly.compile(buf))
    );
  }
  return moduleCache.get(url);
}

async function runWasiModule(url, args, initialFiles, stdinText) {
  const mod = await getModule(url);
  const { wasi, files } = makeWasi(args, initialFiles, stdinText);
  const inst = await WebAssembly.instantiate(mod, { wasi_snapshot_preview1: wasi });
  memory = inst.exports.memory;
  let code = 0;
  try {
    inst.exports._start();
  } catch (e) {
    if (e instanceof ProcExit) code = e.code;
    else throw e;
  }
  return { code, files };
}

onmessage = async (event) => {
  const { rb = null, mrb = null, flags = [], progArgs = [], extraFiles = [], stdin = "" } = event.data;
  outBuf = "";
  try {
    let mrbBytes = mrb ? new Uint8Array(mrb) : null;

    if (typeof rb === "string") {
      const compFiles = new Map([["prog.rb", encoder.encode(rb)]]);
      const comp = await runWasiModule("mrbc.wasm", ["mrbc", "-o", "prog.mrb", "prog.rb"], compFiles, "");
      if (comp.code !== 0) {
        flush();
        postMessage({ type: "done", code: comp.code, message: "Compile failed (mrbc exit " + comp.code + ")." });
        return;
      }
      mrbBytes = comp.files.get("prog.mrb");
      if (!mrbBytes || mrbBytes.length === 0) {
        flush();
        postMessage({ type: "done", code: 1, message: "Compile error: mrbc produced no bytecode." });
        return;
      }
    }

    const runFiles = new Map([["prog.mrb", mrbBytes]]);
    for (const ef of (extraFiles || [])) {
      runFiles.set(ef.name, new Uint8Array(ef.bytes));
    }
    const args = ["ritevm", ...flags, "prog.mrb", ...progArgs];
    const res = await runWasiModule("ritevm.wasm", args, runFiles, stdin);
    flush();
    postMessage({ type: "done", code: res.code, message: res.code === 0 ? "Finished (exit 0)." : "Exited with code " + res.code + "." });
  } catch (err) {
    flush();
    postMessage({ type: "done", code: 1, message: "Error: " + (err && err.message ? err.message : String(err)) });
  }
};
