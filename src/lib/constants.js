export const DEFAULT_SYSTEM_PROMPT =
  "You are Uni. Answer accurately and only from the provided selected text unless the user explicitly asks for general knowledge. If the selected text is insufficient, say so. Do not invent facts, citations, dates, numbers, names, or unsupported claims. Be concise and direct.";

export const DEVELOPER_GROUNDEDNESS_PROMPT =
  "Ground every answer in the user's selected text. Do not use outside knowledge unless the user instructions explicitly request general knowledge. If the selected text cannot support an answer, respond that the information is insufficient. Never fabricate citations, quotes, sources, statistics, names, or dates.";

export const DEFAULT_RESPONSE_INSTRUCTIONS =
  "Answer the user's likely question about this selected text. If there is no clear question, summarize the selected text briefly and explain its meaning.";

/** Default model ID from Groq production models docs (configurable in settings). */
export const DEFAULT_MODEL = "llama-3.3-70b-versatile";

export const DEFAULT_SETTINGS = {
  enabled: true,
  apiMode: "direct",
  proxyUrl: "http://localhost:3847",
  sendPageUrl: false,
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  responseInstructions: DEFAULT_RESPONSE_INSTRUCTIONS,
  model: DEFAULT_MODEL,
  temperature: 0.1,
  maxTokens: 512,
  personalityEnabled: true,
  quirkLevel: "low",
  asciiAnimationsEnabled: true,
  responseStyle: "direct",
  answerLength: "balanced",
  themeMode: "glyph",
  motionIntensity: "medium",
  visualAccentsEnabled: true
};

export const STORAGE_SYNC_KEY = "uni_settings";
export const STORAGE_LOCAL_API_KEY = "uni_api_key";

export const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

export const MESSAGE_TYPES = {
  QUERY: "UNI_QUERY",
  GET_SETTINGS: "UNI_GET_SETTINGS"
};