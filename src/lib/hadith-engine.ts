import fs from 'node:fs';
import path from 'node:path';
import type { FabricatedJudge, FabricatedPhrase } from './fabricated';

export interface HadithGrade {
  name: string;
  grade: string;
}

export interface RawHadith {
  hadithnumber: number;
  /** Numérotation arabe (Fuad ‘Abd al-Baqi) — parfois une chaîne décimale, ex. "338.01". */
  arabicnumber?: number | string;
  text: string;
  grades?: HadithGrade[];
  reference?: {
    book: number;
    hadith: number;
  };
}

interface RawBookFile {
  metadata: {
    name: string;
    sections: Record<string, string>;
  };
  hadiths: RawHadith[];
}

export type GradeCategory = 'sahih' | 'hasan' | 'daif' | 'mawdu';

export interface VerifiedResult {
  queryRaw: string;
  bookKey: string;
  bookTitle: string;
  bookShort: string;
  bookArabic: string;
  requestedNumber: number | string;
  found: boolean;
  matchedBy?: 'hadithnumber' | 'arabicnumber';
  hadithNumber?: number;
  arabicNumber?: number | string;
  /** Nombre de hadiths distincts trouvés pour cette même référence (toutes numérotations confondues). */
  matchCount?: number;
  chapterNumber?: number;
  hadithInChapter?: number;
  chapterTitle?: string;
  arabicText?: string;
  frenchText?: string | null;
  englishText?: string | null;
  grades?: HadithGrade[];
  gradeCategory: GradeCategory;
  judgeName: string;
  nearbyNumbers?: number[];
  isFabricatedPhrase?: boolean;
  /** Savants et ouvrages qui jugent la phrase inventée (phrases hors recueils uniquement). */
  fabricatedJudges?: FabricatedJudge[];
}

const BOOK_ALIASES: Record<string, string[]> = {
  bukhari: ['sahih al-bukhari', 'sahih bukhari', 'al-bukhari', 'bukhari', 'boukhari', 'sahih boukhari'],
  muslim: ['sahih muslim', 'muslim', 'mouslim', 'sahih mouslim'],
  abudawud: ['sunan abi dawud', 'sunan abu dawud', 'abi dawud', 'abu dawud', 'abu dawood', 'abou daoud'],
  tirmidhi: ["jami' at-tirmidhi", 'jami‘ at-tirmidhi', 'sunan at-tirmidhi', 'sunan tirmidhi', 'at-tirmidhi', 'tirmidhi', 'tirmizi'],
  nasai: ["sunan an-nasa'i", 'sunan an-nasa’i', 'sunan nasai', "an-nasa'i", 'an-nasa’i', 'nasai'],
  ibnmajah: ['sunan ibn majah', 'ibn majah', 'ibn maja'],
  nawawi: ['40 hadiths nawawi', '40 hadiths an-nawawi', '40 nawawi', 'arbaoun nawawi', 'nawawi'],
};

export const BOOKS_META: Record<
  string,
  { name: string; short: string; ar: string; author: string; tag: string; editions: string[] }
> = {
  bukhari: {
    name: 'Sahih al-Bukhari',
    short: 'Bukhari',
    ar: 'صحيح البخاري',
    author: 'Imam al-Bukhari (m. 256 H)',
    tag: 'Kutub as-Sitta',
    editions: ['Fuad ‘Abd al-Baqi', 'Darussalam'],
  },
  muslim: {
    name: 'Sahih Muslim',
    short: 'Muslim',
    ar: 'صحيح مسلم',
    author: 'Imam Muslim (m. 261 H)',
    tag: 'Kutub as-Sitta',
    editions: ['Fuad ‘Abd al-Baqi', 'Darussalam'],
  },
  abudawud: {
    name: 'Sunan Abi Dawud',
    short: 'Abi Dawud',
    ar: 'سنن أبي داود',
    author: 'Abu Dawud as-Sijistani (m. 275 H)',
    tag: 'Kutub as-Sitta',
    editions: ['Darussalam', 'Al-Albani'],
  },
  tirmidhi: {
    name: 'Jami‘ at-Tirmidhi',
    short: 'Tirmidhi',
    ar: 'جامع الترمذي',
    author: 'Imam at-Tirmidhi (m. 279 H)',
    tag: 'Kutub as-Sitta',
    editions: ['Darussalam', 'Al-Albani'],
  },
  nasai: {
    name: 'Sunan an-Nasa’i',
    short: 'Nasa’i',
    ar: 'سنن النسائي',
    author: 'Imam an-Nasa’i (m. 303 H)',
    tag: 'Kutub as-Sitta',
    editions: ['Darussalam', 'Al-Albani'],
  },
  ibnmajah: {
    name: 'Sunan Ibn Majah',
    short: 'Ibn Majah',
    ar: 'سنن ابن ماجه',
    author: 'Ibn Majah al-Qazwini (m. 273 H)',
    tag: 'Kutub as-Sitta',
    editions: ['Darussalam', 'Al-Albani'],
  },
  nawawi: {
    name: '40 Hadiths an-Nawawi',
    short: 'Nawawi',
    ar: 'الأربعون النووية',
    author: 'Imam an-Nawawi (m. 676 H)',
    tag: 'Classique',
    editions: ['Texte de l’auteur'],
  },
};

