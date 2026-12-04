import type {
  DictionaryResponse,
  ImageTranslationResponse,
  LanguageCode,
  SourceLanguageCode,
  TranslationResponse,
  TranslationStyle,
  UILanguage,
} from '../shared/types';

async function postJson<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg = typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export function translateText(
  params: {
    text: string;
    sourceLang: SourceLanguageCode;
    targetLang: LanguageCode;
    style: TranslationStyle;
    explanationLang: UILanguage;
  },
  signal?: AbortSignal,
): Promise<TranslationResponse> {
  return postJson<TranslationResponse>('/api/translate', params, signal);
}

export function translateImage(params: {
  imageBase64: string;
  mimeType: string;
  sourceLang: SourceLanguageCode;
  targetLang: LanguageCode;
  style: TranslationStyle;
  explanationLang: UILanguage;
}): Promise<ImageTranslationResponse> {
  return postJson<ImageTranslationResponse>('/api/translate-image', params);
}

export function lookupDictionary(params: {
  word: string;
  sourceLang: SourceLanguageCode;
  targetLang: LanguageCode;
  explanationLang: UILanguage;
}): Promise<DictionaryResponse> {
  return postJson<DictionaryResponse>('/api/dictionary', params);
}

export function transcribeAudio(params: {
  audioBase64: string;
  mimeType: string;
  language: SourceLanguageCode;
}): Promise<{ text: string }> {
  return postJson<{ text: string }>('/api/transcribe', params);
}

export function generateSpeech(params: {
  text: string;
  language: LanguageCode;
  style?: TranslationStyle;
}): Promise<{ audioBase64: string; mimeType: string }> {
  return postJson<{ audioBase64: string; mimeType: string }>('/api/tts', params);
}
