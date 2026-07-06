import { DEFAULT_SETTINGS } from "../lib/constants.js";
import { getSettings, saveSettings, resetSettings } from "../lib/storage.js";
import { validateSettings } from "../lib/validate-settings.js";

const fields = {
  enabled: document.getElementById("enabled"),
  apiMode: document.getElementById("apiMode"),
  apiKey: document.getElementById("apiKey"),
  proxyUrl: document.getElementById("proxyUrl"),
  sendPageUrl: document.getElementById("sendPageUrl"),
  model: document.getElementById("model"),
  temperature: document.getElementById("temperature"),
  maxTokens: document.getElementById("maxTokens"),
  systemPrompt: document.getElementById("systemPrompt"),
  responseInstructions: document.getElementById("responseInstructions"),
  personalityEnabled: document.getElementById("personalityEnabled"),
  quirkLevel: document.getElementById("quirkLevel"),
  asciiAnimationsEnabled: document.getElementById("asciiAnimationsEnabled"),
  responseStyle: document.getElementById("responseStyle"),
  answerLength: document.getElementById("answerLength"),
  themeMode: document.getElementById("themeMode"),
  motionIntensity: document.getElementById("motionIntensity"),
  visualAccentsEnabled: document.getElementById("visualAccentsEnabled")
};

const apiKeyGroup = document.getElementById("apiKeyGroup");
const proxyUrlGroup = document.getElementById("proxyUrlGroup");
const statusEl = document.getElementById("status");
const toggleApiKeyBtn = document.getElementById("toggleApiKey");
let statusTimer = null;

document.getElementById("saveBtn").addEventListener("click", onSave);
document.getElementById("resetBtn").addEventListener("click", onReset);
fields.apiMode.addEventListener("change", updateModeVisibility);
toggleApiKeyBtn.addEventListener("click", toggleApiKeyVisibility);

init();

async function init() {
  const settings = await getSettings();
  populateForm(settings);
  updateModeVisibility();
}

function populateForm(settings) {
  fields.enabled.checked = settings.enabled !== false;
  fields.apiMode.value = settings.apiMode || "direct";
  fields.apiKey.value = settings.apiKey || "";
  fields.proxyUrl.value = settings.proxyUrl || DEFAULT_SETTINGS.proxyUrl;
  fields.sendPageUrl.checked = settings.sendPageUrl === true;
  fields.model.value = settings.model || DEFAULT_SETTINGS.model;
  fields.temperature.value = settings.temperature ?? DEFAULT_SETTINGS.temperature;
  fields.maxTokens.value = settings.maxTokens ?? DEFAULT_SETTINGS.maxTokens;
  fields.systemPrompt.value = settings.systemPrompt || DEFAULT_SETTINGS.systemPrompt;
  fields.responseInstructions.value =
    settings.responseInstructions || DEFAULT_SETTINGS.responseInstructions;
  fields.personalityEnabled.checked = settings.personalityEnabled !== false;
  fields.quirkLevel.value = settings.quirkLevel || DEFAULT_SETTINGS.quirkLevel;
  fields.asciiAnimationsEnabled.checked = settings.asciiAnimationsEnabled !== false;
  fields.responseStyle.value = settings.responseStyle || DEFAULT_SETTINGS.responseStyle;
  fields.answerLength.value = settings.answerLength || DEFAULT_SETTINGS.answerLength;
  fields.themeMode.value = settings.themeMode === "matrix" ? "glyph" : (settings.themeMode || DEFAULT_SETTINGS.themeMode);
  fields.motionIntensity.value = settings.motionIntensity || DEFAULT_SETTINGS.motionIntensity;
  fields.visualAccentsEnabled.checked = settings.visualAccentsEnabled !== false;
}

function readForm() {
  return {
    enabled: fields.enabled.checked,
    apiMode: fields.apiMode.value,
    apiKey: fields.apiKey.value.trim(),
    proxyUrl: fields.proxyUrl.value.trim() || DEFAULT_SETTINGS.proxyUrl,
    sendPageUrl: fields.sendPageUrl.checked,
    model: fields.model.value.trim() || DEFAULT_SETTINGS.model,
    temperature: parseFloat(fields.temperature.value),
    maxTokens: parseInt(fields.maxTokens.value, 10),
    systemPrompt: fields.systemPrompt.value.trim() || DEFAULT_SETTINGS.systemPrompt,
    responseInstructions:
      fields.responseInstructions.value.trim() || DEFAULT_SETTINGS.responseInstructions,
    personalityEnabled: fields.personalityEnabled.checked,
    quirkLevel: fields.quirkLevel.value,
    asciiAnimationsEnabled: fields.asciiAnimationsEnabled.checked,
    responseStyle: fields.responseStyle.value,
    answerLength: fields.answerLength.value,
    themeMode: fields.themeMode.value,
    motionIntensity: fields.motionIntensity.value,
    visualAccentsEnabled: fields.visualAccentsEnabled.checked
  };
}

async function onSave() {
  const data = readForm();
  const validation = validateSettings(data);

  if (!validation.valid) {
    setStatus(validation.message, "err");
    highlightField(validation.issues[0]?.field);
    return;
  }

  clearFieldHighlights();

  if (data.apiMode === "proxy") {
    const granted = await ensureProxyPermission(data.proxyUrl);
    if (!granted) {
      setStatus("Proxy host permission was not granted.", "err");
      return;
    }
  }

  await saveSettings(data);
  setStatus("Settings saved.", "ok");
}

async function ensureProxyPermission(proxyUrl) {
  try {
    const { origin } = new URL(proxyUrl);
    const pattern = `${origin}/*`;
    const has = await chrome.permissions.contains({ origins: [pattern] });
    if (has) return true;
    return chrome.permissions.request({ origins: [pattern] });
  } catch {
    return false;
  }
}

async function onReset() {
  const defaults = await resetSettings();
  populateForm(defaults);
  updateModeVisibility();
  clearFieldHighlights();
  setStatus("Settings reset to defaults.", "ok");
}

function toggleApiKeyVisibility() {
  const showing = fields.apiKey.type === "text";
  fields.apiKey.type = showing ? "password" : "text";
  toggleApiKeyBtn.textContent = showing ? "Show" : "Hide";
  toggleApiKeyBtn.setAttribute("aria-pressed", String(!showing));
}

function updateModeVisibility() {
  const isProxy = fields.apiMode.value === "proxy";
  apiKeyGroup.classList.toggle("hidden", isProxy);
  proxyUrlGroup.classList.toggle("hidden", !isProxy);
}

function highlightField(fieldName) {
  clearFieldHighlights();
  const el = fields[fieldName];
  if (el) el.classList.add("field-error");
}

function clearFieldHighlights() {
  Object.values(fields).forEach((el) => el?.classList.remove("field-error"));
}

function setStatus(message, type) {
  if (statusTimer) {
    clearTimeout(statusTimer);
    statusTimer = null;
  }
  statusEl.textContent = message;
  statusEl.className = "status";
  if (type) statusEl.classList.add(type);
  if (message && type === "ok") {
    statusTimer = setTimeout(() => {
      statusEl.textContent = "";
      statusEl.className = "status";
      statusTimer = null;
    }, 2400);
  }
}