interface LoadedBook {
  ara?: RawBookFile;
  fra?: RawBookFile;
  eng?: RawBookFile;
}

const booksCache: Record<string, LoadedBook> = {};

export function loadBook(bookKey: string): LoadedBook {
  if (booksCache[bookKey]) return booksCache[bookKey];

  const dataDir = path.join(process.cwd(), 'data', 'hadiths');
  const manifestPath = path.join(dataDir, 'manifest.json');
  let manifest: Record<string, any> = {};

  if (fs.existsSync(manifestPath)) {
    try {
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
    } catch {
      manifest = {};
    }
  }

  const bookInfo = manifest[bookKey] || {};
  const loaded: LoadedBook = {};

  for (const lang of ['ara', 'fra', 'eng'] as const) {
    const fileName = bookInfo.files?.[lang] || bookInfo[lang] || `${lang}-${bookKey}.json`;
    const fullPath = path.join(dataDir, fileName);
    if (fs.existsSync(fullPath)) {
      loaded[lang] = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
    }
  }

  booksCache[bookKey] = loaded;
  return loaded;
}

function toNumber(value: number | string | undefined): number | null {
  if (value === undefined || value === null || value === '') return null;
  const n = typeof value === 'number' ? value : parseFloat(value);
  return Number.isFinite(n) ? n : null;
}

/** Clé de dédoublonnage d'un résultat trouvé (même recueil + même hadith). */
export function resultKey(r: VerifiedResult): string {
  return r.found && r.hadithNumber !== undefined
    ? `${r.bookKey}#${r.hadithNumber}`
    : `${r.bookKey}?${r.requestedNumber}`;
}

function classifyGrade(grades: HadithGrade[], bookKey: string): { category: GradeCategory; judge: string } {
  if (bookKey === 'bukhari' || bookKey === 'muslim') {
    return { category: 'sahih', judge: 'Recueil Sahih (consensus)' };
  }
  const preferred = grades.find((g) => g.name.toLowerCase().includes('albani')) || grades[0];
  if (!preferred) {
    return { category: 'sahih', judge: 'Index officiel' };
  }
  const gLower = preferred.grade.toLowerCase();
  let category: GradeCategory = 'sahih';
  if (gLower.includes('mawdu') || gLower.includes('fabricated') || gLower.includes('batil')) {
    category = 'mawdu';
  } else if (gLower.includes('daif') || gLower.includes('weak') || gLower.includes('munkar')) {
    category = 'daif';
  } else if (gLower.includes('hasan')) {
    category = 'hasan';
  }
  return { category, judge: preferred.name };
}

