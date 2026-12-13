import { describe, expect, it } from 'vitest';
import { cleanRawOutput, cleanStoryOutput, countWords, createStoryStreamFilter } from '../llm/cleaner';

describe('Storytelling cleaner & word counter', () => {
  it('removes assistant preambles and think blocks while keeping story structure intact', () => {
    const raw = `<think>Merencanakan adegan hujan di stasiun...</think>
Tentu, berikut kelanjutan ceritanya:

Hujan mengguyur atap peron. Di atas meja kayu itu tergeletak secarik catatan:

Kepada: Elara
Dari: Penjaga Menara

---

Ia melipat kertas itu perlahan dan menatap lorong gelap.`;

    const cleaned = cleanStoryOutput(raw);
    expect(cleaned).not.toContain('<think>');
    expect(cleaned).not.toMatch(/Tentu, berikut/i);
    // Tidak boleh memotong teks bertitik dua maupun pemisah adegan ---
    expect(cleaned).toContain('Kepada: Elara');
    expect(cleaned).toContain('Dari: Penjaga Menara');
    expect(cleaned).toContain('---');
    expect(cleaned).toContain('Ia melipat kertas itu perlahan');
  });

  it('strips leading chapter headings, revision notes, closing offers, and end tags without harming dialogue', () => {
    const raw = `Baik, saya telah merevisi adegan ini agar lebih menegangkan!

## Bab 2: Gerbang Hujan

"Apakah kamu ingin melanjutkan perjalanan malam ini?" tanya Elara sambil mengeratkan mantelnya.

Apakah aku masih sanggup berdiri di bawah hujan ini? pikir Kiraya.

---

**Perubahan yang dilakukan:**
- Memperkuat ketegangan dialog di awal adegan.

*(Bersambung...)*

Apakah kamu ingin saya melanjutkan ke adegan berikutnya atau ada bagian yang ingin direvisi?`;

    const cleaned = cleanStoryOutput(raw);
    expect(cleaned).not.toMatch(/Baik, saya telah merevisi/i);
    expect(cleaned).not.toMatch(/## Bab 2/);
    expect(cleaned).not.toMatch(/Perubahan yang dilakukan/i);
    expect(cleaned).not.toMatch(/Bersambung/i);
    expect(cleaned).not.toMatch(/Apakah kamu ingin saya melanjutkan/i);
    expect(cleaned).not.toMatch(/---\s*$/);
    // Dialog dan monolog batin tokoh harus tetap utuh
    expect(cleaned).toContain('"Apakah kamu ingin melanjutkan perjalanan malam ini?" tanya Elara');
    expect(cleaned).toContain('Apakah aku masih sanggup berdiri di bawah hujan ini? pikir Kiraya.');
  });

  it('strips unclosed thinking blocks and standalone OOC lines', () => {
    const raw = `Hujan turun pelan di koridor.\n\n[OOC: Di sini atmosfer dibuat lebih sunyi]\n\nLampu neon berkedip.\n<reasoning>Tambahkan catatan penutup`;
    const cleaned = cleanStoryOutput(raw);
    expect(cleaned).toBe('Hujan turun pelan di koridor.\n\nLampu neon berkedip.');
  });

  it('filters think tags and leading meta lines during live streaming', () => {
    const filter = createStoryStreamFilter();
    const chunks = [
      '<thi',
      'nk>Menyusun alur dulu...',
      '</thi',
      'nk>\n\nTentu, berikut kelanjutan ceritanya:\n\n',
      '**Bab 3: Malam Panjang**\n\n',
      'Angin malam bertiup kencang ',
      'melewati celah jendela.',
    ];
    let streamed = '';
    for (const c of chunks) {
      streamed += filter.push(c);
    }
    streamed += filter.flush();

    expect(streamed).not.toContain('Menyusun alur');
    expect(streamed).not.toMatch(/Tentu, berikut/i);
    expect(streamed).not.toMatch(/Bab 3/i);
    expect(streamed.trim()).toBe('Angin malam bertiup kencang melewati celah jendela.');
  });

  it('preserves dialogue and normal prose immediately in live stream filter', () => {
    const filter = createStoryStreamFilter();
    const out =
      filter.push('"Ini bukan hujan biasa," ') +
      filter.push('gumam Kiraya.') +
      filter.flush();
    expect(out).toBe('"Ini bukan hujan biasa," gumam Kiraya.');
  });

  it('unwraps accidental markdown fences around prose', () => {
    const raw = '```markdown\nLangit senja memerah di atas pelabuhan.\n```';
    expect(cleanStoryOutput(raw)).toBe('Langit senja memerah di atas pelabuhan.');
  });

  it('cleanRawOutput keeps JSON intact while removing tool_call and think artifacts', () => {
    const raw = '<think>planning</think>{"title":"Menara Kaca","chapters":[{"title":"Bab 1"}]}';
    const cleaned = cleanRawOutput(raw);
    expect(JSON.parse(cleaned)).toEqual({ title: 'Menara Kaca', chapters: [{ title: 'Bab 1' }] });
  });

  it('countWords accurately counts multi-paragraph prose and handles empty strings', () => {
    expect(countWords('')).toBe(0);
    expect(countWords('   \n\n  ')).toBe(0);
    expect(countWords('Lampu peron berkedip.\n\nElara melangkah pelan.')).toBe(6);
  });
});
