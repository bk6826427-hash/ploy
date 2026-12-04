export type LanguageCode = 'th' | 'en' | 'zh-CN' | 'ja' | 'ko';
export type SourceLanguageCode = 'auto' | LanguageCode;
export type TranslationStyle = 'general' | 'formal' | 'casual' | 'business';
export type NavTab = 'home' | 'history' | 'favorites' | 'dictionary' | 'settings';
export type HomeWorkspaceMode = 'text' | 'image' | 'conversation';
export type UILanguage = 'en' | 'th';
export type ThemeMode = 'light' | 'dark' | 'system';

export interface TranslationAlternative {
  text: string;
  note: string;
}

export interface TranslationExample {
  source: string;
  target: string;
  romanization: string;
}

export interface TranslationVocabularyItem {
  word: string;
  reading: string;
  meaning: string;
  partOfSpeech: string;
}

export interface TranslationResponse {
  translatedText: string;
  detectedSourceLang: LanguageCode;
  romanization: string;
  sourceRomanization: string;
  nuanceExplanation: string;
  alternatives: TranslationAlternative[];
  examples: TranslationExample[];
  vocabulary: TranslationVocabularyItem[];
}

export interface ImageTranslationSegment {
  original: string;
  translated: string;
}

export interface ImageTranslationResponse {
  extractedText: string;
  translatedText: string;
  detectedSourceLang: LanguageCode;
  romanization: string;
  nuanceExplanation: string;
  segments: ImageTranslationSegment[];
}

export interface DictionaryDefinition {
  meaning: string;
  register: string;
  explanation: string;
}

export interface DictionarySynonym {
  term: string;
  reading: string;
  nuance: string;
}

export interface DictionaryAntonym {
  term: string;
  reading: string;
}

export interface DictionaryExample {
  sentence: string;
  translation: string;
  reading: string;
}

export interface DictionaryResponse {
  word: string;
  detectedLang: LanguageCode;
  phonetic: string;
  partOfSpeech: string;
  primaryTranslation: string;
  targetPhonetic: string;
  definitions: DictionaryDefinition[];
  synonyms: DictionarySynonym[];
  antonyms: DictionaryAntonym[];
  examples: DictionaryExample[];
  culturalNote: string;
}

export interface TranslationRecord {
  id: string;
  sourceText: string;
  translatedText: string;
  sourceLang: SourceLanguageCode;
  detectedSourceLang: LanguageCode;
  targetLang: LanguageCode;
  style: TranslationStyle;
  romanization?: string;
  nuanceExplanation?: string;
  alternatives?: TranslationAlternative[];
  examples?: TranslationExample[];
  vocabulary?: TranslationVocabularyItem[];
  timestamp: number;
  isFavorite: boolean;
  kind?: 'text' | 'image' | 'voice';
}

export interface ConversationMessage {
  id: string;
  speaker: 'A' | 'B';
  sourceLang: LanguageCode;
  targetLang: LanguageCode;
  originalText: string;
  translatedText: string;
  romanization?: string;
  timestamp: number;
}

export interface AppSettings {
  uiLanguage: UILanguage;
  theme: ThemeMode;
  defaultSourceLang: SourceLanguageCode;
  defaultTargetLang: LanguageCode;
  defaultStyle: TranslationStyle;
  autoTranslate: boolean;
  speechRate: number;
  useAiVoice: boolean;
  autoSpeakConversation: boolean;
}
