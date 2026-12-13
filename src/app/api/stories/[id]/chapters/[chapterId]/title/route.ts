import { NextRequest, NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { StoryChapterRow, execute, query, queryOne } from '@/lib/db';
import { handleApiError, jsonError, readJson } from '@/lib/http';
import { enforceLlmRateLimit, enforceRateLimit } from '@/lib/rateLimit';
import { formatStoryChapter, generateChapterTitleForChapter } from '@/lib/storyHelpers';
import { isDefaultChapterTitle } from '@/lib/storyPrompt';
import { requireOwnedStory } from '@/lib/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string; chapterId: string }> }
) {
  try {
    const user = await requireUser(req);
    enforceLlmRateLimit(user.id);
    enforceRateLimit(`story-title:${user.id}`, 30, 60 * 60_000);

    const { id: storyId, chapterId } = await context.params;
    const story = await requireOwnedStory(user.id, storyId);
    const chapter = await queryOne<StoryChapterRow>(
      'SELECT * FROM story_chapters WHERE id = $1 AND story_id = $2',
      [chapterId, story.id]
    );
    if (!chapter) return jsonError('Bab tidak ditemukan.', 404);

    const body = await readJson(req).catch(() => ({}));
    const content = body.content !== undefined ? String(body.content) : chapter.content || '';
    const outlineNotes =
      body.outline_notes !== undefined ? String(body.outline_notes).trim().slice(0, 2000) : chapter.outline_notes || '';
    const currentTitle = body.title !== undefined ? String(body.title).trim().slice(0, 140) : chapter.title;

    if (content.trim().length < 30 && outlineNotes.trim().length < 10) {
      return jsonError(
        'Tulis sedikit isi atau kerangka bab terlebih dahulu agar AI dapat menentukan judul bab yang tepat.',
        400
      );
    }

    const siblingChapters = await query<Pick<StoryChapterRow, 'id' | 'title'>>(
      'SELECT id, title FROM story_chapters WHERE story_id = $1 AND id <> $2 ORDER BY chapter_number ASC',
      [story.id, chapter.id]
    );

    const title = await generateChapterTitleForChapter({
      userId: user.id,
      story,
      chapter: {
        chapter_number: chapter.chapter_number,
        title: currentTitle,
        outline_notes: outlineNotes,
        content,
      },
      existingTitles: siblingChapters.map((c) => c.title),
      avoidCurrentTitle: !isDefaultChapterTitle(currentTitle),
    });

    if (!title) {
      return jsonError('AI belum berhasil merumuskan judul bab yang sesuai. Coba klik lagi.', 422);
    }

    await execute('UPDATE story_chapters SET title = $1, updated_at = now() WHERE id = $2 AND story_id = $3', [
      title,
      chapter.id,
      story.id,
    ]);
    await execute('UPDATE stories SET updated_at = now() WHERE id = $1', [story.id]);

    const updated = await queryOne<StoryChapterRow>('SELECT * FROM story_chapters WHERE id = $1', [chapter.id]);
    return NextResponse.json({
      title,
      chapter: updated ? formatStoryChapter(updated, true) : null,
    });
  } catch (err) {
    return handleApiError(err, 'Gagal membuat judul bab otomatis.');
  }
}
