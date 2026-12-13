export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

export function countWords(text: string): number {
  const cleaned = (text || '').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

// Pembersih mode raw: hapus blok think/reasoning dan tag tool call saja
export function cleanRawOutput(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/<(?:think|thought|reasoning)>[\s\S]*?<\/(?:think|thought|reasoning)>/gi, '')
    .replace(/<(?:think|thought|reasoning)>[\s\S]*$/i, '')
    .replace(/<\/(?:think|thought|reasoning)>/gi, '')
    .replace(/<tool_call>[\s\S]*?<\/tool_call>/gi, '')
    .replace(/<tool_call>|<\/tool_call>/gi, '')
    .replace(/<function_call>[\s\S]*?<\/function_call>/gi, '')
    .replace(/<function_call>|<\/function_call>/gi, '')
    .replace(/<call:[\s\S]*?>[\s\S]*?<\/call:[\s\S]*?>/gi, '')
    .trim();
}

const DIALOGUE_OPEN_RE = /^["“'‘«]/;

function stripMarkdownWrappers(text: string): string {
  return text
    .trim()
    .replace(/^[*_~`]+/, '')
    .replace(/[*_~`]+$/, '')
    .trim();
}

const LEADING_HEADING_PATTERNS: RegExp[] = [
  /^#{1,6}\s+(?:bab|chapter|bagian|adegan|scene|prolog|epilog|kelanjutan|lanjutan|hasil\s+revisi|versi\s+(?:lain|revisi|baru)|revisi)\b[^\n]*$/i,
  /^(?:bab|chapter)\s+\d+(?:\s*[:\-–—.]\s*[^\n]{0,90})?$/i,
  /^(?:adegan|scene)\s+\d+(?:\s*[:\-–—.]\s*[^\n]{0,60})?$/i,
  /^(?:kelanjutan\s+cerita|lanjutan\s+cerita|hasil\s+revisi|versi\s+(?:lain|revisi|baru)|hasil\s+penyuntingan|prosa\s+revisi)\s*:?$/i,
];

const LEADING_PREAMBLE_PATTERNS: RegExp[] = [
  /^(?:tentu(?:\s+saja)?|baik(?:lah)?|siap|oke|ok|dengan\s+senang\s+hati|berikut(?:\s+ini)?|ini(?:\s+adalah)?|inilah|sesuai\s+(?:arahan|instruksi|permintaan)(?:mu|nya|\s+penulis)?|mari\s+kita|saya\s+(?:akan|telah|sudah))\b[^"\n]{0,180}\b(?:kelanjutan|lanjutan|cerita|prosa|paragraf|adegan|bab|naskah|versi|revisi|suntingan|tulisan|perubahan|dialog|arahan|instruksi|blok)\b[^"\n]{0,120}(?:[:.!…]\s*$|$)/i,
  /^(?:sure|certainly|of\s+course|alright|okay|here(?:'s|\s+is|\s+are)|as\s+requested|i(?:'ve|\s+have|\s+will))\b[^"\n]{0,160}\b(?:continuation|story|prose|chapter|scene|revision|rewrite|version|draft|excerpt|passage)\b[^"\n]{0,100}(?:[:.!…]\s*$|$)/i,
  /^(?:tentu(?:\s+saja)?|baik(?:lah)?|siap|oke|dengan\s+senang\s+hati)[!.,:]*$/i,
  /^(?:catatan(?:\s+(?:penulis|editor|revisi|perubahan|ai|asisten))?|ooc|author'?s?\s+note|editor'?s?\s+note|note)\s*:/i,
];

const STANDALONE_META_MARKER_RE =
  /^[[(—–\-\s]*(?:bersambung|akhir\s+(?:bab|bagian|adegan)(?:\s+\d+)?|selesai|to\s+be\s+continued|end\s+of\s+(?:chapter|scene)(?:\s+\d+)?|jumlah\s+kata\s*:\s*\d+|word\s+count\s*:\s*\d+|(?:ooc|catatan(?:\s+(?:ai|asisten|penulis|editor|revisi))?)\s*:[^\n]{0,240})[\]).!…—–\-\s]*$/i;

const TRAILING_NOTE_HEADING_RE =
  /^(?:catatan(?:\s+(?:penulis|editor|revisi|perubahan|ai|asisten|tambahan))?|perubahan\s+yang\s+(?:dilakukan|dibuat)|ringkasan\s+(?:perubahan|revisi)|penyesuaian\s+yang\s+(?:dilakukan|dibuat)|ooc|author'?s?\s+note|editor'?s?\s+note|key\s+changes|changes\s+made|notes?)\s*:/i;

const TRAILING_REVISION_SUMMARY_RE =
  /^(?:saya\s+(?:telah|sudah)\s+(?:merevisi|mengubah|menyesuaikan|memperbaiki|menambahkan|menulis\s+ulang)|(?:pada|di)\s+versi\s+(?:ini|revisi|baru)\s*,?\s*(?:saya|bagian|adegan|dialog|ritme|suasana))/i;

const TRAILING_ASSISTANT_OFFER_START_RE =
  /^(?:apakah|bagaimana|gimana|mau|ingin|perlu|ada\s+yang\s+ingin|jika\s+(?:kamu|anda|penulis)?\s*(?:ingin|mau|ada)|kalau\s+(?:kamu|mau|ada)|bila\s+(?:ingin|ada)|silakan\s+(?:beri\s+tahu|sampaikan|tulis|arahkan)|beri\s+tahu\s+(?:saya|aku)|semoga\s+(?:sesuai|cocok|suka|membantu|berkenan)|saya\s+(?:bisa|dapat|siap)\s+(?:melanjutkan|merevisi|mengubah|menyesuaikan))\b/i;

const TRAILING_ASSISTANT_META_CUE_RE =
  /\b(?:melanjutkan|lanjutkan|dilanjutkan|adegan\s+(?:berikutnya|selanjutnya|ini)|bagian\s+(?:berikutnya|selanjutnya)|bab\s+(?:berikutnya|selanjutnya|ini)|arahan|instruksi|revisi|direvisi|versi\s+(?:ini|lain)|cerita\s+ini|naskah\s+ini|gaya\s+(?:penulisan|bahasa)|sudah\s+(?:sesuai|pas|cocok)|diubah|disesuaikan|diperbaiki|beri\s+tahu\s+saya|sampaikan\s+arahan|menurutmu|pendapatmu)\b/i;

const TRAILING_ENGLISH_OFFER_RE =
  /^(?:would\s+you\s+like|do\s+you\s+want|let\s+me\s+know|feel\s+free|hope\s+(?:this|you)|if\s+you(?:'d|\s+would|\s+want))\b[\s\S]{0,260}\b(?:continue|next\s+scene|chapter|revise|adjust|change|story|tone|pacing|feedback)\b/i;

const HORIZONTAL_RULE_RE = /^(?:-{3,}|\*{3,}|_{3,})$/;

export function isStoryLeadingMetaLine(line: string): boolean {
  const plain = stripMarkdownWrappers(line);
  if (!plain || DIALOGUE_OPEN_RE.test(plain) || plain.length > 340) return false;
  if (STANDALONE_META_MARKER_RE.test(plain)) return true;
  if (LEADING_HEADING_PATTERNS.some((rx) => rx.test(plain))) return true;
  if (LEADING_PREAMBLE_PATTERNS.some((rx) => rx.test(plain))) return true;
  return false;
}

function isStoryTrailingMetaBlock(block: string): boolean {
  const plain = stripMarkdownWrappers(block);
  if (!plain || DIALOGUE_OPEN_RE.test(plain)) return false;
  if (STANDALONE_META_MARKER_RE.test(plain)) return true;
  if (plain.length <= 1200 && TRAILING_NOTE_HEADING_RE.test(plain)) return true;
  if (plain.length <= 480 && TRAILING_REVISION_SUMMARY_RE.test(plain)) return true;
  if (
    plain.length <= 420 &&
    TRAILING_ASSISTANT_OFFER_START_RE.test(plain) &&
    TRAILING_ASSISTANT_META_CUE_RE.test(plain)
  ) {
    return true;
  }
  if (plain.length <= 420 && TRAILING_ENGLISH_OFFER_RE.test(plain)) return true;
  return false;
}

// Bersihkan prosa novel dari tag think, basa-basi meta, dan catatan asisten
export function cleanStoryOutput(raw: string): string {
  if (!raw) return '';
  let text = cleanRawOutput(raw).replace(/\r\n/g, '\n');

  // Lepas pagar markdown code block bila ada
  const fenced = text.match(/^```(?:markdown|md|text|txt)?\s*\n([\s\S]*?)\n```$/i);
  if (fenced) {
    text = fenced[1].trim();
  }

    text = text
    .split('\n')
    .filter((line) => {
      const plain = stripMarkdownWrappers(line);
      if (!plain || DIALOGUE_OPEN_RE.test(plain)) return true;
      return !/^(?:\[(?:ooc|catatan\s+(?:ai|asisten|penulis|editor|revisi)|akhir\s+(?:bab|bagian|adegan)(?:\s+\d+)?|bersambung(?:\.\.\.|…)?|word\s*count\s*:\s*\d+|jumlah\s*kata\s*:\s*\d+)[^\]]*\]|\((?:ooc|catatan\s+(?:ai|asisten|penulis|editor|revisi)|akhir\s+(?:bab|bagian|adegan)(?:\s+\d+)?|bersambung(?:\.\.\.|…)?|jumlah\s*kata\s*:\s*\d+)\))$/i.test(
        plain
      );
    })
    .join('\n')
    .trim();

  // Buang pembuka meta & judul bab ganda di awal (maks. 4 lapis)
  let strippedLeading = false;
  for (let pass = 0; pass < 4; pass++) {
    const blocks = text.split(/\n{2,}/);
    if (blocks.length > 1 && isStoryLeadingMetaLine(blocks[0])) {
      blocks.shift();
      text = blocks.join('\n\n').trim();
      strippedLeading = true;
      continue;
    }

    const lines = text.split('\n');
    if (lines.length > 1 && isStoryLeadingMetaLine(lines[0])) {
      lines.shift();
      text = lines.join('\n').trim();
      strippedLeading = true;
      continue;
    }

    if (strippedLeading && blocks.length > 1 && HORIZONTAL_RULE_RE.test(blocks[0].trim())) {
      blocks.shift();
      text = blocks.join('\n\n').trim();
      continue;
    }
    break;
  }

  // Buang penutup meta & catatan revisi di akhir (maks. 5 lapis)
  let strippedTrailing = false;
  for (let pass = 0; pass < 5; pass++) {
    const blocks = text.split(/\n{2,}/);
    if (blocks.length > 1) {
      const lastBlock = blocks[blocks.length - 1];
      if (isStoryTrailingMetaBlock(lastBlock)) {
        blocks.pop();
        text = blocks.join('\n\n').trim();
        strippedTrailing = true;
        continue;
      }
            if (strippedTrailing && HORIZONTAL_RULE_RE.test(lastBlock.trim())) {
        blocks.pop();
        text = blocks.join('\n\n').trim();
        continue;
      }
            if (
        blocks.length > 2 &&
        HORIZONTAL_RULE_RE.test(blocks[blocks.length - 2].trim()) &&
        /^(?:[-*•]\s+)/.test(lastBlock.trim()) &&
        TRAILING_ASSISTANT_META_CUE_RE.test(lastBlock)
      ) {
        blocks.pop();
        blocks.pop();
        text = blocks.join('\n\n').trim();
        strippedTrailing = true;
        continue;
      }
    }

        const lines = text.split('\n');
    if (lines.length > 1 && isStoryTrailingMetaBlock(lines[lines.length - 1])) {
      lines.pop();
      text = lines.join('\n').trim();
      strippedTrailing = true;
      continue;
    }
    break;
  }

    text = text.replace(/\n{3,}/g, '\n\n');

  return text.trim();
}

const STREAM_THINK_OPEN_TAGS = ['<think>', '<thought>', '<reasoning>'];
const STREAM_THINK_CLOSE_TAGS = ['</think>', '</thought>', '</reasoning>'];
const POTENTIAL_LEADING_META_PREFIX_RE =
  /^(?:```|#{1,6}\s|\*{1,2}(?:bab|chapter|adegan|scene|kelanjutan|lanjutan|hasil|versi|catatan)|(?:tentu|baik|siap|oke|ok|dengan\s+senang|berikut|ini\b|inilah|sesuai|mari\s+kita|saya\s+(?:akan|telah|sudah)|bab\s+\d|chapter\s+\d|adegan\s+\d|scene\s+\d|kelanjutan\s+cerita|lanjutan\s+cerita|hasil\s+revisi|catatan|ooc|sure|certainly|of\s+course|alright|okay|here(?:'s|\s+is|\s+are)|as\s+requested|i(?:'ve|\s+have|\s+will)|\[(?:ooc|catatan|akhir|bersambung)|\((?:ooc|catatan|akhir|bersambung)))/i;

function longestTagPrefixOverlap(text: string, tags: string[]): number {
  const lower = text.toLowerCase();
  let maxLen = 0;
  for (const tag of tags) {
    const limit = Math.min(lower.length, tag.length - 1);
    for (let len = limit; len >= 1; len--) {
      if (lower.endsWith(tag.slice(0, len)) && len > maxLen) {
        maxLen = len;
        break;
      }
    }
  }
  return maxLen;
}

// Filter streaming: sembunyikan blok think & tahan pembuka meta real-time
export function createStoryStreamFilter(): {
  push: (chunk: string) => string;
  flush: () => string;
} {
  let rawPending = '';
  let insideThinkTag: string | null = null;
  let leadingResolved = false;
  let leadingBuffer = '';
  let droppedLeadingMeta = false;

  const stripThinkRealtime = (incoming: string, isFlush: boolean): string => {
    rawPending += incoming;
    let out = '';

    while (rawPending.length > 0) {
      if (insideThinkTag) {
        const closeTag = `</${insideThinkTag}>`;
        const closeIdx = rawPending.toLowerCase().indexOf(closeTag);
        if (closeIdx >= 0) {
          rawPending = rawPending.slice(closeIdx + closeTag.length);
          insideThinkTag = null;
          continue;
        }
        // Simpan tail seukuran closeTag untuk menangani tag terpotong antar chunk
        if (!isFlush && rawPending.length > closeTag.length) {
          rawPending = rawPending.slice(-closeTag.length);
        } else if (isFlush) {
          rawPending = '';
        }
        break;
      }

      const lower = rawPending.toLowerCase();
      let earliestIdx = -1;
      let matchedName = '';
      let matchedLen = 0;
      for (const openTag of STREAM_THINK_OPEN_TAGS) {
        const idx = lower.indexOf(openTag);
        if (idx >= 0 && (earliestIdx === -1 || idx < earliestIdx)) {
          earliestIdx = idx;
          matchedName = openTag.slice(1, -1);
          matchedLen = openTag.length;
        }
      }

      if (earliestIdx >= 0) {
        out += rawPending.slice(0, earliestIdx);
        rawPending = rawPending.slice(earliestIdx + matchedLen);
        insideThinkTag = matchedName;
        continue;
      }

            let strayIdx = -1;
      let strayLen = 0;
      for (const closeTag of STREAM_THINK_CLOSE_TAGS) {
        const idx = lower.indexOf(closeTag);
        if (idx >= 0 && (strayIdx === -1 || idx < strayIdx)) {
          strayIdx = idx;
          strayLen = closeTag.length;
        }
      }
      if (strayIdx >= 0) {
        out += rawPending.slice(0, strayIdx);
        rawPending = rawPending.slice(strayIdx + strayLen);
        continue;
      }

      if (!isFlush) {
        const keep = Math.max(
          longestTagPrefixOverlap(rawPending, STREAM_THINK_OPEN_TAGS),
          longestTagPrefixOverlap(rawPending, STREAM_THINK_CLOSE_TAGS)
        );
        if (keep > 0) {
          out += rawPending.slice(0, rawPending.length - keep);
          rawPending = rawPending.slice(rawPending.length - keep);
          break;
        }
      }

      out += rawPending;
      rawPending = '';
    }

    return out;
  };

  const processLeading = (piece: string, isFlush: boolean): string => {
    if (leadingResolved) return piece;
    leadingBuffer += piece;

    while (!leadingResolved) {
            const trimmedStart = leadingBuffer.replace(/^\s+/, '');
      if (!trimmedStart) {
        leadingBuffer = '';
        if (isFlush) leadingResolved = true;
        return '';
      }
      leadingBuffer = trimmedStart;

      const nlIdx = leadingBuffer.indexOf('\n');
      if (nlIdx >= 0) {
        const firstLine = leadingBuffer.slice(0, nlIdx).trim();
        if (
          isStoryLeadingMetaLine(firstLine) ||
          /^```(?:markdown|md|text|txt)?$/i.test(firstLine) ||
          (droppedLeadingMeta && HORIZONTAL_RULE_RE.test(firstLine))
        ) {
          leadingBuffer = leadingBuffer.slice(nlIdx + 1);
          droppedLeadingMeta = true;
          continue;
        }
        leadingResolved = true;
        const out = leadingBuffer;
        leadingBuffer = '';
        return out;
      }

      // Langsung alirkan bila jelas bukan pembuka meta
      if (!isFlush) {
        const startsLikeQuote = DIALOGUE_OPEN_RE.test(leadingBuffer);
        if (startsLikeQuote || (leadingBuffer.length >= 24 && !POTENTIAL_LEADING_META_PREFIX_RE.test(leadingBuffer))) {
          leadingResolved = true;
          const out = leadingBuffer;
          leadingBuffer = '';
          return out;
        }
        if (leadingBuffer.length > 260) {
          leadingResolved = true;
          const out = leadingBuffer;
          leadingBuffer = '';
          return out;
        }
        return '';
      }

            leadingResolved = true;
      const out = leadingBuffer;
      leadingBuffer = '';
      return out;
    }

    return '';
  };

  return {
    push(chunk: string): string {
      if (!chunk) return '';
      const noThink = stripThinkRealtime(chunk, false);
      if (!noThink) return '';
      return processLeading(noThink, false);
    },
    flush(): string {
      const tail = stripThinkRealtime('', true);
      return processLeading(tail, true);
    },
  };
}

