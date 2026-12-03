import { NextResponse } from 'next/server';
import {
  parseReferences,
  verifyReferenceAllEditions,
  searchByKeywords,
  resultKey,
  buildFabricatedResult,
  type VerifiedResult,
} from '../../../lib/hadith-engine';
import { detectFabricatedPhrases } from '../../../lib/fabricated';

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

    // Phrases connues comme inventées (liste curée, mots entiers) : affichées en tête, quel que soit le mode.
    const fabricated = detectFabricatedPhrases(query).map(buildFabricatedResult);

    const refs = parseReferences(query);
    if (refs.length > 0) {
      const results = [...fabricated, ...dedupe(refs.flatMap((r) => verifyReferenceAllEditions(r.bookKey, r.number, r.raw)))];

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

    const results = [...fabricated, ...dedupe(searchByKeywords(query, 15))];
    return NextResponse.json({ mode: 'keywords', results, ambiguous: [] });
  } catch (err) {
    return NextResponse.json({ error: String(err), results: [], ambiguous: [] }, { status: 500 });
  }
}
