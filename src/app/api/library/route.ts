import { NextResponse } from 'next/server';
import { getLibraryOverview, getChapterHadiths } from '../../../lib/hadith-engine';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const book = searchParams.get('book');
  const chapter = searchParams.get('chapter');

  if (book && chapter !== null) {
    const hadiths = getChapterHadiths(book, Number(chapter));
    return NextResponse.json({ hadiths });
  }

  const books = getLibraryOverview();
  return NextResponse.json({ books });
}