export function cleanCharacterOutput(raw: string, characterName?: string): string {
  if (!raw) return '';
  let text = raw.trim();

    text = text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

    text = text.replace(/<tool_call>[\s\S]*?<\/tool_call>/gi, '').trim();
  text = text.replace(/<tool_call>|<\/tool_call>/gi, '').trim();
  text = text.replace(/<function_call>[\s\S]*?<\/function_call>/gi, '').trim();
  text = text.replace(/<function_call>|<\/function_call>/gi, '').trim();
  text = text.replace(/<call:[\s\S]*?>[\s\S]*?<\/call:[\s\S]*?>/gi, '').trim();

    text = text
    .replace(/^[ \t]*\*{0,2}(attachments?|lampiran)\*{0,2}[ \t]*:[ \t]*(none|null|nil|tidak ada|-)?[ \t]*$/gim, '')
    .trim();

  const labelPattern = /^[ \t]*\*{0,2}([\p{L}][\p{L}\p{M}\p{Zs}.'’-]{0,30}?)\*{0,2}[ \t]*:[ \t]+\S/u;
  const labelOf = (line: string): string | null => {
    const m = line.match(labelPattern);
    return m ? m[1].trim().toLowerCase() : null;
  };

  const lines = text.split('\n');
  const labeledIdx = lines.map((l, i) => (labelOf(l) ? i : -1)).filter((i) => i >= 0);
  const distinctLabels = new Set(labeledIdx.map((i) => labelOf(lines[i]) as string));

  // Dua label nama berbeda menandakan transkrip palsu, ambil giliran karakter
  if (labeledIdx.length >= 2 && distinctLabels.size >= 2) {
    const charLabel = (characterName || '').trim().toLowerCase();
    let start: number | undefined = labeledIdx.find((i) => labelOf(lines[i]) === charLabel);

    if (start === undefined) {
      const sebelum = lines.slice(0, labeledIdx[0]).join('\n').trim();
      if (sebelum.length > 20) {
        text = sebelum;
      } else {
        start = labeledIdx[0];
      }
    }

    if (start !== undefined) {
      const ownLabel = labelOf(lines[start]) as string;
      let end = lines.length;
      for (const i of labeledIdx) {
        if (i > start && labelOf(lines[i]) !== ownLabel) {
          end = i;
          break;
        }
      }
      text = lines
        .slice(start, end)
        .map((l) => (labelOf(l) === ownLabel ? l.replace(/^[ \t]*\*{0,2}[^:]{1,32}\*{0,2}[ \t]*:[ \t]+/, '') : l))
        .join('\n')
        .trim();
    }
  }

    if (characterName) {
    const escaped = characterName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const prefixRegex = new RegExp(`^\\*{0,2}${escaped}\\*{0,2}\\s*:\\s*`, 'i');
    text = text.replace(prefixRegex, '').trim();
  }

    text = text.replace(/\s*—\s*/g, ' - ').replace(/—/g, ' - ');
  text = text.replace(/\s*–\s*/g, ' - ');

  // Potong glitch token atau decoding breakdown aksara acak
  if (text.includes('====') || text.includes('----')) {
    const splitIndex = text.search(/={4,}|-{4,}/);
    if (splitIndex > 0) {
      const candidate = text.slice(0, splitIndex).trim();
      if (candidate.length > 20) {
        text = candidate;
      }
    }
  }

  const cyrillicMatch = (text.match(/[\u0400-\u04FF]/g) || []).length;
  const arabicMatch = (text.match(/[\u0600-\u06FF]/g) || []).length;
  const thaiMatch = (text.match(/[\u0E00-\u0E7F]/g) || []).length;
  const hangulMatch = (text.match(/[\uAC00-\uD7AF]/g) || []).length;
  const cjkMatch = (text.match(/[\u4E00-\u9FFF]/g) || []).length;

  const nonLatinScriptsPresent = [
    cyrillicMatch > 3,
    arabicMatch > 3,
    thaiMatch > 3,
    hangulMatch > 3,
    cjkMatch > 5,
  ].filter(Boolean).length;

  if (nonLatinScriptsPresent >= 2) {
    const paragraphs = text
      .split('\n')
      .map((p) => p.trim())
      .filter(Boolean);
    const validLatinParagraphs = paragraphs.filter((p) => {
      const latinCount = (p.match(/[a-zA-Z]/g) || []).length;
      const totalChars = p.length;
      return totalChars > 20 && latinCount / totalChars > 0.6;
    });

    if (validLatinParagraphs.length > 0) {
      text = validLatinParagraphs.join('\n\n');
    } else {
      text = '';
    }
  }

  return text.trim();
}
