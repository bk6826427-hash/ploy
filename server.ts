import express, { Request, Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  LanguageCode,
  SourceLanguageCode,
  TranslationStyle,
} from './src/shared/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const SUPPORTED_TARGET_LANGS: readonly LanguageCode[] = ['th', 'en', 'zh-CN', 'ja', 'ko'];
const SUPPORTED_SOURCE_LANGS: readonly SourceLanguageCode[] = ['auto', ...SUPPORTED_TARGET_LANGS];
const SUPPORTED_STYLES: readonly TranslationStyle[] = ['general', 'formal', 'casual', 'business'];
const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
]);

const LANG_NAME_MAP: Record<LanguageCode, string> = {
  th: 'Thai (ภาษาไทย)',
  en: 'English',
  'zh-CN': 'Chinese Simplified (简体中文)',
  ja: 'Japanese (日本語)',
  ko: 'Korean (한국어)',
};

const STYLE_INSTRUCTIONS: Record<TranslationStyle, string> = {
  general:
    'General & Natural: Translate fluidly and naturally as a native speaker would say it in everyday standard communication while preserving exact meaning.',
  formal:
    'Formal & Polite: Use respectful, polished, official register (e.g., Thai สุภาพ/ราชการหรือกึ่งทางการ, Japanese Keigo 敬語/丁寧語, Korean 존댓말/하십시오체, Chinese 书面语/敬语, English formal tone).',
  casual:
    'Casual & Conversational: Use warm, relaxed, idiomatic everyday speech (e.g., friendly conversational phrasing, Korean 반말/해요체 as appropriate, Japanese casual/plain or friendly tone, Thai กันเอง).',
  business:
    'Business & Executive: Use crisp, professional corporate terminology suitable for emails, presentations, contracts, and workplace communication.',
};

function getAiClients() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  const ttsAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return { ai, ttsAi };
}

const clients = getAiClients();

function isTargetLang(val: unknown): val is LanguageCode {
  return typeof val === 'string' && (SUPPORTED_TARGET_LANGS as readonly string[]).includes(val);
}

function isSourceLang(val: unknown): val is SourceLanguageCode {
  return typeof val === 'string' && (SUPPORTED_SOURCE_LANGS as readonly string[]).includes(val);
}

function isStyle(val: unknown): val is TranslationStyle {
  return typeof val === 'string' && (SUPPORTED_STYLES as readonly string[]).includes(val);
}

function normalizeLangCode(val: string | undefined, fallback: LanguageCode): LanguageCode {
  if (val && isTargetLang(val)) return val;
  const lower = (val ?? '').toLowerCase();
  if (lower.startsWith('th')) return 'th';
  if (lower.startsWith('en')) return 'en';
  if (lower.startsWith('zh')) return 'zh-CN';
  if (lower.startsWith('ja')) return 'ja';
  if (lower.startsWith('ko')) return 'ko';
  return fallback;
}

function extractErrorMessage(err: unknown): { status: number; message: string } {
  if (err && typeof err === 'object') {
    const anyErr = err as { status?: number; message?: string };
    const msg = typeof anyErr.message === 'string' ? anyErr.message : 'Translation service error.';
    const status = typeof anyErr.status === 'number' && anyErr.status >= 400 && anyErr.status < 600
      ? anyErr.status
      : 500;
    if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
      return {
        status: 403,
        message: 'Invalid or unauthorized Gemini API key. Please check Settings > Secrets.',
      };
    }
    if (msg.includes('RESOURCE_EXHAUSTED') || status === 429) {
      return {
        status: 429,
        message: 'Rate limit reached. Please wait a moment and try again.',
      };
    }
    return { status, message: msg };
  }
  return { status: 500, message: 'Unexpected server error.' };
}

