import { useCallback, useEffect, useMemo, useState } from 'react';
import { Camera, Languages, MessageSquare } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  AppSettings,
  HomeWorkspaceMode,
  LanguageCode,
  NavTab,
  SourceLanguageCode,
  TranslationRecord,
  TranslationResponse,
  TranslationStyle,
} from './shared/types';
import { getCopy } from './constants/i18n';
import { loadHistory, loadSettings, saveHistory, saveSettings } from './utils/storage';
import { Navbar } from './components/Navbar';
import { TranslatorWorkspace } from './components/TranslatorWorkspace';
import { ImageTranslator } from './components/ImageTranslator';
import { ConversationMode } from './components/ConversationMode';
import { LibraryView } from './components/LibraryView';
import { DictionaryView } from './components/DictionaryView';
import { SettingsView } from './components/SettingsView';
import { Toast, type ToastState } from './components/Toast';

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [history, setHistory] = useState<TranslationRecord[]>(() => loadHistory());
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [homeMode, setHomeMode] = useState<HomeWorkspaceMode>('text');

  const [sourceLang, setSourceLang] = useState<SourceLanguageCode>(
    () => loadSettings().defaultSourceLang,
  );
  const [targetLang, setTargetLang] = useState<LanguageCode>(
    () => loadSettings().defaultTargetLang,
  );
  const [style, setStyle] = useState<TranslationStyle>(() => loadSettings().defaultStyle);
  const [sourceText, setSourceText] = useState('');
  const [result, setResult] = useState<TranslationResponse | null>(null);
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);

  const [toast, setToast] = useState<ToastState | null>(null);
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches,
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    settings.theme === 'system' ? (systemDark ? 'dark' : 'light') : settings.theme;

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [resolvedTheme]);

  const notify = useCallback((type: 'success' | 'error', message: string) => {
    const id = Date.now();
    setToast({ id, type, message });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3200);
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const handleToggleTheme = () => {
    updateSettings({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' });
  };

  const handleAddHistory = useCallback((record: TranslationRecord) => {
    setHistory((prev) => {
      const next = [record, ...prev].slice(0, 150);
      saveHistory(next);
      return next;
    });
  }, []);

  const handleToggleFavorite = useCallback((id: string) => {
    setHistory((prev) => {
      const next = prev.map((item) =>
        item.id === id ? { ...item, isFavorite: !item.isFavorite } : item,
      );
      saveHistory(next);
      return next;
    });
  }, []);

  const handleDeleteRecord = useCallback((id: string) => {
    setHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveHistory(next);
      return next;
    });
  }, []);

  const handleClearAllHistory = useCallback(() => {
    setHistory((prev) => {
      // Keep favorites if user only cleared history, or wipe all? Clearing history clears all non-favorites?
      // Better UX: clear history list completely so user sees empty state as expected.
      saveHistory([]);
      return [];
    });
  }, []);

  const handleClearFavorites = useCallback(() => {
    setHistory((prev) => {
      const next = prev.map((item) => ({ ...item, isFavorite: false }));
      saveHistory(next);
      return next;
    });
  }, []);

  const handleOpenRecord = useCallback((rec: TranslationRecord) => {
    setSourceLang(rec.sourceLang);
    setTargetLang(rec.targetLang);
    setStyle(rec.style);
    setSourceText(rec.sourceText);
    setActiveRecordId(rec.id);
    setResult({
      translatedText: rec.translatedText,
      detectedSourceLang: rec.detectedSourceLang,
      romanization: rec.romanization || '',
      sourceRomanization: '',
      nuanceExplanation: rec.nuanceExplanation || '',
      alternatives: rec.alternatives || [],
      examples: rec.examples || [],
      vocabulary: rec.vocabulary || [],
    });
    setHomeMode('text');
    setActiveTab('home');
  }, []);

  const favoritesSet = useMemo(
    () => new Set(history.filter((h) => h.isFavorite).map((h) => h.id)),
    [history],
  );

  const isActiveRecordFavorite = Boolean(activeRecordId && favoritesSet.has(activeRecordId));
  const copy = getCopy(settings.uiLanguage);

  const workspaceModes: { id: HomeWorkspaceMode; label: string; icon: typeof Languages }[] = [
    { id: 'text', label: copy.modes.text, icon: Languages },
    { id: 'image', label: copy.modes.image, icon: Camera },
    { id: 'conversation', label: copy.modes.conversation, icon: MessageSquare },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        resolvedTheme={resolvedTheme}
        themeMode={settings.theme}
        onToggleTheme={handleToggleTheme}
        uiLang={settings.uiLanguage}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-24 md:pb-12">
        <AnimatePresence mode="wait">
          {activeTab === 'home' && (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-6"
            >
              {/* Workspace Hero Header + Mode Switcher */}
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="max-w-2xl">
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 [text-wrap:balance]">
                    {copy.translator.headline}
                  </h1>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
                    {copy.translator.subhead}
                  </p>
                </div>

                {/* Mode Switcher */}
                <div
                  role="tablist"
                  aria-label="Translator modes"
                  className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl self-start md:self-auto"
                >
                  {workspaceModes.map((mode) => {
                    const Icon = mode.icon;
                    const active = homeMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        role="tab"
                        aria-selected={active}
                        type="button"
                        onClick={() => setHomeMode(mode.id)}
                        className={`min-h-[40px] px-3.5 py-2 inline-flex items-center gap-2 text-xs font-semibold rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                          active
                            ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{mode.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {homeMode === 'text' && (
                <TranslatorWorkspace
                  settings={settings}
                  sourceText={sourceText}
                  setSourceText={setSourceText}
                  sourceLang={sourceLang}
                  setSourceLang={setSourceLang}
                  targetLang={targetLang}
                  setTargetLang={setTargetLang}
                  style={style}
                  setStyle={setStyle}
                  result={result}
                  setResult={setResult}
                  activeRecordId={activeRecordId}
                  setActiveRecordId={setActiveRecordId}
                  isFavorite={isActiveRecordFavorite}
                  onAddHistory={handleAddHistory}
                  onToggleFavorite={handleToggleFavorite}
                  onNotify={notify}
                />
              )}

              {homeMode === 'image' && (
                <ImageTranslator
                  settings={settings}
                  sourceLang={sourceLang}
                  setSourceLang={setSourceLang}
                  targetLang={targetLang}
                  setTargetLang={setTargetLang}
                  style={style}
                  setStyle={setStyle}
                  onAddHistory={handleAddHistory}
                  onToggleFavorite={handleToggleFavorite}
                  favoritesSet={favoritesSet}
                  onNotify={notify}
                />
              )}

              {homeMode === 'conversation' && (
                <ConversationMode settings={settings} onNotify={notify} />
              )}
            </motion.div>
          )}

          {activeTab === 'history' && (
            <motion.div
              key="history"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
            >
              <LibraryView
                mode="history"
                records={history}
                settings={settings}
                onToggleFavorite={handleToggleFavorite}
                onDeleteRecord={handleDeleteRecord}
                onClearAllHistory={handleClearAllHistory}
                onOpenRecord={handleOpenRecord}
                onGoHome={() => setActiveTab('home')}
                onNotify={notify}
              />
            </motion.div>
          )}

          {activeTab === 'favorites' && (
            <motion.div
              key="favorites"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
            >
              <LibraryView
                mode="favorites"
                records={history}
                settings={settings}
                onToggleFavorite={handleToggleFavorite}
                onDeleteRecord={handleDeleteRecord}
                onClearAllHistory={handleClearAllHistory}
                onOpenRecord={handleOpenRecord}
                onGoHome={() => setActiveTab('home')}
                onNotify={notify}
              />
            </motion.div>
          )}

          {activeTab === 'dictionary' && (
            <motion.div
              key="dictionary"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
            >
              <DictionaryView settings={settings} onNotify={notify} />
            </motion.div>
          )}

          {activeTab === 'settings' && (
            <motion.div
              key="settings"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
            >
              <SettingsView
                settings={settings}
                onUpdateSettings={updateSettings}
                onClearHistory={handleClearAllHistory}
                onClearFavorites={handleClearFavorites}
                onNotify={notify}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
