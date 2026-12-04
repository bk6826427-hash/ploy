import { useEffect, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  Bookmark,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileText,
  Loader2,
  Mic,
  MicOff,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import type {
  AppSettings,
  LanguageCode,
  SourceLanguageCode,
  TranslationRecord,
  TranslationResponse,
  TranslationStyle,
} from '../shared/types';
import {
  LANGUAGES,
  LANGUAGE_MAP,
  TRANSLATION_STYLES,
  getLanguageLabel,
} from '../constants/languages';
import { getCopy } from '../constants/i18n';
import { translateText } from '../utils/api';
import { exportRecordsAsPdf, exportRecordsAsTxt } from '../utils/export';
import { useTextToSpeech, useVoiceInput } from '../hooks/useSpeech';

interface TranslatorWorkspaceProps {
  settings: AppSettings;
  sourceText: string;
  setSourceText: (val: string) => void;
  sourceLang: SourceLanguageCode;
  setSourceLang: (val: SourceLanguageCode) => void;
  targetLang: LanguageCode;
  setTargetLang: (val: LanguageCode) => void;
  style: TranslationStyle;
  setStyle: (val: TranslationStyle) => void;
  result: TranslationResponse | null;
  setResult: (val: TranslationResponse | null) => void;
  activeRecordId: string | null;
  setActiveRecordId: (id: string | null) => void;
  isFavorite: boolean;
  onAddHistory: (record: TranslationRecord) => void;
  onToggleFavorite: (id: string) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function TranslatorWorkspace({
  settings,
  sourceText,
  setSourceText,
  sourceLang,
  setSourceLang,
  targetLang,
  setTargetLang,
  style,
  setStyle,
  result,
  setResult,
  activeRecordId,
  setActiveRecordId,
  isFavorite,
  onAddHistory,
  onToggleFavorite,
  onNotify,
}: TranslatorWorkspaceProps) {
  const copy = getCopy(settings.uiLanguage);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  const { speak, stop, speakingKey, loadingKey } = useTextToSpeech({
    useAiVoice: settings.useAiVoice,
    speechRate: settings.speechRate,
  });

  const { isRecording, isTranscribing, startRecording } = useVoiceInput();

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const runTranslation = async (
    textToTranslate: string,
    src: SourceLanguageCode,
    tgt: LanguageCode,
    tone: TranslationStyle,
    silentToast = false,
  ) => {
    const trimmed = textToTranslate.trim();
    if (!trimmed) {
      setResult(null);
      setErrorMsg(null);
      return;
    }

    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setErrorMsg(null);

    try {
      const data = await translateText(
        {
          text: trimmed,
          sourceLang: src,
          targetLang: tgt,
          style: tone,
          explanationLang: settings.uiLanguage,
        },
        controller.signal,
      );
      setResult(data);
      const newId = `tr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setActiveRecordId(newId);
      onAddHistory({
        id: newId,
        sourceText: trimmed,
        translatedText: data.translatedText,
        sourceLang: src,
        detectedSourceLang: data.detectedSourceLang,
        targetLang: tgt,
        style: tone,
        romanization: data.romanization,
        nuanceExplanation: data.nuanceExplanation,
        alternatives: data.alternatives,
        examples: data.examples,
        vocabulary: data.vocabulary,
        timestamp: Date.now(),
        isFavorite: false,
        kind: 'text',
      });
      if (!silentToast) {
        onNotify('success', copy.toasts.translateSuccess);
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      const msg = err instanceof Error ? err.message : copy.toasts.translateError;
      setErrorMsg(msg);
      onNotify('error', msg);
    } finally {
      if (abortRef.current === controller) {
        setIsLoading(false);
      }
    }
  };

  // Optional debounced real-time auto-translate when enabled in Settings
  useEffect(() => {
    if (!settings.autoTranslate) return;
    const trimmed = sourceText.trim();
    if (!trimmed) return;
    const timer = window.setTimeout(() => {
      void runTranslation(trimmed, sourceLang, targetLang, style, true);
    }, 750);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceText, sourceLang, targetLang, style, settings.autoTranslate]);

  const handleSwapLanguages = () => {
    const resolvedSource: LanguageCode =
      sourceLang === 'auto'
        ? result?.detectedSourceLang || (targetLang === 'en' ? 'th' : 'en')
        : sourceLang;

    if (resolvedSource === targetLang) return;
    const nextSource = targetLang;
    const nextTarget = resolvedSource;

    setSourceLang(nextSource);
    setTargetLang(nextTarget);

    if (result?.translatedText) {
      const prevTranslated = result.translatedText;
      setSourceText(prevTranslated);
      setResult(null);
      setActiveRecordId(null);
    }
  };

  const handleCopy = async (text: string, key = 'main') => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify('success', copy.toasts.copied);
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1600);
    } catch {
      onNotify('error', 'Clipboard permission unavailable.');
    }
  };

  const handleClear = () => {
    stop();
    setSourceText('');
    setResult(null);
    setErrorMsg(null);
    setActiveRecordId(null);
  };

  const handleVoiceMic = () => {
    void startRecording(
      sourceLang,
      (transcript) => {
        const nextText = sourceText.trim() ? `${sourceText.trim()} ${transcript}` : transcript;
        setSourceText(nextText);
        void runTranslation(nextText, sourceLang, targetLang, style, false);
      },
      (msg) => onNotify('error', msg),
    );
  };

  const handleExportSingle = async (format: 'txt' | 'pdf') => {
    if (!result) return;
    setShowExportMenu(false);
    const rec: TranslationRecord = {
      id: activeRecordId || `exp_${Date.now()}`,
      sourceText: sourceText.trim(),
      translatedText: result.translatedText,
      sourceLang,
      detectedSourceLang: result.detectedSourceLang,
      targetLang,
      style,
      romanization: result.romanization,
      nuanceExplanation: result.nuanceExplanation,
      timestamp: Date.now(),
      isFavorite,
    };
    if (format === 'txt') {
      exportRecordsAsTxt([rec], settings.uiLanguage, 'lumina-translation');
      onNotify('success', copy.toasts.exportedTxt);
    } else {
      await exportRecordsAsPdf([rec], settings.uiLanguage, 'lumina-translation');
      onNotify('success', copy.toasts.exportedPdf);
    }
  };

  const effectiveSourceLang: LanguageCode =
    sourceLang === 'auto' ? result?.detectedSourceLang || 'en' : sourceLang;

  return (
    <div className="space-y-6">
      {/* Top Controls: Language Bar + Style Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Language Selector Bar */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-1.5 shadow-xs">
          <div className="relative flex-1 sm:flex-initial min-w-[155px]">
            <select
              aria-label={copy.translator.sourceLabel}
              value={sourceLang}
              onChange={(e) => {
                const next = e.target.value as SourceLanguageCode;
                setSourceLang(next);
                if (next !== 'auto' && next === targetLang) {
                  setTargetLang(next === 'en' ? 'th' : 'en');
                }
              }}
              className="w-full appearance-none min-h-[42px] pl-3.5 pr-9 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 bg-transparent hover:bg-slate-50 dark:hover:bg-slate-800/70 rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <option value="auto" className="bg-white dark:bg-slate-900">
                ✨ {getLanguageLabel('auto', settings.uiLanguage, false)}
              </option>
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code} className="bg-white dark:bg-slate-900">
                  {lang.flag} {settings.uiLanguage === 'th' ? lang.thaiName : lang.englishName}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
          </div>

          <button
            type="button"
            onClick={handleSwapLanguages}
            aria-label="Swap languages"
            className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50/80 dark:hover:bg-blue-950/50 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 shrink-0"
          >
            <ArrowRightLeft className="w-4 h-4" />
          </button>

          <div className="relative flex-1 sm:flex-initial min-w-[155px]">
            <select
              aria-label={copy.translator.targetLabel}
              value={targetLang}
              onChange={(e) => {
                const next = e.target.value as LanguageCode;
                setTargetLang(next);
                if (sourceLang !== 'auto' && next === sourceLang) {
                  setSourceLang(next === 'en' ? 'th' : 'en');
                }
              }}
              className="w-full appearance-none min-h-[42px] pl-3.5 pr-9 py-2 text-sm font-medium text-blue-700 dark:text-blue-300 bg-blue-50/60 dark:bg-blue-950/40 hover:bg-blue-50 dark:hover:bg-blue-950/60 rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                  {lang.flag} {settings.uiLanguage === 'th' ? lang.thaiName : lang.englishName}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-blue-500 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
          </div>
        </div>

        {/* Translation Style Segmented Control */}
        <div
          role="group"
          aria-label={copy.translator.styleLabel}
          className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-x-auto"
        >
          {TRANSLATION_STYLES.map((item) => {
            const active = style === item.id;
            const label = settings.uiLanguage === 'th' ? item.labelTh : item.labelEn;
            const desc = settings.uiLanguage === 'th' ? item.descTh : item.descEn;
            return (
              <button
                key={item.id}
                type="button"
                title={desc}
                onClick={() => setStyle(item.id)}
                className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-violet-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 2-Column Translation Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Source Input Card */}
        <div className="flex flex-col bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-slate-800/80">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {getLanguageLabel(sourceLang, settings.uiLanguage)}
              </span>
              {sourceLang === 'auto' && result?.detectedSourceLang && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-violet-600 dark:text-violet-400 font-medium">
                    {copy.translator.detectedPrefix}{' '}
                    {getLanguageLabel(result.detectedSourceLang, settings.uiLanguage, false)}
                  </span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1">
              {sourceText.trim() && (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label={copy.translator.clear}
                  title={copy.translator.clear}
                  className="min-h-[36px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{copy.translator.clear}</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 flex flex-col p-5">
            <textarea
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                  e.preventDefault();
                  void runTranslation(sourceText, sourceLang, targetLang, style);
                }
              }}
              placeholder={copy.translator.inputPlaceholder}
              maxLength={5000}
              rows={6}
              className="w-full flex-1 resize-none bg-transparent text-base sm:text-lg leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />

            {result?.sourceRomanization && sourceText.trim() && (
              <p className="mt-3 text-xs font-mono text-violet-600/90 dark:text-violet-400/90 leading-relaxed">
                {result.sourceRomanization}
              </p>
            )}

            {/* Quick sample phrase shortcuts when empty */}
            {!sourceText.trim() && (
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-400 dark:text-slate-500 mr-1">
                  {copy.translator.sampleBtn}:
                </span>
                {LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => {
                      setSourceLang(l.code);
                      if (targetLang === l.code) {
                        setTargetLang(l.code === 'en' ? 'th' : 'en');
                      }
                      setSourceText(l.samplePhrase);
                    }}
                    className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    {l.flag} {l.nativeName}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleVoiceMic}
                disabled={isTranscribing}
                aria-label={isRecording ? copy.translator.micRecording : copy.translator.micStart}
                className={`min-h-[40px] px-3 py-2 inline-flex items-center gap-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isRecording
                    ? 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-800 text-red-600 dark:text-red-300'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {isTranscribing ? (
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                ) : isRecording ? (
                  <MicOff className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                )}
                <span>
                  {isTranscribing
                    ? copy.translator.micProcessing
                    : isRecording
                    ? copy.translator.micRecording
                    : copy.translator.micStart}
                </span>
              </button>

              <button
                type="button"
                disabled={!sourceText.trim()}
                onClick={() =>
                  void speak(sourceText, effectiveSourceLang, 'source', style)
                }
                aria-label={copy.translator.speakSource}
                title={copy.translator.speakSource}
                className="min-h-[40px] min-w-[40px] px-3 py-2 inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {loadingKey === 'source' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : speakingKey === 'source' ? (
                  <Square className="w-3.5 h-3.5 fill-current text-blue-600" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>

              <span className="text-xs text-slate-400 dark:text-slate-500 tabular-nums ml-1">
                {sourceText.length}/5000
              </span>
            </div>

            <button
              type="button"
              disabled={!sourceText.trim() || isLoading}
              onClick={() => void runTranslation(sourceText, sourceLang, targetLang, style)}
              className="min-h-[42px] px-5 py-2 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.99] disabled:opacity-45 disabled:pointer-events-none rounded-xl shadow-xs transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{copy.translator.translating}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{copy.translator.translateBtn}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Translation Result Card */}
        <div className="flex flex-col bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-slate-800/80">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-blue-600 dark:text-blue-400">
                {getLanguageLabel(targetLang, settings.uiLanguage)}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {settings.uiLanguage === 'th'
                  ? TRANSLATION_STYLES.find((s) => s.id === style)?.labelTh
                  : TRANSLATION_STYLES.find((s) => s.id === style)?.labelEn}
              </span>
            </div>

            {result && (
              <div className="relative" ref={exportMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowExportMenu((v) => !v)}
                  className="min-h-[36px] px-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export</span>
                </button>
                {showExportMenu && (
                  <div className="absolute right-0 mt-1.5 w-40 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg py-1 z-20">
                    <button
                      type="button"
                      onClick={() => void handleExportSingle('txt')}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 flex items-center gap-2"
                    >
                      <FileText className="w-3.5 h-3.5 text-blue-600" />
                      <span>{copy.translator.exportTxt}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExportSingle('pdf')}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 flex items-center gap-2"
                    >
                      <Download className="w-3.5 h-3.5 text-violet-600" />
                      <span>{copy.translator.exportPdf}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex-1 p-5 flex flex-col justify-between">
            {isLoading ? (
              <div className="space-y-3 py-2" aria-busy="true" aria-label={copy.translator.translating}>
                <div className="h-5 w-3/4 rounded-md bg-slate-100 dark:bg-slate-800 animate-pulse" />
                <div className="h-5 w-11/12 rounded-md bg-slate-100 dark:bg-slate-800 animate-pulse" />
                <div className="h-5 w-2/3 rounded-md bg-slate-100 dark:bg-slate-800 animate-pulse" />
                <div className="pt-4 h-4 w-1/2 rounded-md bg-violet-50 dark:bg-violet-950/30 animate-pulse" />
              </div>
            ) : errorMsg ? (
              <div className="p-4 rounded-xl bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-sm text-red-700 dark:text-red-300">
                {errorMsg}
              </div>
            ) : result ? (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                className="space-y-3"
              >
                <p className="text-lg sm:text-xl font-medium leading-relaxed text-slate-900 dark:text-slate-50 whitespace-pre-wrap">
                  {result.translatedText}
                </p>
                {result.romanization && (
                  <p className="text-sm font-mono text-violet-600 dark:text-violet-400 leading-relaxed">
                    {result.romanization}
                  </p>
                )}
              </motion.div>
            ) : (
              <div className="flex-1 flex items-center justify-center py-10 text-center">
                <p className="text-sm text-slate-400 dark:text-slate-500 max-w-xs leading-relaxed">
                  {copy.translator.resultPlaceholder}
                </p>
              </div>
            )}
          </div>

          <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!result?.translatedText}
                onClick={() => void handleCopy(result?.translatedText || '', 'main')}
                className="min-h-[40px] px-3.5 py-2 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {copiedKey === 'main' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-blue-600" />
                    <span>{copy.translator.copied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copy.translator.copy}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={!result?.translatedText}
                onClick={() =>
                  result && void speak(result.translatedText, targetLang, 'target', style)
                }
                className="min-h-[40px] px-3.5 py-2 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {loadingKey === 'target' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                ) : speakingKey === 'target' ? (
                  <Square className="w-3.5 h-3.5 fill-current text-blue-600" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                )}
                <span>
                  {speakingKey === 'target' ? copy.translator.stopAudio : copy.translator.listen}
                </span>
              </button>
            </div>

            <button
              type="button"
              disabled={!activeRecordId}
              onClick={() => activeRecordId && onToggleFavorite(activeRecordId)}
              className={`min-h-[40px] px-3.5 py-2 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                isFavorite
                  ? 'bg-violet-50 dark:bg-violet-950/50 border-violet-200 dark:border-violet-800 text-violet-700 dark:text-violet-300'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} />
              <span>{isFavorite ? copy.translator.favoriteSaved : copy.translator.favoriteAdd}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Contextual Insights Panel (Nuance, Alternatives, Examples, Vocabulary) */}
      {result && !isLoading && (
        <motion.section
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800/80 shadow-xs"
        >
          {result.nuanceExplanation && (
            <div className="p-5 sm:p-6">
              <h3 className="text-xs font-semibold tracking-wide text-violet-600 dark:text-violet-400 mb-2">
                {copy.translator.nuanceTitle}
              </h3>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed max-w-4xl">
                {result.nuanceExplanation}
              </p>
            </div>
          )}

          {result.alternatives.length > 0 && (
            <div className="p-5 sm:p-6">
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 mb-3">
                {copy.translator.alternativesTitle}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {result.alternatives.map((alt, idx) => (
                  <div
                    key={idx}
                    className="flex items-start justify-between gap-3 py-2.5 px-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {alt.text}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {alt.note}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void speak(alt.text, targetLang, `alt_${idx}`, style)}
                        aria-label={copy.translator.listen}
                        className="p-1.5 rounded-md text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopy(alt.text, `alt_${idx}`)}
                        aria-label={copy.translator.copy}
                        className="p-1.5 rounded-md text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                      >
                        {copiedKey === `alt_${idx}` ? (
                          <Check className="w-3.5 h-3.5 text-blue-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.examples.length > 0 && (
            <div className="p-5 sm:p-6">
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 mb-3">
                {copy.translator.examplesTitle}
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {result.examples.map((ex, idx) => (
                  <div key={idx} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {ex.target}
                      </p>
                      {ex.romanization && (
                        <p className="text-xs font-mono text-violet-600 dark:text-violet-400">
                          {ex.romanization}
                        </p>
                      )}
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {ex.source}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void speak(ex.target, targetLang, `ex_${idx}`, style)}
                      aria-label={copy.translator.listen}
                      className="p-2 rounded-lg text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.vocabulary.length > 0 && (
            <div className="p-5 sm:p-6">
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 mb-3">
                {copy.translator.vocabularyTitle}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3">
                {result.vocabulary.map((item, idx) => (
                  <div key={idx} className="py-1.5">
                    <div className="flex items-baseline gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.word}
                      </span>
                      <span className="text-xs text-slate-400 dark:text-slate-500">
                        {item.partOfSpeech}
                      </span>
                    </div>
                    {item.reading && (
                      <p className="text-xs font-mono text-violet-600 dark:text-violet-400">
                        {item.reading}
                      </p>
                    )}
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      {item.meaning}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.section>
      )}
    </div>
  );
}