export function parseReferences(inputText: string): Array<{ raw: string; bookKey: string; number: number }> {
  const aliasPairs: Array<{ alias: string; bookKey: string }> = [];
  for (const [bookKey, aliases] of Object.entries(BOOK_ALIASES)) {
    for (const alias of aliases) {
      aliasPairs.push({ alias, bookKey });
    }
  }
  aliasPairs.sort((a, b) => b.alias.length - a.alias.length);

  const escapedAliases = aliasPairs.map((p) => p.alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escapedAliases.join('|')})[^\\d\\n]{0,30}?(\\d+)`, 'gi');

  const results: Array<{ raw: string; bookKey: string; number: number }> = [];
  const seen = new Set<string>();
  let match: RegExpExecArray | null;

  while ((match = regex.exec(inputText)) !== null) {
    const matchedAlias = match[1].toLowerCase();
    const hadithNum = parseInt(match[2], 10);
    const foundPair = aliasPairs.find((p) => p.alias.toLowerCase() === matchedAlias);

    if (foundPair && !isNaN(hadithNum)) {
      const uniqueKey = `${foundPair.bookKey}-${hadithNum}`;
      if (!seen.has(uniqueKey)) {
        seen.add(uniqueKey);
        results.push({
          raw: match[0].trim(),
          bookKey: foundPair.bookKey,
          number: hadithNum,
        });
      }
    }
  }

  return results;
}

function buildVerifiedResult(
  bookKey: string,
  targetNumber: number,
  foundEntry: RawHadith,
  matchedBy: 'hadithnumber' | 'arabicnumber',
  rawQuery = ''
): VerifiedResult {
  const meta = BOOKS_META[bookKey];
  const book = loadBook(bookKey);
  const exactNum = foundEntry.hadithnumber;
  const araItem = book.ara?.hadiths.find((h) => h.hadithnumber === exactNum);
  const fraItem = book.fra?.hadiths.find((h) => h.hadithnumber === exactNum);
  const engItem = book.eng?.hadiths.find((h) => h.hadithnumber === exactNum);

  const chapterNum = foundEntry.reference?.book;
  const bookSectionKey = String(chapterNum ?? '');
  const chapterTitle =
    book.fra?.metadata?.sections?.[bookSectionKey] ||
    book.eng?.metadata?.sections?.[bookSectionKey] ||
    '';

  let grades = engItem?.grades || araItem?.grades || [];
  if (grades.length === 0 && (bookKey === 'bukhari' || bookKey === 'muslim')) {
    grades = [{ name: 'Recueil Sahih (consensus)', grade: 'Sahih' }];
  }

  const { category, judge } = classifyGrade(grades, bookKey);

  return {
    queryRaw: rawQuery || `${meta.name} #${targetNumber}`,
    bookKey,
    bookTitle: meta.name,
    bookShort: meta.short,
    bookArabic: meta.ar,
    requestedNumber: targetNumber,
    found: true,
    matchedBy,
    hadithNumber: foundEntry.hadithnumber,
    arabicNumber: foundEntry.arabicnumber,
    chapterNumber: chapterNum,
    hadithInChapter: foundEntry.reference?.hadith,
    chapterTitle,
    arabicText: araItem?.text || '',
    frenchText: fraItem?.text || null,
    englishText: engItem?.text || null,
    grades,
    gradeCategory: category,
    judgeName: judge,
  };
}

export function verifySingleReference(
  bookKey: string,
  targetNumber: number,
  rawQuery = ''
): VerifiedResult {
  return verifyReferenceAllEditions(bookKey, targetNumber, rawQuery)[0];
}

export function verifyReferenceAllEditions(
  bookKey: string,
  targetNumber: number,
  rawQuery = ''
): VerifiedResult[] {
  const meta = BOOKS_META[bookKey];
  const book = loadBook(bookKey);
  const baseCollection = book.eng || book.ara || book.fra;

  if (!baseCollection || !meta) {
    return [{
      queryRaw: rawQuery,
      bookKey,
      bookTitle: meta?.name || bookKey,
      bookShort: meta?.short || bookKey,
      bookArabic: meta?.ar || '',
      requestedNumber: targetNumber,
      found: false,
      gradeCategory: 'daif',
      judgeName: '',
    }];
  }

  const byIntl = baseCollection.hadiths.find((h) => h.hadithnumber === targetNumber)
    || baseCollection.hadiths.find((h) => Math.floor(h.hadithnumber) === targetNumber);

  // Une même référence peut viser plusieurs hadiths : l'index international (hadithnumber)
  // et la numérotation arabe (arabicnumber, ex. 338.01, 338.02…). On garde toutes les
  // correspondances distinctes, sans doublon (clé : hadithnumber).
  const seen = new Set<number>();
  const matches: Array<{ entry: RawHadith; by: 'hadithnumber' | 'arabicnumber' }> = [];
  if (byIntl) {
    seen.add(byIntl.hadithnumber);
    matches.push({ entry: byIntl, by: 'hadithnumber' });
  }
  for (const h of baseCollection.hadiths) {
    if (seen.has(h.hadithnumber)) continue;
    const arabic = toNumber(h.arabicnumber);
    if (arabic !== null && Math.floor(arabic) === targetNumber) {
      seen.add(h.hadithnumber);
      matches.push({ entry: h, by: 'arabicnumber' });
    }
  }

  if (matches.length > 0) {
    return matches.map(({ entry, by }) => ({
      ...buildVerifiedResult(bookKey, targetNumber, entry, by, rawQuery),
      matchCount: matches.length,
    }));
  }

  const nearby = baseCollection.hadiths
    .map((h) => h.hadithnumber)
    .filter((n) => Math.abs(n - targetNumber) <= 3)
    .slice(0, 5);

  return [{
    queryRaw: rawQuery,
    bookKey,
    bookTitle: meta.name,
    bookShort: meta.short,
    bookArabic: meta.ar,
    requestedNumber: targetNumber,
    found: false,
    nearbyNumbers: nearby,
    gradeCategory: 'daif',
    judgeName: '',
  }];
}

