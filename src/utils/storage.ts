import type { AppSettings, TranslationRecord } from '../shared/types';

const HISTORY_KEY = 'lumina_translate_history_v1';
const SETTINGS_KEY = 'lumina_translate_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  uiLanguage: 'en',
  theme: 'light',
  defaultSourceLang: 'auto',
  defaultTargetLang: 'th',
  defaultStyle: 'general',
  autoTranslate: false,
  speechRate: 1.0,
  useAiVoice: true,
  autoSpeakConversation: true,
};

export function loadHistory(): TranslationRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistory(records: TranslationRecord[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(records.slice(0, 150)));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...(typeof parsed === 'object' && parsed ? parsed : {}) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}
