import { useState } from 'react';
import { BookOpen, ChevronDown, Loader2, Search, Volume2 } from 'lucide-react';
import type {
  AppSettings,
  DictionaryResponse,
  LanguageCode,
  SourceLanguageCode,
} from '../shared/types';
import { LANGUAGES, getLanguageLabel } from '../constants/languages';
import { getCopy } from '../constants/i18n';
import { lookupDictionary } from '../utils/api';
import { useTextToSpeech } from '../hooks/useSpeech';

interface DictionaryViewProps {
  settings: AppSettings;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

const SAMPLE_WORDS: { word: string; source: SourceLanguageCode; target: LanguageCode }[] = [
  { word: 'เกรงใจ', source: 'th', target: 'en' },
  { word: 'serendipity', source: 'en', target: 'th' },
  { word: '頑張る', source: 'ja', target: 'en' },
  { word: '눈치', source: 'ko', target: 'th' },
  { word: '缘分', source: 'zh-CN', target: 'en' },
];

export function DictionaryView({ settings, onNotify }: DictionaryViewProps) {
  const copy = getCopy(settings.uiLanguage);
  const [query, setQuery] = useState('');
  const [sourceLang, setSourceLang] = useState<SourceLanguageCode>('auto');
  const [targetLang, setTargetLang] = useState<LanguageCode>(settings.defaultTargetLang);
  const [isLoading, setIsLoading] = useState(false);
  const [entry, setEntry] = useState<DictionaryResponse | null>(null);

  const { speak } = useTextToSpeech({
    useAiVoice: settings.useAiVoice,
    speechRate: settings.speechRate,
  });

  const handleLookup = async (
    term = query,
    src: SourceLanguageCode = sourceLang,
    tgt: LanguageCode = targetLang,
  ) => {
    const clean = term.trim();
    if (!clean) return;
    setIsLoading(true);
    try {
      const res = await lookupDictionary({
        word: clean,
        sourceLang: src,
        targetLang: tgt,
        explanationLang: settings.uiLanguage,
      });
      setEntry(res);
      onNotify('success', copy.toasts.dictSuccess);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : copy.toasts.translateError);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
          {copy.dictionary.title}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          {copy.dictionary.subtitle}
        </p>
      </div>

      {/* Search Card */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleLookup();
        }}
        className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs"
      >
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={copy.dictionary.placeholder}
              maxLength={200}
              className="w-full min-h-[46px] pl-10 pr-4 text-sm sm:text-base bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial min-w-[140px]">
              <select
                aria-label={copy.translator.sourceLabel}
                value={sourceLang}
                onChange={(e) => setSourceLang(e.target.value as SourceLanguageCode)}
                className="w-full appearance-none min-h-[46px] pl-3 pr-8 text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                <option value="auto">✨ {getLanguageLabel('auto', settings.uiLanguage, false)}</option>
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.flag} {settings.uiLanguage === 'th' ? l.thaiName : l.englishName}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>

            <span className="text-xs text-slate-400">→</span>

