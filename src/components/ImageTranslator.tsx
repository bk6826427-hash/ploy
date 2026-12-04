import { useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  Copy,
  ImagePlus,
  Loader2,
  Sparkles,
  Square,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  ImageTranslationResponse,
  LanguageCode,
  SourceLanguageCode,
  TranslationRecord,
  TranslationStyle,
} from '../shared/types';
import { LANGUAGES, TRANSLATION_STYLES, getLanguageLabel } from '../constants/languages';
import { getCopy } from '../constants/i18n';
import { translateImage } from '../utils/api';
import { useTextToSpeech } from '../hooks/useSpeech';

interface ImageTranslatorProps {
  settings: AppSettings;
  sourceLang: SourceLanguageCode;
  setSourceLang: (val: SourceLanguageCode) => void;
  targetLang: LanguageCode;
  setTargetLang: (val: LanguageCode) => void;
  style: TranslationStyle;
  setStyle: (val: TranslationStyle) => void;
  onAddHistory: (record: TranslationRecord) => void;
  onToggleFavorite: (id: string) => void;
  favoritesSet: Set<string>;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function ImageTranslator({
  settings,
  sourceLang,
  setSourceLang,
  targetLang,
  setTargetLang,
  style,
  setStyle,
  onAddHistory,
  onToggleFavorite,
  favoritesSet,
  onNotify,
}: ImageTranslatorProps) {
  const copy = getCopy(settings.uiLanguage);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageData, setImageData] = useState<{ base64: string; mimeType: string; name: string } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<ImageTranslationResponse | null>(null);
  const [recordId, setRecordId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const { speak, speakingKey, loadingKey } = useTextToSpeech({
    useAiVoice: settings.useAiVoice,
    speechRate: settings.speechRate,
  });

  const handleFile = (file: File) => {
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.type)) {
      onNotify('error', 'Please select a PNG, JPG, WEBP, or GIF image.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      onNotify('error', 'Image size must be under 8 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx < 0) return;
      setPreviewUrl(dataUrl);
      setImageData({
        base64: dataUrl.slice(commaIdx + 1),
        mimeType: file.type,
        name: file.name,
      });
      setResult(null);
      setRecordId(null);
    };
    reader.readAsDataURL(file);
  };

  const handleRunOcr = async () => {
    if (!imageData) return;
    setIsProcessing(true);
    try {
      const res = await translateImage({
        imageBase64: imageData.base64,
        mimeType: imageData.mimeType,
        sourceLang,
        targetLang,
        style,
        explanationLang: settings.uiLanguage,
      });
      setResult(res);
      if (res.extractedText.trim() && res.translatedText.trim()) {
        const newId = `img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        setRecordId(newId);
        onAddHistory({
          id: newId,
          sourceText: res.extractedText,
          translatedText: res.translatedText,
          sourceLang,
          detectedSourceLang: res.detectedSourceLang,
          targetLang,
          style,
          romanization: res.romanization,
          nuanceExplanation: res.nuanceExplanation,
          timestamp: Date.now(),
          isFavorite: false,
          kind: 'image',
        });
        onNotify('success', copy.toasts.imageSuccess);
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : copy.toasts.translateError);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.translatedText) return;
    await navigator.clipboard.writeText(result.translatedText);
    setCopied(true);
    onNotify('success', copy.toasts.copied);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="space-y-6">
      {/* Language & Style Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl p-1.5 shadow-xs">
          <div className="relative flex-1 sm:flex-initial min-w-[155px]">
            <select
              aria-label={copy.translator.sourceLabel}
              value={sourceLang}
              onChange={(e) => setSourceLang(e.target.value as SourceLanguageCode)}
              className="w-full appearance-none min-h-[42px] pl-3.5 pr-9 py-2 text-sm font-medium text-slate-900 dark:text-slate-100 bg-transparent rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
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

          <span className="text-xs font-medium text-slate-400 px-1">→</span>

          <div className="relative flex-1 sm:flex-initial min-w-[155px]">
            <select
              aria-label={copy.translator.targetLabel}
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value as LanguageCode)}
              className="w-full appearance-none min-h-[42px] pl-3.5 pr-9 py-2 text-sm font-medium text-blue-700 dark:text-blue-300 bg-blue-50/60 dark:bg-blue-950/40 rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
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

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-xl overflow-x-auto">
          {TRANSLATION_STYLES.map((item) => {
            const active = style === item.id;
            const label = settings.uiLanguage === 'th' ? item.labelTh : item.labelEn;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setStyle(item.id)}
                className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 ${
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

      {/* Two-Column Upload + OCR Output */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Upload / Preview Card */}
        <div className="flex flex-col bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const f = e.dataTransfer.files?.[0];
              if (f) handleFile(f);
            }}
            className={`flex-1 flex flex-col items-center justify-center p-6 text-center transition-colors min-h-[280px] ${
              isDragging ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''
            }`}
          >
            {previewUrl ? (
              <div className="w-full space-y-4">
                <div className="relative rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 max-h-[320px] flex items-center justify-center">
                  <img
                    src={previewUrl}
                    alt="Uploaded document preview"
                    referrerPolicy="no-referrer"
                    className="max-h-[300px] w-auto object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewUrl(null);
                      setImageData(null);
                      setResult(null);
                      setRecordId(null);
                    }}
                    aria-label="Remove image"
                    className="absolute top-2.5 right-2.5 p-2 rounded-lg bg-slate-900/75 text-white hover:bg-slate-900 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="truncate max-w-[220px]">{imageData?.name}</span>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {copy.image.changeBtn}
                  </button>
                </div>
              </div>
            ) : (
              <div className="max-w-sm space-y-4">
                <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
                  <ImagePlus className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {copy.image.dropTitle}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {copy.image.dropHint}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[42px] px-4 py-2 inline-flex items-center gap-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  <Upload className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span>{copy.image.chooseBtn}</span>
                </button>
              </div>
            )}
          </div>

          <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-900/60 flex justify-end">
            <button
              type="button"
              disabled={!imageData || isProcessing}
              onClick={() => void handleRunOcr()}
              className="min-h-[42px] px-5 py-2 inline-flex items-center gap-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-45 disabled:pointer-events-none rounded-xl transition-colors"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{copy.image.processing}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{copy.image.extractBtn}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* OCR Result Card */}
        <div className="flex flex-col bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-slate-800/80">
            <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              {copy.image.translatedTitle}
            </span>
            {result?.detectedSourceLang && (
              <span className="text-xs text-violet-600 dark:text-violet-400 font-medium">
                {copy.translator.detectedPrefix}{' '}
                {getLanguageLabel(result.detectedSourceLang, settings.uiLanguage, false)}
              </span>
            )}
          </div>

          <div className="flex-1 p-5 space-y-5">
            {isProcessing ? (
              <div className="space-y-3 py-4">
                <div className="h-4 w-1/3 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
                <div className="h-5 w-4/5 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
                <div className="h-5 w-2/3 bg-slate-100 dark:bg-slate-800 rounded animate-pulse" />
              </div>
            ) : result ? (
              result.extractedText.trim() ? (
                <>
                  <div>
                    <h4 className="text-xs font-medium text-slate-400 dark:text-slate-500 mb-1.5">
                      {copy.image.extractedTitle}
                    </h4>
                    <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3.5">
                      {result.extractedText}
                    </p>
                  </div>

                  <div>
                    <h4 className="text-xs font-medium text-slate-400 dark:text-slate-500 mb-1.5">
                      {copy.image.translatedTitle}
                    </h4>
                    <p className="text-lg font-medium text-slate-900 dark:text-slate-50 whitespace-pre-wrap leading-relaxed">
                      {result.translatedText}
                    </p>
                    {result.romanization && (
                      <p className="mt-2 text-xs font-mono text-violet-600 dark:text-violet-400">
                        {result.romanization}
                      </p>
                    )}
                  </div>

                  {result.nuanceExplanation && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-2 border-t border-slate-100 dark:border-slate-800">
                      {result.nuanceExplanation}
                    </p>
                  )}
                </>
              ) : (
                <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  {copy.image.noTextFound}
                </div>
              )
            ) : (
              <div className="flex-1 flex items-center justify-center py-12 text-center">
                <p className="text-sm text-slate-400 dark:text-slate-500 max-w-xs leading-relaxed">
                  {copy.translator.resultPlaceholder}
                </p>
              </div>
            )}
          </div>

          <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-900/60 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!result?.translatedText}
                onClick={() => void handleCopy()}
                className="min-h-[40px] px-3.5 py-2 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-blue-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? copy.translator.copied : copy.translator.copy}</span>
              </button>

              <button
                type="button"
                disabled={!result?.translatedText}
                onClick={() =>
                  result && void speak(result.translatedText, targetLang, 'ocr_target', style)
                }
                className="min-h-[40px] px-3.5 py-2 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40"
              >
                {loadingKey === 'ocr_target' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                ) : speakingKey === 'ocr_target' ? (
                  <Square className="w-3.5 h-3.5 fill-current text-blue-600" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                )}
                <span>{copy.translator.listen}</span>
              </button>
            </div>

            <button
              type="button"
              disabled={!recordId}
              onClick={() => recordId && onToggleFavorite(recordId)}
              className={`min-h-[40px] px-3.5 py-2 inline-flex items-center gap-1.5 text-xs font-medium rounded-lg border disabled:opacity-40 ${
                recordId && favoritesSet.has(recordId)
                  ? 'bg-violet-50 dark:bg-violet-950/50 border-violet-200 dark:border-violet-800 text-violet-700 dark:text-violet-300'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Bookmark
                className={`w-3.5 h-3.5 ${recordId && favoritesSet.has(recordId) ? 'fill-current' : ''}`}
              />
              <span>
                {recordId && favoritesSet.has(recordId)
                  ? copy.translator.favoriteSaved
                  : copy.translator.favoriteAdd}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Line-by-line segments if available */}
      {result && result.segments.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs">
          <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 mb-3">
            {copy.image.segmentsTitle}
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {result.segments.map((seg, i) => (
              <div key={i} className="py-3 first:pt-0 last:pb-0 grid grid-cols-1 md:grid-cols-2 gap-3">
                <p className="text-sm text-slate-600 dark:text-slate-400">{seg.original}</p>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{seg.translated}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
