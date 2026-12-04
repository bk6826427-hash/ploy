import type { TranslationRecord, UILanguage } from '../shared/types';
import { getLanguageLabel } from '../constants/languages';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportRecordsAsTxt(records: TranslationRecord[], uiLang: UILanguage, filenameBase = 'lumina-translations') {
  const lines: string[] = [
    'Lumina Translate — Export',
    `Generated: ${new Date().toLocaleString()}`,
    `Items: ${records.length}`,
    '='.repeat(60),
    '',
  ];

  records.forEach((rec, idx) => {
    const srcLabel = getLanguageLabel(rec.detectedSourceLang || rec.sourceLang, uiLang, false);
    const tgtLabel = getLanguageLabel(rec.targetLang, uiLang, false);
    lines.push(`[${idx + 1}] ${srcLabel} -> ${tgtLabel} (${rec.style.toUpperCase()})`);
    lines.push(`Date: ${new Date(rec.timestamp).toLocaleString()}`);
    lines.push(`Source:\n${rec.sourceText}`);
    lines.push(`Translation:\n${rec.translatedText}`);
    if (rec.romanization) {
      lines.push(`Reading: ${rec.romanization}`);
    }
    if (rec.nuanceExplanation) {
      lines.push(`Nuance: ${rec.nuanceExplanation}`);
    }
    lines.push('-'.repeat(60));
    lines.push('');
  });

  const content = '\uFEFF' + lines.join('\n');
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `${filenameBase}.txt`);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const result: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      result.push('');
      continue;
    }
    const hasSpaces = /\s/.test(para);
    const tokens = hasSpaces ? para.split(/(\s+)/) : Array.from(para);
    let currentLine = '';

    for (const token of tokens) {
      const candidate = currentLine + token;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
      } else {
        if (currentLine.trim()) {
          result.push(currentLine.trimEnd());
          currentLine = token.trimStart();
        } else {
          // Single long word or token: split character-by-character
          let chunk = '';
          for (const ch of Array.from(token)) {
            if (ctx.measureText(chunk + ch).width <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) result.push(chunk);
              chunk = ch;
            }
          }
          currentLine = chunk;
        }
      }
    }
    if (currentLine.trim()) {
      result.push(currentLine.trimEnd());
    }
  }
  return result;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function buildPdfFromJpegPages(pages: { jpegBytes: Uint8Array; width: number; height: number }[]): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let currentOffset = 0;

  const pushStr = (str: string) => {
    const bytes = encoder.encode(str);
    chunks.push(bytes);
    currentOffset += bytes.length;
  };
  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    currentOffset += bytes.length;
  };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  // Object numbering:
  // 1: Catalog
  // 2: Pages
  // For each page i (0..n-1):
  //   pageObj = 3 + i*3
  //   contentObj = 4 + i*3
  //   imgObj = 5 + i*3
  const pageCount = pages.length;
  const pageObjIds: number[] = [];
  for (let i = 0; i < pageCount; i++) {
    pageObjIds.push(3 + i * 3);
  }

  // 1: Catalog
  offsets[1] = currentOffset;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages
  offsets[2] = currentOffset;
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>\nendobj\n`);

  const pdfW = 595.28; // A4 width in pt
  const pdfH = 841.89; // A4 height in pt

  pages.forEach((page, i) => {
    const pageObjId = 3 + i * 3;
    const contentObjId = 4 + i * 3;
    const imgObjId = 5 + i * 3;

    offsets[pageObjId] = currentOffset;
    pushStr(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pdfW} ${pdfH}] /Resources << /XObject << /Im${i} ${imgObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`,
    );

    const streamStr = `q\n${pdfW} 0 0 ${pdfH} 0 0 cm\n/Im${i} Do\nQ\n`;
    offsets[contentObjId] = currentOffset;
    pushStr(
      `${contentObjId} 0 obj\n<< /Length ${streamStr.length} >>\nstream\n${streamStr}endstream\nendobj\n`,
    );

    offsets[imgObjId] = currentOffset;
    pushStr(
      `${imgObjId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.length} >>\nstream\n`,
    );
    pushBytes(page.jpegBytes);
    pushStr('\nendstream\nendobj\n');
  });

  const totalObjs = 2 + pageCount * 3;
  const xrefOffset = currentOffset;
  pushStr(`xref\n0 ${totalObjs + 1}\n0000000000 65535 f \n`);
  for (let id = 1; id <= totalObjs; id++) {
    const off = String(offsets[id] ?? 0).padStart(10, '0');
    pushStr(`${off} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  const blobParts: BlobPart[] = chunks.map((chunk) => {
    const copy = new Uint8Array(chunk.byteLength);
    copy.set(chunk);
    return copy.buffer;
  });
  return new Blob(blobParts, { type: 'application/pdf' });
}

export async function exportRecordsAsPdf(
  records: TranslationRecord[],
  uiLang: UILanguage,
  filenameBase = 'lumina-translations',
) {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const W = 1240;
  const H = 1754;
  const marginX = 88;
  const maxContentW = W - marginX * 2;
  const fontStack = '"Plus Jakarta Sans", "Noto Sans Thai", "Noto Sans SC", "Noto Sans JP", "Noto Sans KR", sans-serif';

  const pages: { jpegBytes: Uint8Array; width: number; height: number }[] = [];

  const createPageCanvas = (pageNum: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    // Header bar
    ctx.fillStyle = '#2563EB';
    ctx.fillRect(marginX, 64, 48, 6);

    ctx.fillStyle = '#0F172A';
    ctx.font = `700 32px ${fontStack}`;
    ctx.fillText('Lumina Translate', marginX, 114);

    ctx.fillStyle = '#64748B';
    ctx.font = `400 20px ${fontStack}`;
    const dateStr = new Date().toLocaleDateString(uiLang === 'th' ? 'th-TH' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
    ctx.fillText(`${dateStr}  ·  Page ${pageNum}`, W - marginX - ctx.measureText(`${dateStr}  ·  Page ${pageNum}`).width, 114);

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(marginX, 144);
    ctx.lineTo(W - marginX, 144);
    ctx.stroke();

    return { canvas, ctx, y: 190 };
  };

  let pageNum = 1;
  let current = createPageCanvas(pageNum);

  const commitPage = () => {
    const dataUrl = current.canvas.toDataURL('image/jpeg', 0.92);
    const base64 = dataUrl.split(',')[1];
    pages.push({ jpegBytes: base64ToUint8Array(base64), width: W, height: H });
  };

  const ensureSpace = (neededHeight: number) => {
    if (current.y + neededHeight > H - 96) {
      commitPage();
      pageNum += 1;
      current = createPageCanvas(pageNum);
    }
  };

  records.forEach((rec, index) => {
    const ctx = current.ctx;
    const srcName = getLanguageLabel(rec.detectedSourceLang || rec.sourceLang, uiLang, false);
    const tgtName = getLanguageLabel(rec.targetLang, uiLang, false);

    ctx.font = `400 26px ${fontStack}`;
    const sourceLines = wrapTextLines(ctx, rec.sourceText, maxContentW - 36);
    ctx.font = `600 28px ${fontStack}`;
    const targetLines = wrapTextLines(ctx, rec.translatedText, maxContentW - 36);
    ctx.font = `400 21px ${fontStack}`;
    const readingLines = rec.romanization ? wrapTextLines(ctx, rec.romanization, maxContentW - 36) : [];
    const nuanceLines = rec.nuanceExplanation ? wrapTextLines(ctx, rec.nuanceExplanation, maxContentW - 36) : [];

    const estimatedH =
      52 +
      sourceLines.length * 36 +
      24 +
      targetLines.length * 40 +
      (readingLines.length ? readingLines.length * 30 + 12 : 0) +
      (nuanceLines.length ? nuanceLines.length * 30 + 16 : 0) +
      56;

    ensureSpace(Math.min(estimatedH, 500));

    // Meta line
    current.ctx.fillStyle = '#2563EB';
    current.ctx.font = `600 20px ${fontStack}`;
    current.ctx.fillText(
      `#${index + 1}  ${srcName} -> ${tgtName}  ·  ${rec.style.toUpperCase()}`,
      marginX,
      current.y,
    );
    current.y += 38;

    // Source text
    current.ctx.fillStyle = '#475569';
    current.ctx.font = `400 26px ${fontStack}`;
    for (const line of sourceLines) {
      ensureSpace(40);
      current.ctx.fillText(line, marginX + 16, current.y);
      current.y += 36;
    }
    current.y += 14;

    // Target text
    current.ctx.fillStyle = '#0F172A';
    current.ctx.font = `600 28px ${fontStack}`;
    for (const line of targetLines) {
      ensureSpace(44);
      current.ctx.fillText(line, marginX + 16, current.y);
      current.y += 40;
    }

    if (readingLines.length > 0) {
      current.y += 6;
      current.ctx.fillStyle = '#7C3AED';
      current.ctx.font = `400 21px ${fontStack}`;
      for (const line of readingLines) {
        ensureSpace(32);
        current.ctx.fillText(line, marginX + 16, current.y);
        current.y += 30;
      }
    }

    if (nuanceLines.length > 0) {
      current.y += 10;
      current.ctx.fillStyle = '#64748B';
      current.ctx.font = `400 21px ${fontStack}`;
      for (const line of nuanceLines) {
        ensureSpace(32);
        current.ctx.fillText(line, marginX + 16, current.y);
        current.y += 30;
      }
    }

    current.y += 24;
    ensureSpace(28);
    current.ctx.strokeStyle = '#E2E8F0';
    current.ctx.lineWidth = 1.5;
    current.ctx.beginPath();
    current.ctx.moveTo(marginX, current.y);
    current.ctx.lineTo(W - marginX, current.y);
    current.ctx.stroke();
    current.y += 42;
  });

  commitPage();
  const pdfBlob = buildPdfFromJpegPages(pages);
  triggerDownload(pdfBlob, `${filenameBase}.pdf`);
}