const app = express();
app.use(express.json({ limit: '12mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, configured: Boolean(process.env.GEMINI_API_KEY?.trim()) });
});

app.post('/api/translate', async (req: Request, res: Response) => {
  const activeClients = clients ?? getAiClients();
  if (!activeClients) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets.',
    });
    return;
  }

  const { text, sourceLang, targetLang, style, explanationLang } = req.body ?? {};
  if (typeof text !== 'string' || !text.trim()) {
    res.status(400).json({ error: 'Please provide non-empty text to translate.' });
    return;
  }
  if (text.length > 5000) {
    res.status(400).json({ error: 'Text exceeds maximum length of 5,000 characters.' });
    return;
  }
  if (!isSourceLang(sourceLang) || !isTargetLang(targetLang)) {
    res.status(400).json({ error: 'Unsupported source or target language.' });
    return;
  }
  const activeStyle: TranslationStyle = isStyle(style) ? style : 'general';
  const noteLang = explanationLang === 'th' ? 'Thai' : 'English';

  const sourceDesc =
    sourceLang === 'auto'
      ? 'Automatically detect the source language (prioritize Thai, English, Chinese Simplified, Japanese, or Korean).'
      : `Source language is ${LANG_NAME_MAP[sourceLang]}.`;

  const prompt = [
    `Translate the following input into ${LANG_NAME_MAP[targetLang]}.`,
    sourceDesc,
    `Style requirement: ${STYLE_INSTRUCTIONS[activeStyle]}`,
    `Provide accurate romanization/reading aid where helpful (Pinyin for Chinese, Romaji/Hiragana for Japanese, Revised Romanization for Korean, RTGS phonetic reading for Thai; empty string if English).`,
    `Write "nuanceExplanation" and alternative "note" values concisely in ${noteLang}.`,
    `Include 2-3 helpful alternative phrasings if appropriate, 2-3 natural contextual example sentences using the translated expression or key vocabulary, and up to 4 key vocabulary/idiom items if the input contains notable words or phrases.`,
    `Input text:\n"""\n${text.trim()}\n"""`,
  ].join('\n\n');

  try {
    const response = await activeClients.ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are an expert multilingual linguist specializing in Thai, English, Simplified Chinese, Japanese, and Korean. Preserve original intent, idioms, and cultural nuance accurately. Output strictly valid JSON matching the requested schema.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            translatedText: {
              type: Type.STRING,
              description: 'The primary natural translation in the target language.',
            },
            detectedSourceLang: {
              type: Type.STRING,
              description: 'Detected source language code: one of th, en, zh-CN, ja, ko.',
            },
            romanization: {
              type: Type.STRING,
              description: 'Pronunciation/romanization of the translated text (or empty string if English).',
            },
            sourceRomanization: {
              type: Type.STRING,
              description: 'Pronunciation/romanization of the source text (or empty string if English).',
            },
            nuanceExplanation: {
              type: Type.STRING,
              description: 'Concise explanation of tone, register, grammar, or idiomatic context.',
            },
            alternatives: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  text: { type: Type.STRING },
                  note: { type: Type.STRING },
                },
                required: ['text', 'note'],
              },
            },
            examples: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  source: { type: Type.STRING },
                  target: { type: Type.STRING },
                  romanization: { type: Type.STRING },
                },
                required: ['source', 'target', 'romanization'],
              },
            },
            vocabulary: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  word: { type: Type.STRING },
                  reading: { type: Type.STRING },
                  meaning: { type: Type.STRING },
                  partOfSpeech: { type: Type.STRING },
                },
                required: ['word', 'reading', 'meaning', 'partOfSpeech'],
              },
            },
          },
          required: [
            'translatedText',
            'detectedSourceLang',
            'romanization',
            'sourceRomanization',
            'nuanceExplanation',
            'alternatives',
            'examples',
            'vocabulary',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    const detected = sourceLang === 'auto'
      ? normalizeLangCode(parsed.detectedSourceLang, 'en')
      : sourceLang;

    res.json({
      translatedText: String(parsed.translatedText ?? ''),
      detectedSourceLang: detected,
      romanization: String(parsed.romanization ?? ''),
      sourceRomanization: String(parsed.sourceRomanization ?? ''),
      nuanceExplanation: String(parsed.nuanceExplanation ?? ''),
      alternatives: Array.isArray(parsed.alternatives) ? parsed.alternatives.slice(0, 4) : [],
      examples: Array.isArray(parsed.examples) ? parsed.examples.slice(0, 3) : [],
      vocabulary: Array.isArray(parsed.vocabulary) ? parsed.vocabulary.slice(0, 5) : [],
    });
  } catch (err) {
    const { status, message } = extractErrorMessage(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/translate-image', async (req: Request, res: Response) => {
  const activeClients = clients ?? getAiClients();
  if (!activeClients) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets.',
    });
    return;
  }

  const { imageBase64, mimeType, sourceLang, targetLang, style, explanationLang } = req.body ?? {};
  if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
    res.status(400).json({ error: 'Please upload a valid image.' });
    return;
  }
  const cleanMime = typeof mimeType === 'string' ? mimeType.split(';')[0].trim().toLowerCase() : '';
  if (!ALLOWED_IMAGE_MIMES.has(cleanMime)) {
    res.status(400).json({ error: 'Unsupported image format. Please use PNG, JPEG, WEBP, or GIF.' });
    return;
  }
  if (!isSourceLang(sourceLang) || !isTargetLang(targetLang)) {
    res.status(400).json({ error: 'Unsupported source or target language.' });
    return;
  }

  const activeStyle: TranslationStyle = isStyle(style) ? style : 'general';
  const noteLang = explanationLang === 'th' ? 'Thai' : 'English';
  const sourceHint =
    sourceLang === 'auto'
      ? 'Detect the source language automatically.'
      : `Prioritize reading text in ${LANG_NAME_MAP[sourceLang]}.`;

  try {
    const response = await activeClients.ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: cleanMime,
              data: imageBase64,
            },
          },
          {
            text: [
              `Read all visible text from this image accurately (OCR) and translate it into ${LANG_NAME_MAP[targetLang]}.`,
              sourceHint,
              `Style: ${STYLE_INSTRUCTIONS[activeStyle]}`,
              `Write "nuanceExplanation" concisely in ${noteLang}.`,
              `Also provide line-by-line or block-by-block pairs in "segments". If no text is visible in the image, set extractedText and translatedText to empty strings and explain politely in nuanceExplanation.`,
            ].join('\n'),
          },
        ],
      },
      config: {
        systemInstruction:
          'You are an accurate multilingual OCR and translation assistant supporting Thai, English, Simplified Chinese, Japanese, and Korean. Return valid JSON matching the schema.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            extractedText: { type: Type.STRING },
            translatedText: { type: Type.STRING },
            detectedSourceLang: { type: Type.STRING },
            romanization: { type: Type.STRING },
            nuanceExplanation: { type: Type.STRING },
            segments: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  original: { type: Type.STRING },
                  translated: { type: Type.STRING },
                },
                required: ['original', 'translated'],
              },
            },
          },
          required: [
            'extractedText',
            'translatedText',
            'detectedSourceLang',
            'romanization',
            'nuanceExplanation',
            'segments',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    const detected = sourceLang === 'auto'
      ? normalizeLangCode(parsed.detectedSourceLang, 'en')
      : sourceLang;

    res.json({
      extractedText: String(parsed.extractedText ?? ''),
      translatedText: String(parsed.translatedText ?? ''),
      detectedSourceLang: detected,
      romanization: String(parsed.romanization ?? ''),
      nuanceExplanation: String(parsed.nuanceExplanation ?? ''),
      segments: Array.isArray(parsed.segments) ? parsed.segments : [],
    });
  } catch (err) {
    const { status, message } = extractErrorMessage(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/dictionary', async (req: Request, res: Response) => {
  const activeClients = clients ?? getAiClients();
  if (!activeClients) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets.',
    });
    return;
  }

  const { word, sourceLang, targetLang, explanationLang } = req.body ?? {};
  if (typeof word !== 'string' || !word.trim()) {
    res.status(400).json({ error: 'Please enter a word or phrase to look up.' });
    return;
  }
  if (word.length > 200) {
    res.status(400).json({ error: 'Dictionary query must be 200 characters or fewer.' });
    return;
  }
  if (!isSourceLang(sourceLang) || !isTargetLang(targetLang)) {
    res.status(400).json({ error: 'Unsupported language selection.' });
    return;
  }

  const noteLang = explanationLang === 'th' ? 'Thai' : 'English';
  const sourceNote =
    sourceLang === 'auto'
      ? 'Detect the source language among Thai, English, Simplified Chinese, Japanese, or Korean.'
      : `The input word/phrase is in ${LANG_NAME_MAP[sourceLang]}.`;

  try {
    const response = await activeClients.ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [
        `Provide a comprehensive dictionary entry for "${word.trim()}".`,
        sourceNote,
        `Translate and define it in ${LANG_NAME_MAP[targetLang]}.`,
        `Write definitions' "explanation" and "culturalNote" clearly in ${noteLang}.`,
        `Include accurate phonetics/readings, part of speech, up to 4 nuanced definitions, up to 4 synonyms in the target or source language with nuances, up to 3 antonyms, and 3 natural example sentences with translations and readings.`,
      ].join('\n'),
      config: {
        systemInstruction:
          'You are a scholarly yet approachable bilingual lexicographer for Thai, English, Simplified Chinese, Japanese, and Korean. Output strictly valid JSON.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            word: { type: Type.STRING },
            detectedLang: { type: Type.STRING },
            phonetic: { type: Type.STRING },
            partOfSpeech: { type: Type.STRING },
            primaryTranslation: { type: Type.STRING },
            targetPhonetic: { type: Type.STRING },
            definitions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  meaning: { type: Type.STRING },
                  register: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                },
                required: ['meaning', 'register', 'explanation'],
              },
            },
            synonyms: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  term: { type: Type.STRING },
                  reading: { type: Type.STRING },
                  nuance: { type: Type.STRING },
                },
                required: ['term', 'reading', 'nuance'],
              },
            },
            antonyms: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  term: { type: Type.STRING },
                  reading: { type: Type.STRING },
                },
                required: ['term', 'reading'],
              },
            },
            examples: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  sentence: { type: Type.STRING },
                  translation: { type: Type.STRING },
                  reading: { type: Type.STRING },
                },
                required: ['sentence', 'translation', 'reading'],
              },
            },
            culturalNote: { type: Type.STRING },
          },
          required: [
            'word',
            'detectedLang',
            'phonetic',
            'partOfSpeech',
            'primaryTranslation',
            'targetPhonetic',
            'definitions',
            'synonyms',
            'antonyms',
            'examples',
            'culturalNote',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json({
      word: String(parsed.word ?? word.trim()),
      detectedLang: normalizeLangCode(parsed.detectedLang, sourceLang === 'auto' ? 'en' : sourceLang),
      phonetic: String(parsed.phonetic ?? ''),
      partOfSpeech: String(parsed.partOfSpeech ?? ''),
      primaryTranslation: String(parsed.primaryTranslation ?? ''),
      targetPhonetic: String(parsed.targetPhonetic ?? ''),
      definitions: Array.isArray(parsed.definitions) ? parsed.definitions.slice(0, 4) : [],
      synonyms: Array.isArray(parsed.synonyms) ? parsed.synonyms.slice(0, 4) : [],
      antonyms: Array.isArray(parsed.antonyms) ? parsed.antonyms.slice(0, 3) : [],
      examples: Array.isArray(parsed.examples) ? parsed.examples.slice(0, 3) : [],
      culturalNote: String(parsed.culturalNote ?? ''),
    });
  } catch (err) {
    const { status, message } = extractErrorMessage(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/transcribe', async (req: Request, res: Response) => {
  const activeClients = clients ?? getAiClients();
  if (!activeClients) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets.',
    });
    return;
  }

  const { audioBase64, mimeType, language } = req.body ?? {};
  if (typeof audioBase64 !== 'string' || !audioBase64.trim()) {
    res.status(400).json({ error: 'No audio data received.' });
    return;
  }
  const cleanMime = typeof mimeType === 'string' ? mimeType.split(';')[0].trim().toLowerCase() : 'audio/webm';
  if (!ALLOWED_AUDIO_MIMES.has(cleanMime)) {
    res.status(400).json({ error: 'Unsupported audio format.' });
    return;
  }

  const langHint =
    isSourceLang(language) && language !== 'auto'
      ? `The speaker is speaking ${LANG_NAME_MAP[language]}. Transcribe accurately in its native script.`
      : 'Detect whether the speaker is speaking Thai, English, Chinese, Japanese, or Korean and transcribe accurately in the native script.';

  try {
    const response = await activeClients.ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: cleanMime,
              data: audioBase64,
            },
          },
          {
            text: `${langHint} Return only the transcribed spoken text without commentary or quotes. If silence or unintelligible, return an empty string.`,
          },
        ],
      },
    });

    res.json({ text: (response.text ?? '').trim() });
  } catch (err) {
    const { status, message } = extractErrorMessage(err);
    res.status(status).json({ error: message });
  }
});

app.post('/api/tts', async (req: Request, res: Response) => {
  const activeClients = clients ?? getAiClients();
  if (!activeClients) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets.',
    });
    return;
  }

  const { text, language, style } = req.body ?? {};
  if (typeof text !== 'string' || !text.trim()) {
    res.status(400).json({ error: 'Please provide text to speak.' });
    return;
  }
  if (text.length > 1500) {
    res.status(400).json({ error: 'Speech text exceeds 1,500 characters.' });
    return;
  }

  const langLabel = isTargetLang(language) ? LANG_NAME_MAP[language] : 'the text language';
  const toneStyle = isStyle(style) ? style : 'general';

  try {
    const response = await activeClients.ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: text.trim(),
              speechMetadata: {
                style: `Native ${langLabel} speaker, clear natural pronunciation, ${toneStyle} tone`,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      res.status(502).json({ error: 'Speech audio could not be generated.' });
      return;
    }

    res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
  } catch (err) {
    const { status, message } = extractErrorMessage(err);
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lumina Translate server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
