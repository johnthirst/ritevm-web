"use strict";

const sampleSelect = document.getElementById("sample");
const fileInput = document.getElementById("mrbfile");
const dataInput = document.getElementById("datafile");
const optTime = document.getElementById("opt-time");
const optDisasm = document.getElementById("opt-disasm");
const optGc = document.getElementById("opt-gc");
const stdinBox = document.getElementById("stdin-box");
const stdinInput = document.getElementById("stdin");
const runButton = document.getElementById("run");
const stopButton = document.getElementById("stop");
const clearButton = document.getElementById("clear");
const statusEl = document.getElementById("status");
const outputEl = document.getElementById("output");

let worker = null;
let runId = 0;

function finish(message) {
  runId++;
  if (worker) worker.terminate();
  worker = null;
  runButton.disabled = false;
  stopButton.disabled = true;
  statusEl.textContent = message;
}

fileInput.addEventListener("change", () => {
  if (fileInput.files.length > 0) {
    statusEl.textContent = "Loaded file: " + fileInput.files[0].name;
  }
});

sampleSelect.addEventListener("change", () => {
  fileInput.value = "";
  statusEl.textContent = "Selected sample: " + sampleSelect.value;
  if (sampleSelect.value.includes("zmachine")) {
    stdinBox.open = true;
    if (!stdinInput.value.trim()) {
      stdinInput.value = "open mailbox\ntake leaflet\nread leaflet\nquit\ny\n";
    }
  }
});

clearButton.addEventListener("click", () => {
  outputEl.textContent = "";
});

runButton.addEventListener("click", async () => {
  runButton.disabled = true;
  stopButton.disabled = false;
  outputEl.textContent = "";
  statusEl.textContent = "Loading bytecode...";
  const currentRun = ++runId;

  try {
    let bytes;
    let label;
    if (fileInput.files.length > 0) {
      const file = fileInput.files[0];
      label = file.name;
      bytes = await file.arrayBuffer();
    } else {
      label = sampleSelect.value;
      const resp = await fetch(sampleSelect.value);
      if (!resp.ok) throw new Error("Failed to fetch " + sampleSelect.value + " (" + resp.status + ")");
      bytes = await resp.arrayBuffer();
    }
    if (currentRun !== runId) return;

    const flags = [];
    if (optTime.checked) flags.push("--time");
    if (optDisasm.checked) flags.push("-d");
    if (optGc.checked) flags.push("--gc-stress");

    const extraFiles = [];
    const progArgs = [];
    const transfers = [bytes];
    if (dataInput.files.length > 0) {
      const df = dataInput.files[0];
      const dbytes = await df.arrayBuffer();
      if (currentRun !== runId) return;
      extraFiles.push({ name: df.name, bytes: dbytes });
      progArgs.push(df.name);
      transfers.push(dbytes);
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
    statusEl.textContent = "Running " + label + "...";
    worker.postMessage({ mrb: bytes, flags, progArgs, extraFiles, stdin: stdinInput.value || "" }, transfers);
  } catch (error) {
    if (currentRun === runId) finish("Error: " + error.message);
  }
});

stopButton.addEventListener("click", () => finish("Stopped."));
