import { NextResponse } from 'next/server';
import {
  parseReferences,
  verifyReferenceAllEditions,
  searchByKeywords,
  resultKey,
  type VerifiedResult,
} from '../../../lib/hadith-engine';

/** Supprime les doublons (même recueil + même hadith) en gardant la première occurrence. */
function dedupe(results: VerifiedResult[]): VerifiedResult[] {
  const seen = new Set<string>();
  return results.filter((r) => {
    const key = resultKey(r);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const query = String(body?.query || '').trim();
    if (!query) {
      return NextResponse.json({ mode: 'references', results: [], ambiguous: [] });
    }

    const refs = parseReferences(query);
    if (refs.length > 0) {
      const results = dedupe(refs.flatMap((r) => verifyReferenceAllEditions(r.bookKey, r.number, r.raw)));

      // Références dont le numéro renvoie plusieurs hadiths distincts selon l'édition.
      const ambiguous = refs
        .map((r) => {
          const hits = results.filter((x) => x.found && x.bookKey === r.bookKey && x.requestedNumber === r.number);
          return {
            bookKey: r.bookKey,
            bookShort: hits[0]?.bookShort ?? r.bookKey,
            requestedNumber: r.number,
            count: hits.length,
            hadithNumbers: hits.map((x) => x.hadithNumber),
          };
        })
        .filter((a) => a.count > 1);

      return NextResponse.json({ mode: 'references', results, ambiguous });
    }

    const results = dedupe(searchByKeywords(query, 15));
    return NextResponse.json({ mode: 'keywords', results, ambiguous: [] });
  } catch (err) {
    return NextResponse.json({ error: String(err), results: [], ambiguous: [] }, { status: 500 });
  }
}