export function searchByKeywords(keywordQuery: string, limit = 15): VerifiedResult[] {
  const cleanQuery = keywordQuery.trim().toLowerCase();
  if (cleanQuery.length < 3) return [];

  const results: VerifiedResult[] = [];

  for (const bookKey of Object.keys(BOOKS_META)) {
    const book = loadBook(bookKey);
    const searchPool = book.fra?.hadiths || book.eng?.hadiths || [];

    for (const item of searchPool) {
      if (item.text && item.text.toLowerCase().includes(cleanQuery)) {
        results.push(verifySingleReference(bookKey, item.hadithnumber));
        if (results.length >= limit) return results;
      }
    }
  }

  return results;
}

/** Résultat « hadith non attesté » pour une phrase reconnue dans la liste curée (lib/fabricated.ts). */
export function buildFabricatedResult(p: FabricatedPhrase): VerifiedResult {
  return {
    queryRaw: p.french,
    bookKey: 'hors',
    bookTitle: 'Hadith non attesté',
    bookShort: 'Non attesté',
    bookArabic: '',
    requestedNumber: '—',
    found: true,
    arabicText: p.arabic,
    frenchText: p.french,
    gradeCategory: 'mawdu',
    judgeName: p.judges.map((j) => j.name).join(' · '),
    isFabricatedPhrase: true,
    fabricatedJudges: p.judges,
  };
}

export function getLibraryOverview() {
  return Object.entries(BOOKS_META).map(([key, meta]) => {
    const book = loadBook(key);
    const base = book.eng || book.ara || book.fra;
    const sections = book.fra?.metadata?.sections || book.eng?.metadata?.sections || {};
    let chapters = Object.entries(sections)
      .filter(([secId, title]) => secId !== '0' && title.trim() !== '')
      .map(([secId, title]) => ({
        id: Number(secId),
        name: title,
        ar: book.ara?.metadata?.sections?.[secId] || '',
      }));

    if (chapters.length === 0) {
      chapters = [{ id: 0, name: 'Tous les hadiths du recueil', ar: 'جميع الأحاديث' }];
    }

    return {
      key,
      name: meta.name,
      short: meta.short,
      ar: meta.ar,
      author: meta.author,
      tag: meta.tag,
      editions: meta.editions,
      count: base?.hadiths?.length || 0,
      chapters,
    };
  });
}

/** Taille d'une page de la Bibliothèque. */
export const LIBRARY_PAGE = 60;

/**
 * Hadiths d'un chapitre, par page. Avec `around`, la page commence quelques hadiths avant
 * le hadith visé pour qu'il soit toujours chargé (plus de plafond silencieux à 60).
 */
export function getChapterHadiths(
  bookKey: string,
  chapterId: number,
  opts: { offset?: number; limit?: number; around?: number } = {}
): { hadiths: VerifiedResult[]; total: number; offset: number } {
  const book = loadBook(bookKey);
  const base = book.eng || book.ara || book.fra;
  if (!base) return { hadiths: [], total: 0, offset: 0 };

  const all = chapterId === 0 ? base.hadiths : base.hadiths.filter((h) => h.reference?.book === chapterId);
  const limit = Math.min(Math.max(opts.limit ?? LIBRARY_PAGE, 1), 200);
  let offset = Math.min(Math.max(opts.offset ?? 0, 0), Math.max(all.length - 1, 0));
  if (opts.around !== undefined) {
    const idx = all.findIndex((h) => h.hadithnumber === opts.around);
    if (idx >= 0) offset = Math.max(0, idx - 5);
  }

  return {
    hadiths: all.slice(offset, offset + limit).map((h) => verifySingleReference(bookKey, h.hadithnumber)),
    total: all.length,
    offset,
  };
}