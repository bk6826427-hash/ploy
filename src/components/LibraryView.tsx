import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Check,
  Copy,
  Download,
  FileText,
  Search,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import type { AppSettings, LanguageCode, TranslationRecord } from '../shared/types';
import { LANGUAGES, getLanguageLabel } from '../constants/languages';
import { getCopy } from '../constants/i18n';
import { exportRecordsAsPdf, exportRecordsAsTxt } from '../utils/export';
import { useTextToSpeech } from '../hooks/useSpeech';

interface LibraryViewProps {
  mode: 'history' | 'favorites';
  records: TranslationRecord[];
  settings: AppSettings;
  onToggleFavorite: (id: string) => void;
  onDeleteRecord: (id: string) => void;
  onClearAllHistory: () => void;
  onOpenRecord: (record: TranslationRecord) => void;
  onGoHome: () => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function LibraryView({
  mode,
  records,
  settings,
  onToggleFavorite,
  onDeleteRecord,
  onClearAllHistory,
  onOpenRecord,
  onGoHome,
  onNotify,
}: LibraryViewProps) {
  const copy = getCopy(settings.uiLanguage);
  const [query, setQuery] = useState('');
  const [langFilter, setLangFilter] = useState<'all' | LanguageCode>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const { speak, speakingKey } = useTextToSpeech({
    useAiVoice: settings.useAiVoice,
    speechRate: settings.speechRate,
  });

  const filtered = useMemo(() => {
    const base = mode === 'favorites' ? records.filter((r) => r.isFavorite) : records;
    const q = query.trim().toLowerCase();
    return base.filter((item) => {
      const matchesLang =
        langFilter === 'all' ||
        item.targetLang === langFilter ||
        item.detectedSourceLang === langFilter;
      const matchesQuery =
        !q ||
        item.sourceText.toLowerCase().includes(q) ||
        item.translatedText.toLowerCase().includes(q);
      return matchesLang && matchesQuery;
    });
  }, [langFilter, mode, query, records]);

  const title = mode === 'history' ? copy.history.title : copy.favorites.title;
  const subtitle = mode === 'history' ? copy.history.subtitle : copy.favorites.subtitle;

  const handleCopy = async (rec: TranslationRecord) => {
    await navigator.clipboard.writeText(rec.translatedText);
    setCopiedId(rec.id);
    onNotify('success', copy.toasts.copied);
    setTimeout(() => setCopiedId((curr) => (curr === rec.id ? null : curr)), 1500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {title}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{subtitle}</p>
        </div>

        {filtered.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                exportRecordsAsTxt(filtered, settings.uiLanguage, `lumina-${mode}`);
                onNotify('success', copy.toasts.exportedTxt);
              }}
              className="min-h-[40px] px-3.5 py-2 inline-flex items-center gap-1.5 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-blue-600" />
              <span>{copy.history.exportAllTxt}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void exportRecordsAsPdf(filtered, settings.uiLanguage, `lumina-${mode}`).then(() =>
                  onNotify('success', copy.toasts.exportedPdf),
                );
              }}
              className="min-h-[40px] px-3.5 py-2 inline-flex items-center gap-1.5 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-violet-600" />
              <span>{copy.history.exportAllPdf}</span>
            </button>
            {mode === 'history' && (
              <button
                type="button"
                onClick={() => {
                  onClearAllHistory();
                  onNotify('success', copy.settings.historyCleared);
                }}
                className="min-h-[40px] px-3.5 py-2 inline-flex items-center gap-1.5 text-xs font-medium rounded-xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{copy.history.clearAll}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              mode === 'history' ? copy.history.searchPlaceholder : copy.favorites.searchPlaceholder
            }
            className="w-full min-h-[44px] pl-10 pr-4 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-x-auto">
          <button
            type="button"
            onClick={() => setLangFilter('all')}
            className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              langFilter === 'all'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {copy.history.allLanguages}
          </button>
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => setLangFilter(l.code)}
              className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                langFilter === l.code
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {l.flag} {l.code === 'zh-CN' ? 'ZH' : l.code.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Records List */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-12 text-center shadow-xs">
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {mode === 'history' ? copy.history.emptyTitle : copy.favorites.emptyTitle}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto">
            {mode === 'history' ? copy.history.emptyDesc : copy.favorites.emptyDesc}
          </p>
          <button
            type="button"
            onClick={onGoHome}
            className="mt-5 min-h-[42px] px-5 py-2 inline-flex items-center gap-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors"
          >
            <span>{mode === 'history' ? copy.history.goHome : copy.favorites.goHome}</span>
          </button>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 shadow-xs">
          {filtered.map((rec) => (
            <div key={rec.id} className="p-5 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {getLanguageLabel(rec.detectedSourceLang || rec.sourceLang, settings.uiLanguage)}
                  </span>
                  <span>→</span>
                  <span className="font-medium text-blue-600 dark:text-blue-400">
                    {getLanguageLabel(rec.targetLang, settings.uiLanguage)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{rec.style}</span>
                  <span aria-hidden="true">·</span>
                  <span>{new Date(rec.timestamp).toLocaleString()}</span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onOpenRecord(rec)}
                    title={copy.history.openInTranslator}
                    className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{copy.history.openInTranslator}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void speak(rec.translatedText, rec.targetLang, rec.id, rec.style)}
                    aria-label={copy.translator.listen}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    {speakingKey === rec.id ? (
                      <Square className="w-3.5 h-3.5 fill-current text-blue-600" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopy(rec)}
                    aria-label={copy.translator.copy}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    {copiedId === rec.id ? (
                      <Check className="w-4 h-4 text-blue-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(rec.id)}
                    aria-label={rec.isFavorite ? copy.favorites.remove : copy.translator.favoriteAdd}
                    className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg transition-colors ${
                      rec.isFavorite
                        ? 'text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/40'
                        : 'text-slate-400 hover:text-violet-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Bookmark className={`w-4 h-4 ${rec.isFavorite ? 'fill-current' : ''}`} />
                  </button>
                  {mode === 'history' && (
                    <button
                      type="button"
                      onClick={() => onDeleteRecord(rec.id)}
                      aria-label={copy.history.deleteItem}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                <p className="text-sm text-slate-600 dark:text-slate-400 whitespace-pre-wrap leading-relaxed">
                  {rec.sourceText}
                </p>
                <div>
                  <p className="text-base font-medium text-slate-900 dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                    {rec.translatedText}
                  </p>
                  {rec.romanization && (
                    <p className="text-xs font-mono text-violet-600 dark:text-violet-400 mt-1">
                      {rec.romanization}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
