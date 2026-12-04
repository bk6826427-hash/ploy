import { useRef, useState } from 'react';
import {
  ArrowRightLeft,
  ChevronDown,
  Loader2,
  Mic,
  MicOff,
  Send,
  Trash2,
  Volume2,
} from 'lucide-react';
import type {
  AppSettings,
  ConversationMessage,
  LanguageCode,
} from '../shared/types';
import { LANGUAGES, getLanguageLabel } from '../constants/languages';
import { getCopy } from '../constants/i18n';
import { translateText } from '../utils/api';
import { useTextToSpeech, useVoiceInput } from '../hooks/useSpeech';

interface ConversationModeProps {
  settings: AppSettings;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function ConversationMode({ settings, onNotify }: ConversationModeProps) {
  const copy = getCopy(settings.uiLanguage);
  const [langA, setLangA] = useState<LanguageCode>('th');
  const [langB, setLangB] = useState<LanguageCode>('en');
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [draftA, setDraftA] = useState('');
  const [draftB, setDraftB] = useState('');
  const [activeSpeaker, setActiveSpeaker] = useState<'A' | 'B' | null>(null);
  const [isTranslatingSpeaker, setIsTranslatingSpeaker] = useState<'A' | 'B' | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  const { speak, speakingKey } = useTextToSpeech({
    useAiVoice: settings.useAiVoice,
    speechRate: settings.speechRate,
  });
  const { isRecording, isTranscribing, startRecording } = useVoiceInput();

  const sendSpeakerMessage = async (speaker: 'A' | 'B', rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    const src = speaker === 'A' ? langA : langB;
    const tgt = speaker === 'A' ? langB : langA;
    setIsTranslatingSpeaker(speaker);

    try {
      const res = await translateText({
        text: trimmed,
        sourceLang: src,
        targetLang: tgt,
        style: 'casual',
        explanationLang: settings.uiLanguage,
      });

      const msg: ConversationMessage = {
        id: `conv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        speaker,
        sourceLang: src,
        targetLang: tgt,
        originalText: trimmed,
        translatedText: res.translatedText,
        romanization: res.romanization,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, msg]);
      if (speaker === 'A') setDraftA('');
      else setDraftB('');

      window.setTimeout(() => listEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);

      if (settings.autoSpeakConversation && res.translatedText) {
        void speak(res.translatedText, tgt, msg.id, 'casual');
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : copy.toasts.translateError);
    } finally {
      setIsTranslatingSpeaker(null);
    }
  };

  const handleMicFor = (speaker: 'A' | 'B') => {
    const lang = speaker === 'A' ? langA : langB;
    setActiveSpeaker(speaker);
    void startRecording(
      lang,
      (transcript) => {
        void sendSpeakerMessage(speaker, transcript);
      },
      (msg) => onNotify('error', msg),
    );
  };

  const handleSwapSpeakers = () => {
    setLangA(langB);
    setLangB(langA);
  };

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="relative">
            <select
              aria-label={copy.conversation.speakerA}
              value={langA}
              onChange={(e) => {
                const next = e.target.value as LanguageCode;
                setLangA(next);
                if (next === langB) setLangB(langA);
              }}
              className="appearance-none min-h-[40px] pl-3.5 pr-9 py-2 text-sm font-semibold text-blue-700 dark:text-blue-300 bg-blue-50/70 dark:bg-blue-950/40 rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                  {l.flag} {settings.uiLanguage === 'th' ? l.thaiName : l.englishName}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-blue-500 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
          </div>

          <button
            type="button"
            onClick={handleSwapSpeakers}
            aria-label="Swap conversation languages"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowRightLeft className="w-4 h-4" />
          </button>

          <div className="relative">
            <select
              aria-label={copy.conversation.speakerB}
              value={langB}
              onChange={(e) => {
                const next = e.target.value as LanguageCode;
                setLangB(next);
                if (next === langA) setLangA(langB);
              }}
              className="appearance-none min-h-[40px] pl-3.5 pr-9 py-2 text-sm font-semibold text-violet-700 dark:text-violet-300 bg-violet-50/70 dark:bg-violet-950/40 rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                  {l.flag} {settings.uiLanguage === 'th' ? l.thaiName : l.englishName}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-violet-500 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
          </div>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => setMessages([])}
            className="min-h-[40px] px-3.5 py-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors self-start sm:self-auto"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{copy.conversation.clearChat}</span>
          </button>
        )}
      </div>

      {/* Conversation Transcript Area */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 min-h-[300px] max-h-[440px] overflow-y-auto space-y-4 shadow-xs">
        {messages.length === 0 ? (
          <div className="h-[240px] flex flex-col items-center justify-center text-center px-4">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {copy.conversation.emptyTitle}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-md leading-relaxed">
              {copy.conversation.emptyDesc}
            </p>
          </div>
        ) : (
          messages.map((m) => {
            const isA = m.speaker === 'A';
            return (
              <div
                key={m.id}
                className={`flex flex-col ${isA ? 'items-start' : 'items-end'}`}
              >
                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl p-4 border ${
                    isA
                      ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-200/80 dark:border-blue-900/60'
                      : 'bg-violet-50/70 dark:bg-violet-950/30 border-violet-200/80 dark:border-violet-900/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4 text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
                    <span>
                      {getLanguageLabel(m.sourceLang, settings.uiLanguage, false)} →{' '}
                      {getLanguageLabel(m.targetLang, settings.uiLanguage, false)}
                    </span>
                    <button
                      type="button"
                      onClick={() => void speak(m.translatedText, m.targetLang, m.id, 'casual')}
                      aria-label={copy.translator.listen}
                      className={`p-1 rounded-md transition-colors ${
                        speakingKey === m.id
                          ? 'text-blue-600 dark:text-blue-400'
                          : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                      }`}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{m.originalText}</p>
                  <p className="text-base font-semibold text-slate-900 dark:text-slate-50 mt-1.5">
                    {m.translatedText}
                  </p>
                  {m.romanization && (
                    <p className="text-xs font-mono text-violet-600 dark:text-violet-400 mt-1">
                      {m.romanization}
                    </p>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      {/* Dual Speaker Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Speaker A */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              {copy.conversation.speakerA} · {getLanguageLabel(langA, settings.uiLanguage)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleMicFor('A')}
              disabled={isTranscribing || isTranslatingSpeaker === 'A'}
              className={`min-h-[44px] px-4 inline-flex items-center gap-2 text-xs font-semibold rounded-xl transition-colors shrink-0 ${
                isRecording && activeSpeaker === 'A'
                  ? 'bg-red-600 text-white'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              {isTranscribing && activeSpeaker === 'A' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isRecording && activeSpeaker === 'A' ? (
                <MicOff className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
              <span>
                {isRecording && activeSpeaker === 'A'
                  ? copy.translator.micRecording
                  : copy.translator.micStart}
              </span>
            </button>
            <input
              type="text"
              value={draftA}
              onChange={(e) => setDraftA(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && draftA.trim()) {
                  void sendSpeakerMessage('A', draftA);
                }
              }}
              placeholder={copy.conversation.typePlaceholder}
              className="flex-1 min-w-0 min-h-[44px] px-3.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="button"
              disabled={!draftA.trim() || isTranslatingSpeaker === 'A'}
              onClick={() => void sendSpeakerMessage('A', draftA)}
              aria-label={copy.conversation.send}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 text-blue-600 dark:text-blue-400 disabled:opacity-40 transition-colors shrink-0"
            >
              {isTranslatingSpeaker === 'A' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Speaker B */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-violet-600 dark:text-violet-400">
              {copy.conversation.speakerB} · {getLanguageLabel(langB, settings.uiLanguage)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleMicFor('B')}
              disabled={isTranscribing || isTranslatingSpeaker === 'B'}
              className={`min-h-[44px] px-4 inline-flex items-center gap-2 text-xs font-semibold rounded-xl transition-colors shrink-0 ${
                isRecording && activeSpeaker === 'B'
                  ? 'bg-red-600 text-white'
                  : 'bg-violet-600 hover:bg-violet-700 text-white'
              }`}
            >
              {isTranscribing && activeSpeaker === 'B' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isRecording && activeSpeaker === 'B' ? (
                <MicOff className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
              <span>
                {isRecording && activeSpeaker === 'B'
                  ? copy.translator.micRecording
                  : copy.translator.micStart}
              </span>
            </button>
            <input
              type="text"
              value={draftB}
              onChange={(e) => setDraftB(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && draftB.trim()) {
                  void sendSpeakerMessage('B', draftB);
                }
              }}
              placeholder={copy.conversation.typePlaceholder}
              className="flex-1 min-w-0 min-h-[44px] px-3.5 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-600"
            />
            <button
              type="button"
              disabled={!draftB.trim() || isTranslatingSpeaker === 'B'}
              onClick={() => void sendSpeakerMessage('B', draftB)}
              aria-label={copy.conversation.send}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-violet-50 dark:hover:bg-violet-950/60 text-violet-600 dark:text-violet-400 disabled:opacity-40 transition-colors shrink-0"
            >
              {isTranslatingSpeaker === 'B' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
