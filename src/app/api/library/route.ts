import { NextResponse } from 'next/server';
import { getLibraryOverview, getChapterHadiths } from '../../../lib/hadith-engine';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const book = searchParams.get('book');
  const chapter = searchParams.get('chapter');

  if (book && chapter !== null) {
    const num = (name: string) => {
      const v = searchParams.get(name);
      const n = v === null || v === '' ? NaN : Number(v);
      return Number.isFinite(n) ? n : undefined;
    };
    const page = getChapterHadiths(book, Number(chapter), {
      offset: num('offset'),
      limit: num('limit'),
      around: num('around'),
    });
    return NextResponse.json(page);
  }

  const books = getLibraryOverview();
  return NextResponse.json({ books });
}
