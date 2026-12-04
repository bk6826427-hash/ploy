import type { LanguageCode, SourceLanguageCode, TranslationStyle } from '../shared/types';

export interface LanguageMeta {
  code: LanguageCode;
  flag: string;
  englishName: string;
  nativeName: string;
  thaiName: string;
  speechCode: string;
  samplePhrase: string;
}

export const LANGUAGES: LanguageMeta[] = [
  {
    code: 'th',
    flag: '🇹🇭',
    englishName: 'Thai',
    nativeName: 'ภาษาไทย',
    thaiName: 'ภาษาไทย',
    speechCode: 'th-TH',
    samplePhrase: 'สวัสดีครับ วันนี้อากาศดีมากเลยนะครับ',
  },
  {
    code: 'en',
    flag: '🇬🇧',
    englishName: 'English',
    nativeName: 'English',
    thaiName: 'ภาษาอังกฤษ',
    speechCode: 'en-US',
    samplePhrase: 'Could we reschedule our project review to tomorrow afternoon?',
  },
  {
    code: 'zh-CN',
    flag: '🇨🇳',
    englishName: 'Chinese (Simplified)',
    nativeName: '简体中文',
    thaiName: 'ภาษาจีน (ตัวย่อ)',
    speechCode: 'zh-CN',
    samplePhrase: '很高兴认识你，请问附近有推荐的餐厅吗？',
  },
  {
    code: 'ja',
    flag: '🇯🇵',
    englishName: 'Japanese',
    nativeName: '日本語',
    thaiName: 'ภาษาญี่ปุ่น',
    speechCode: 'ja-JP',
    samplePhrase: 'お忙しいところ恐れ入りますが、ご確認をお願いいたします。',
  },
  {
    code: 'ko',
    flag: '🇰🇷',
    englishName: 'Korean',
    nativeName: '한국어',
    thaiName: 'ภาษาเกาหลี',
    speechCode: 'ko-KR',
    samplePhrase: '이번 주말에 서울에서 만나서 같이 식사할까요?',
  },
];

export const LANGUAGE_MAP: Record<LanguageCode, LanguageMeta> = LANGUAGES.reduce(
  (acc, item) => {
    acc[item.code] = item;
    return acc;
  },
  {} as Record<LanguageCode, LanguageMeta>,
);

export function getLanguageLabel(
  code: SourceLanguageCode,
  uiLang: 'en' | 'th',
  includeFlag = true,
): string {
  if (code === 'auto') {
    return uiLang === 'th' ? 'ตรวจจับอัตโนมัติ' : 'Auto Detect';
  }
  const meta = LANGUAGE_MAP[code];
  if (!meta) return code;
  const name = uiLang === 'th' ? meta.thaiName : meta.englishName;
  return includeFlag ? `${meta.flag} ${name}` : name;
}

export const TRANSLATION_STYLES: {
  id: TranslationStyle;
  labelEn: string;
  labelTh: string;
  descEn: string;
  descTh: string;
}[] = [
  {
    id: 'general',
    labelEn: 'General',
    labelTh: 'ทั่วไป',
    descEn: 'Balanced & natural everyday tone',
    descTh: 'เป็นธรรมชาติ เหมาะกับชีวิตประจำวัน',
  },
  {
    id: 'formal',
    labelEn: 'Formal',
    labelTh: 'ทางการ',
    descEn: 'Polite, respectful & official register',
    descTh: 'สุภาพ นอบน้อม และเป็นทางการ',
  },
  {
    id: 'casual',
    labelEn: 'Casual',
    labelTh: 'ไม่เป็นทางการ',
    descEn: 'Friendly, relaxed conversational tone',
    descTh: 'เป็นกันเอง เหมือนคุยกับเพื่อน',
  },
  {
    id: 'business',
    labelEn: 'Business',
    labelTh: 'ธุรกิจ',
    descEn: 'Executive & workplace precision',
    descTh: 'มืออาชีพ เหมาะกับงานและเอกสาร',
  },
];
