import { DEFAULT_SETTINGS, STORAGE_LOCAL_API_KEY, STORAGE_SYNC_KEY } from "./constants.js";

function stripApiKey(settings) {
  const { apiKey: _removed, ...rest } = settings;
  return rest;
}

async function readApiKey() {
  const local = await chrome.storage.local.get(STORAGE_LOCAL_API_KEY);
  if (local[STORAGE_LOCAL_API_KEY]) {
    return local[STORAGE_LOCAL_API_KEY];
  }

  const sync = await chrome.storage.sync.get(STORAGE_SYNC_KEY);
  const legacyKey = sync[STORAGE_SYNC_KEY]?.apiKey;
  if (legacyKey) {
    await chrome.storage.local.set({ [STORAGE_LOCAL_API_KEY]: legacyKey });
    const cleaned = stripApiKey(sync[STORAGE_SYNC_KEY]);
    await chrome.storage.sync.set({ [STORAGE_SYNC_KEY]: cleaned });
    return legacyKey;
  }

  return "";
}

export async function getSettings() {
  const syncResult = await chrome.storage.sync.get(STORAGE_SYNC_KEY);
  const stored = syncResult[STORAGE_SYNC_KEY] || {};
  const apiKey = await readApiKey();
  return normalizeStoredSettings({ ...DEFAULT_SETTINGS, ...stored, apiKey });
}

function normalizeStoredSettings(settings) {
  const normalized = { ...settings };
  if (normalized.themeMode === "matrix") normalized.themeMode = "glyph";
  if (normalized.visualAccentsEnabled === undefined && normalized.digitalRainEnabled !== undefined) {
    normalized.visualAccentsEnabled = normalized.digitalRainEnabled !== false;
  }
  delete normalized.digitalRainEnabled;
  return normalized;
}

export async function saveSettings(partial) {
  const current = await getSettings();
  const merged = normalizeStoredSettings({ ...current, ...partial });

  if (partial.apiKey !== undefined) {
    await chrome.storage.local.set({ [STORAGE_LOCAL_API_KEY]: partial.apiKey });
  }

  const forSync = stripApiKey(merged);
  await chrome.storage.sync.set({ [STORAGE_SYNC_KEY]: forSync });

  return merged;
}

export async function resetSettings() {
  await chrome.storage.sync.set({ [STORAGE_SYNC_KEY]: { ...DEFAULT_SETTINGS } });
  await chrome.storage.local.remove(STORAGE_LOCAL_API_KEY);
  return { ...DEFAULT_SETTINGS, apiKey: "" };
}