            <div className="relative flex-1 sm:flex-initial min-w-[140px]">
              <select
                aria-label={copy.translator.targetLabel}
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value as LanguageCode)}
                className="w-full appearance-none min-h-[46px] pl-3 pr-8 text-xs font-medium bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900/60 rounded-xl text-blue-700 dark:text-blue-300 cursor-pointer"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                    {l.flag} {settings.uiLanguage === 'th' ? l.thaiName : l.englishName}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-blue-500 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>

            <button
              type="submit"
              disabled={!query.trim() || isLoading}
              className="min-h-[46px] px-5 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-45 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{copy.dictionary.searching}</span>
                </>
              ) : (
                <span>{copy.dictionary.searchBtn}</span>
              )}
            </button>
          </div>
        </div>

        {/* Sample quick lookups */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs text-slate-400 dark:text-slate-500">
            {copy.translator.sampleBtn}:
          </span>
          {SAMPLE_WORDS.map((s) => (
            <button
              key={s.word}
              type="button"
              onClick={() => {
                setQuery(s.word);
                setSourceLang(s.source);
                setTargetLang(s.target);
                void handleLookup(s.word, s.source, s.target);
              }}
              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 px-2.5 py-1 rounded-lg bg-slate-100/80 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
            >
              {s.word}
            </button>
          ))}
        </div>
      </form>

      {/* Entry Output */}
      {isLoading ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="h-7 w-1/3 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
          <div className="h-4 w-1/2 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
          <div className="h-20 w-full bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
        </div>
      ) : entry ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 shadow-xs">
          {/* Word Header */}
          <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50">
                  {entry.word}
                </h2>
                <button
                  type="button"
                  onClick={() => void speak(entry.word, entry.detectedLang, 'dict_word')}
                  aria-label="Pronounce word"
                  className="p-2 rounded-lg text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{getLanguageLabel(entry.detectedLang, settings.uiLanguage)}</span>
                {entry.phonetic && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-violet-600 dark:text-violet-400">
                      {entry.phonetic}
                    </span>
                  </>
                )}
                {entry.partOfSpeech && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="italic">{entry.partOfSpeech}</span>
                  </>
                )}
              </div>
            </div>

            <div className="sm:text-right">
              <div className="flex items-center sm:justify-end gap-2">
                <span className="text-xl sm:text-2xl font-bold text-blue-600 dark:text-blue-400">
                  {entry.primaryTranslation}
                </span>
                <button
                  type="button"
                  onClick={() => void speak(entry.primaryTranslation, targetLang, 'dict_target')}
                  aria-label="Pronounce translation"
                  className="p-2 rounded-lg text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
              {entry.targetPhonetic && (
                <p className="text-xs font-mono text-violet-600 dark:text-violet-400 mt-0.5">
                  {entry.targetPhonetic}
                </p>
              )}
            </div>
          </div>

          {/* Definitions */}
          {entry.definitions.length > 0 && (
            <div className="p-6 space-y-3">
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                {copy.dictionary.definitions}
              </h3>
              <ol className="space-y-3">
                {entry.definitions.map((def, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <span className="text-xs font-mono text-slate-400 tabular-nums mt-1">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {def.meaning}
                        </span>
                        {def.register && (
                          <span className="text-xs text-violet-600 dark:text-violet-400">
                            · {def.register}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {def.explanation}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Synonyms & Antonyms */}
          {(entry.synonyms.length > 0 || entry.antonyms.length > 0) && (
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              {entry.synonyms.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 mb-3">
                    {copy.dictionary.synonyms}
                  </h3>
                  <div className="space-y-2">
                    {entry.synonyms.map((syn, idx) => (
                      <div key={idx} className="text-sm">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {syn.term}
                        </span>
                        {syn.reading && (
                          <span className="ml-2 text-xs font-mono text-violet-600 dark:text-violet-400">
                            {syn.reading}
                          </span>
                        )}
                        <p className="text-xs text-slate-500 dark:text-slate-400">{syn.nuance}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {entry.antonyms.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 mb-3">
                    {copy.dictionary.antonyms}
                  </h3>
                  <div className="space-y-2">
                    {entry.antonyms.map((ant, idx) => (
                      <div key={idx} className="text-sm">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {ant.term}
                        </span>
                        {ant.reading && (
                          <span className="ml-2 text-xs font-mono text-violet-600 dark:text-violet-400">
                            {ant.reading}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Examples */}
          {entry.examples.length > 0 && (
            <div className="p-6 space-y-3">
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400">
                {copy.dictionary.examples}
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {entry.examples.map((ex, idx) => (
                  <div key={idx} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {ex.sentence}
                      </p>
                      {ex.reading && (
                        <p className="text-xs font-mono text-violet-600 dark:text-violet-400">
                          {ex.reading}
                        </p>
                      )}
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {ex.translation}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void speak(ex.sentence, entry.detectedLang, `dict_ex_${idx}`)}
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

          {/* Cultural Note */}
          {entry.culturalNote && (
            <div className="p-6">
              <h3 className="text-xs font-semibold tracking-wide text-violet-600 dark:text-violet-400 mb-2">
                {copy.dictionary.culturalNote}
              </h3>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed max-w-4xl">
                {entry.culturalNote}
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-12 text-center shadow-xs">
          <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-4">
            <BookOpen className="w-6 h-6" />
          </div>
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {copy.dictionary.emptyTitle}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto">
            {copy.dictionary.emptyDesc}
          </p>
        </div>
      )}
    </div>
  );
}
