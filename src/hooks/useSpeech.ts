import { useCallback, useEffect, useRef, useState } from 'react';
import type { LanguageCode, SourceLanguageCode, TranslationStyle } from '../shared/types';
import { LANGUAGE_MAP } from '../constants/languages';
import { generateSpeech, transcribeAudio } from '../utils/api';

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export function useTextToSpeech(options: { useAiVoice: boolean; speechRate: number }) {
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingKey(null);
    setLoadingKey(null);
  }, []);

  useEffect(() => stop, [stop]);

  const speakWithBrowser = useCallback(
    (text: string, lang: LanguageCode, key: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setSpeakingKey(null);
        return false;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = LANGUAGE_MAP[lang]?.speechCode || 'en-US';
      utterance.rate = options.speechRate;
      const voices = window.speechSynthesis.getVoices();
      const targetPrefix = lang.split('-')[0].toLowerCase();
      const matchingVoice = voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix));
      if (matchingVoice) {
        utterance.voice = matchingVoice;
      }
      utterance.onstart = () => setSpeakingKey(key);
      utterance.onend = () => setSpeakingKey((curr) => (curr === key ? null : curr));
      utterance.onerror = () => setSpeakingKey((curr) => (curr === key ? null : curr));
      setSpeakingKey(key);
      window.speechSynthesis.speak(utterance);
      return true;
    },
    [options.speechRate],
  );

  const speak = useCallback(
    async (text: string, lang: LanguageCode, key: string, style: TranslationStyle = 'general') => {
      if (!text.trim()) return;
      if (speakingKey === key || loadingKey === key) {
        stop();
        return;
      }
      stop();

      if (options.useAiVoice) {
        try {
          setLoadingKey(key);
          const { audioBase64, mimeType } = await generateSpeech({
            text: text.slice(0, 1500),
            language: lang,
            style,
          });
          const audio = new Audio(`data:${mimeType};base64,${audioBase64}`);
          audio.playbackRate = options.speechRate;
          audioRef.current = audio;
          setLoadingKey(null);
          setSpeakingKey(key);
          audio.onended = () => {
            setSpeakingKey((curr) => (curr === key ? null : curr));
            audioRef.current = null;
          };
          audio.onerror = () => {
            setSpeakingKey(null);
            audioRef.current = null;
          };
          await audio.play();
          return;
        } catch {
          setLoadingKey(null);
          speakWithBrowser(text, lang, key);
          return;
        }
      }

      speakWithBrowser(text, lang, key);
    },
    [loadingKey, options.speechRate, options.useAiVoice, speakWithBrowser, speakingKey, stop],
  );

  return { speak, stop, speakingKey, loadingKey };
}

export function useVoiceInput() {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const speechRecRef = useRef<SpeechRecognitionInstance | null>(null);

  const cleanupStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => cleanupStream, [cleanupStream]);

  const stopRecording = useCallback(() => {
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  }, []);

  const startRecording = useCallback(
    async (
      language: SourceLanguageCode,
      onTranscript: (text: string) => void,
      onError: (msg: string) => void,
    ) => {
      if (isRecording) {
        stopRecording();
        return;
      }

      // Prefer MediaRecorder + Gemini transcription for reliable 5-language support across all browsers & iframes
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          streamRef.current = stream;
          const preferredMimes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
          const supportedMime = preferredMimes.find((m) => MediaRecorder.isTypeSupported(m)) || '';
          const recorder = supportedMime
            ? new MediaRecorder(stream, { mimeType: supportedMime })
            : new MediaRecorder(stream);

          chunksRef.current = [];
          recorder.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) {
              chunksRef.current.push(e.data);
            }
          };

          recorder.onstop = async () => {
            cleanupStream();
            const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
            chunksRef.current = [];
            if (blob.size < 400) {
              return;
            }
            setIsTranscribing(true);
            try {
              const reader = new FileReader();
              const base64 = await new Promise<string>((resolve, reject) => {
                reader.onloadend = () => {
                  const res = String(reader.result || '');
                  const idx = res.indexOf(',');
                  resolve(idx >= 0 ? res.slice(idx + 1) : res);
                };
                reader.onerror = () => reject(new Error('Failed to read audio'));
                reader.readAsDataURL(blob);
              });
              const { text } = await transcribeAudio({
                audioBase64: base64,
                mimeType: blob.type || 'audio/webm',
                language,
              });
              if (text.trim()) {
                onTranscript(text.trim());
              }
            } catch (err) {
              onError(err instanceof Error ? err.message : 'Transcription failed');
            } finally {
              setIsTranscribing(false);
            }
          };

          mediaRecorderRef.current = recorder;
          recorder.start();
          setIsRecording(true);
          return;
        } catch {
          cleanupStream();
          // Fallback to browser SpeechRecognition if MediaRecorder fails
        }
      }

      const SpeechRecCtor =
        (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance; webkitSpeechRecognition?: new () => SpeechRecognitionInstance })
          .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).webkitSpeechRecognition;

      if (!SpeechRecCtor) {
        onError('Microphone capture is not supported or permission was denied.');
        return;
      }

      const recognition = new SpeechRecCtor();
      recognition.lang = language === 'auto' ? 'en-US' : LANGUAGE_MAP[language].speechCode;
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map((r) => r[0]?.transcript || '')
          .join(' ')
          .trim();
        if (transcript) {
          onTranscript(transcript);
        }
      };
      recognition.onerror = (event) => {
        setIsRecording(false);
        onError(`Voice recognition error: ${event.error}`);
      };
      recognition.onend = () => {
        setIsRecording(false);
        speechRecRef.current = null;
      };
      speechRecRef.current = recognition;
      setIsRecording(true);
      recognition.start();
    },
    [cleanupStream, isRecording, stopRecording],
  );

  return {
    isRecording,
    isTranscribing,
    startRecording,
    stopRecording,
  };
}
