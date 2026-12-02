import { NextResponse } from 'next/server';
import { parseReferences, verifyReferenceAllEditions, searchByKeywords } from '../../../lib/hadith-engine';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const query = String(body?.query || '').trim();
    if (!query) {
      return NextResponse.json({ mode: 'references', results: [] });
    }

    const refs = parseReferences(query);
    if (refs.length > 0) {
      const results = refs.flatMap((r) => verifyReferenceAllEditions(r.bookKey, r.number, r.raw));
      return NextResponse.json({ mode: 'references', results });
    }

    const results = searchByKeywords(query, 15);
    return NextResponse.json({ mode: 'keywords', results });
  } catch (err) {
    return NextResponse.json({ error: String(err), results: [] }, { status: 500 });
  }
}
