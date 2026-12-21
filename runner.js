"use strict";

const sampleSelect = document.getElementById("sample");
const fileInput = document.getElementById("mrbfile");
const editorWrap = document.getElementById("editor-wrap");
const sourceInput = document.getElementById("source");
const dataInput = document.getElementById("datafile");
const optTime = document.getElementById("opt-time");
const optDisasm = document.getElementById("opt-disasm");
const optGc = document.getElementById("opt-gc");
const extrasBox = document.getElementById("extras-box");
const stdinInput = document.getElementById("stdin");
const runButton = document.getElementById("run");
const stopButton = document.getElementById("stop");
const clearButton = document.getElementById("clear");
const statusEl = document.getElementById("status");
const outputEl = document.getElementById("output");
const previewWrap = document.getElementById("preview-wrap");
const reqUrlInput = document.getElementById("req-url");
const sendReqBtn = document.getElementById("send-req");
const htmlPreview = document.getElementById("html-preview");

let worker = null;
let runId = 0;
let mode = "rb"; /* "rb" (edit/compile) or "mrb" (precompiled bytecode) */
let loadedMrbFile = null;

function setMode(newMode) {
  mode = newMode;
  editorWrap.style.display = (mode === "rb") ? "" : "none";
}

async function loadPreset(val) {
  loadedMrbFile = null;
  fileInput.value = "";
  if (val.toLowerCase().endsWith(".rb")) {
    setMode("rb");
    statusEl.textContent = "Loading " + val + "...";
    try {
      const resp = await fetch(val);
      if (!resp.ok) throw new Error("Failed to fetch " + val + " (" + resp.status + ")");
      sourceInput.value = await resp.text();
      statusEl.textContent = "Loaded Ruby example: " + val;
    } catch (err) {
      statusEl.textContent = "Error: " + err.message;
    }
  } else {
    setMode("mrb");
    statusEl.textContent = "Selected precompiled bytecode: " + val;
    if (val.includes("zmachine")) {
      extrasBox.open = true;
      if (!stdinInput.value.trim()) {
        stdinInput.value = "open mailbox\ntake leaflet\nread leaflet\nquit\ny\n";
      }
    }
  }
}

function updateHtmlPreview() {
  const txt = outputEl.textContent || "";
  /* Extract HTML body from either MiniSinatra output or raw HTML printed by Ruby */
  const lines = txt.split(/\r?\n/).filter((l) => !l.startsWith("=== Timing:"));
  const bodyLines = [];
  let inHtml = false;
  for (const line of lines) {
    if (line.startsWith("=== ") && line.includes("-> HTTP ")) {
      inHtml = line.includes("text/html");
      continue;
    }
    if (inHtml) bodyLines.push(line);
  }
  const html = bodyLines.join("\n").trim();
  if (html && /<[a-z][\s\S]*>/i.test(html)) {
    previewWrap.style.display = "block";
    htmlPreview.srcdoc = html;
  } else if (sampleSelect.value.includes("Sinatra")) {
    previewWrap.style.display = "block";
    htmlPreview.srcdoc = "<pre style='font-family:monospace;padding:12px;'>" +
      txt.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</pre>";
  } else {
    previewWrap.style.display = "none";
    htmlPreview.srcdoc = "";
  }
}

function finish(message) {
  runId++;
  if (worker) worker.terminate();
  worker = null;
  runButton.disabled = false;
  stopButton.disabled = true;
  statusEl.textContent = message;
  updateHtmlPreview();
}

fileInput.addEventListener("change", async () => {
  if (fileInput.files.length === 0) return;
  const file = fileInput.files[0];
  if (file.name.toLowerCase().endsWith(".mrb")) {
    loadedMrbFile = file;
    setMode("mrb");
    statusEl.textContent = "Loaded bytecode file: " + file.name;
  } else {
    loadedMrbFile = null;
    setMode("rb");
    sourceInput.value = await file.text();
    statusEl.textContent = "Loaded Ruby source: " + file.name;
  }
});

sampleSelect.addEventListener("change", () => loadPreset(sampleSelect.value));

clearButton.addEventListener("click", () => {
  outputEl.textContent = "";
  htmlPreview.srcdoc = "";
});

sendReqBtn.addEventListener("click", () => {
  stdinInput.value = (reqUrlInput.value || "GET /").trim() + "\n";
  runButton.click();
});

reqUrlInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    sendReqBtn.click();
  }
});

runButton.addEventListener("click", async () => {
  runButton.disabled = true;
  stopButton.disabled = false;
  outputEl.textContent = "";
  const currentRun = ++runId;

  try {
    const flags = [];
    if (optTime.checked) flags.push("--time");
    if (optDisasm.checked) flags.push("-d");
    if (optGc.checked) flags.push("--gc-stress");

    const extraFiles = [];
    const progArgs = [];
    const transfers = [];
    if (dataInput.files.length > 0) {
      const df = dataInput.files[0];
      const dbytes = await df.arrayBuffer();
      if (currentRun !== runId) return;
      extraFiles.push({ name: df.name, bytes: dbytes });
      progArgs.push(df.name);
      transfers.push(dbytes);
    }

    const msg = { flags, progArgs, extraFiles, stdin: stdinInput.value || "" };
    if (mode === "rb") {
      msg.rb = sourceInput.value;
      statusEl.textContent = "Compiling Ruby (mrbc.wasm) & running on ritevm.wasm...";
    } else {
      statusEl.textContent = "Loading bytecode...";
      let bytes;
      let label;
      if (loadedMrbFile) {
        label = loadedMrbFile.name;
        bytes = await loadedMrbFile.arrayBuffer();
      } else {
        label = sampleSelect.value;
        const resp = await fetch(sampleSelect.value);
        if (!resp.ok) throw new Error("Failed to fetch " + sampleSelect.value + " (" + resp.status + ")");
        bytes = await resp.arrayBuffer();
      }
      if (currentRun !== runId) return;
      msg.mrb = bytes;
      transfers.push(bytes);
      statusEl.textContent = "Running " + label + "...";
    }

    worker = new Worker("ritevm-worker.js");
    worker.onmessage = ({ data }) => {
      if (currentRun !== runId) return;
      if (data.type === "output") outputEl.append(document.createTextNode(data.text));
      else if (data.type === "done") finish(data.message);
    };
    worker.onerror = (event) => {
      event.preventDefault();
      if (currentRun === runId) finish("Error: " + event.message);
    };
    worker.postMessage(msg, transfers);
  } catch (error) {
    if (currentRun === runId) finish("Error: " + error.message);
  }
});

stopButton.addEventListener("click", () => finish("Stopped."));

/* Initialize default Ruby example on load */
loadPreset(sampleSelect.value);
