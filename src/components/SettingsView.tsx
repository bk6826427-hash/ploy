import { ChevronDown, Trash2 } from 'lucide-react';
import type {
  AppSettings,
  LanguageCode,
  SourceLanguageCode,
  ThemeMode,
  TranslationStyle,
  UILanguage,
} from '../shared/types';
import { LANGUAGES, TRANSLATION_STYLES, getLanguageLabel } from '../constants/languages';
import { getCopy } from '../constants/i18n';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onClearHistory: () => void;
  onClearFavorites: () => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function SettingsView({
  settings,
  onUpdateSettings,
  onClearHistory,
  onClearFavorites,
  onNotify,
}: SettingsViewProps) {
  const copy = getCopy(settings.uiLanguage);

  const themeOptions: { id: ThemeMode; label: string }[] = [
    { id: 'light', label: copy.settings.themeLight },
    { id: 'dark', label: copy.settings.themeDark },
    { id: 'system', label: copy.settings.themeSystem },
  ];

  const uiLangOptions: { id: UILanguage; label: string }[] = [
    { id: 'en', label: 'English' },
    { id: 'th', label: 'ภาษาไทย' },
  ];

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
          {copy.settings.title}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          {copy.settings.subtitle}
        </p>
      </div>

      {/* Appearance & UI Language */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 shadow-xs">
        <div className="px-6 py-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {copy.settings.appearanceSection}
          </h2>
        </div>

        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {copy.settings.themeLabel}
          </span>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl self-start sm:self-auto">
            {themeOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ theme: opt.id })}
                className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  settings.theme === opt.id
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {copy.settings.uiLangLabel}
          </span>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl self-start sm:self-auto">
            {uiLangOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ uiLanguage: opt.id })}
                className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  settings.uiLanguage === opt.id
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Translation Defaults */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 shadow-xs">
        <div className="px-6 py-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {copy.settings.defaultsSection}
          </h2>
        </div>

        <div className="p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
              {copy.settings.defaultSource}
            </label>
            <div className="relative">
              <select
                value={settings.defaultSourceLang}
                onChange={(e) =>
                  onUpdateSettings({ defaultSourceLang: e.target.value as SourceLanguageCode })
                }
                className="w-full appearance-none min-h-[42px] pl-3.5 pr-8 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
              >
                <option value="auto">✨ {getLanguageLabel('auto', settings.uiLanguage, false)}</option>
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.flag} {settings.uiLanguage === 'th' ? l.thaiName : l.englishName}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
              {copy.settings.defaultTarget}
            </label>
            <div className="relative">
              <select
                value={settings.defaultTargetLang}
                onChange={(e) =>
                  onUpdateSettings({ defaultTargetLang: e.target.value as LanguageCode })
                }
                className="w-full appearance-none min-h-[42px] pl-3.5 pr-8 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.flag} {settings.uiLanguage === 'th' ? l.thaiName : l.englishName}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
              {copy.settings.defaultStyle}
            </label>
            <div className="relative">
              <select
                value={settings.defaultStyle}
                onChange={(e) =>
                  onUpdateSettings({ defaultStyle: e.target.value as TranslationStyle })
                }
                className="w-full appearance-none min-h-[42px] pl-3.5 pr-8 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
              >
                {TRANSLATION_STYLES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {settings.uiLanguage === 'th' ? s.labelTh : s.labelEn}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>
        </div>

        <div className="p-6 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {copy.settings.autoTranslateLabel}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {copy.settings.autoTranslateDesc}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.autoTranslate}
            onClick={() => onUpdateSettings({ autoTranslate: !settings.autoTranslate })}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
              settings.autoTranslate ? 'bg-blue-600' : 'bg-slate-200 dark:bg-slate-700'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                settings.autoTranslate ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Speech & Audio */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 shadow-xs">
        <div className="px-6 py-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {copy.settings.speechSection}
          </h2>
        </div>

        <div className="p-6 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {copy.settings.aiVoiceLabel}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {copy.settings.aiVoiceDesc}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.useAiVoice}
            onClick={() => onUpdateSettings({ useAiVoice: !settings.useAiVoice })}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
              settings.useAiVoice ? 'bg-blue-600' : 'bg-slate-200 dark:bg-slate-700'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                settings.useAiVoice ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {copy.settings.speechRateLabel}
          </span>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl self-start sm:self-auto">
            {[0.8, 1.0, 1.2].map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => onUpdateSettings({ speechRate: rate })}
                className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold tabular-nums rounded-lg transition-colors ${
                  settings.speechRate === rate
                    ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {rate.toFixed(1)}x
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {copy.settings.autoSpeakConvLabel}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {copy.settings.autoSpeakConvDesc}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.autoSpeakConversation}
            onClick={() =>
              onUpdateSettings({ autoSpeakConversation: !settings.autoSpeakConversation })
            }
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
              settings.autoSpeakConversation ? 'bg-blue-600' : 'bg-slate-200 dark:bg-slate-700'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                settings.autoSpeakConversation ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Saved Data */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 shadow-xs">
        <div className="px-6 py-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {copy.settings.dataSection}
          </h2>
        </div>

        <div className="p-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              onClearHistory();
              onNotify('success', copy.settings.historyCleared);
            }}
            className="min-h-[42px] px-4 py-2 inline-flex items-center gap-2 text-xs font-semibold rounded-xl border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>{copy.settings.clearHistoryBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClearFavorites();
              onNotify('success', copy.settings.favoritesCleared);
            }}
            className="min-h-[42px] px-4 py-2 inline-flex items-center gap-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>{copy.settings.clearFavoritesBtn}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
