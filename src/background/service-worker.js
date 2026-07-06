import { MESSAGE_TYPES } from "../lib/constants.js";
import { createUniError, ERROR_CODES, toErrorResponse } from "../lib/errors.js";
import { queryGroq } from "../lib/groqClient.js";
import { devLog } from "../lib/logger.js";
import { getSettings } from "../lib/storage.js";
import { validateSettings } from "../lib/validate-settings.js";
import { runUniAgent } from "../agent/uniAgent.js";

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "UNI_OPEN_OPTIONS_BG") {
    chrome.runtime.openOptionsPage();
    return false;
  }

  if (message?.type === MESSAGE_TYPES.GET_SETTINGS) {
    getSettings().then(sendResponse);
    return true;
  }

  if (message?.type === MESSAGE_TYPES.QUERY) {
    handleQuery(message.payload, sender)
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((err) => sendResponse(toErrorResponse(err)));
    return true;
  }

  return false;
});

async function handleQuery({ selectedText, responseInstructions }, sender) {
  const text = (selectedText || "").trim();
  if (!text) {
    throw createUniError(
      ERROR_CODES.EMPTY_SELECTION,
      "No text selected. Highlight some text on the page first.",
      { retryable: false }
    );
  }

  const settings = await getSettings();

  if (!settings.enabled) {
    throw createUniError(
      ERROR_CODES.DISABLED,
      "Uni is disabled. Enable it in extension settings.",
      { retryable: false }
    );
  }

  const validation = validateSettings(settings);
  if (!validation.valid) {
    throw createUniError(validation.code, validation.message, { retryable: false });
  }

  devLog("query", `mode=${settings.apiMode} model=${settings.model}`);

  return runUniAgent(
    { selectedText: text, responseInstructions, settings, sender },
    (body) => queryGroq(settings, body)
  );
}

chrome.action.onClicked.addListener(() => {
  chrome.runtime.openOptionsPage();
});