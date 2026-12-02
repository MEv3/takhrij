import fs from 'node:fs';
import path from 'node:path';

export interface HadithGrade {
  name: string;
  grade: string;
}

export interface RawHadith {
  hadithnumber: number;
  arabicnumber?: number;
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
  arabicNumber?: number;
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
}

const BOOK_ALIASES: Record<string, string[]> = {
  bukhari: ['sahih al-bukhari', 'sahih bukhari', 'al-bukhari', 'bukhari', 'boukhari', 'sahih boukhari'],
  muslim: ['sahih muslim', 'muslim', 'mouslim', 'sahih mouslim'],
  abudawud: ['sunan abi dawud', 'sunan abu dawud', 'abi dawud', 'abu dawud', 'abu dawood', 'abou daoud'],
  tirmidhi: ["jami' at-tirmidhi", 'jamiâ€˜ at-tirmidhi', 'sunan at-tirmidhi', 'sunan tirmidhi', 'at-tirmidhi', 'tirmidhi', 'tirmizi'],
  nasai: ["sunan an-nasa'i", 'sunan an-nasaâ€™i', 'sunan nasai', "an-nasa'i", 'an-nasaâ€™i', 'nasai'],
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
    ar: 'ØµØ­ÙŠØ­ Ø§Ù„Ø¨Ø®Ø§Ø±ÙŠ',
    author: 'Imam al-Bukhari (m. 256 H)',
    tag: 'Kutub as-Sitta',
    editions: ['Fuad â€˜Abd al-Baqi', 'Darussalam'],
  },
  muslim: {
    name: 'Sahih Muslim',
    short: 'Muslim',
    ar: 'ØµØ­ÙŠØ­ Ù…Ø³Ù„Ù…',
    author: 'Imam Muslim (m. 261 H)',
    tag: 'Kutub as-Sitta',
    editions: ['Fuad â€˜Abd al-Baqi', 'Darussalam'],
  },
  abudawud: {
    name: 'Sunan Abi Dawud',
    short: 'Abi Dawud',
    ar: 'Ø³Ù†Ù† Ø£Ø¨ÙŠ Ø¯Ø§ÙˆØ¯',
    author: 'Abu Dawud as-Sijistani (m. 275 H)',
    tag: 'Kutub as-Sitta',
    editions: ['Darussalam', 'Al-Albani'],
  },
  tirmidhi: {
    name: 'Jamiâ€˜ at-Tirmidhi',
    short: 'Tirmidhi',
    ar: 'Ø¬Ø§Ù…Ø¹ Ø§Ù„ØªØ±Ù…Ø°ÙŠ',
    author: 'Imam at-Tirmidhi (m. 279 H)',
    tag: 'Kutub as-Sitta',
    editions: ['Darussalam', 'Al-Albani'],
  },
  nasai: {
    name: 'Sunan an-Nasaâ€™i',
    short: 'Nasaâ€™i',
    ar: 'Ø³Ù†Ù† Ø§Ù„Ù†Ø³Ø§Ø¦ÙŠ',
    author: 'Imam an-Nasaâ€™i (m. 303 H)',
    tag: 'Kutub as-Sitta',
    editions: ['Darussalam', 'Al-Albani'],
  },
  ibnmajah: {
    name: 'Sunan Ibn Majah',
    short: 'Ibn Majah',
    ar: 'Ø³Ù†Ù† Ø§Ø¨Ù† Ù…Ø§Ø¬Ù‡',
    author: 'Ibn Majah al-Qazwini (m. 273 H)',
    tag: 'Kutub as-Sitta',
    editions: ['Darussalam', 'Al-Albani'],
  },
  nawawi: {
    name: '40 Hadiths an-Nawawi',
    short: 'Nawawi',
    ar: 'Ø§Ù„Ø£Ø±Ø¨Ø¹ÙˆÙ† Ø§Ù„Ù†ÙˆÙˆÙŠØ©',
    author: 'Imam an-Nawawi (m. 676 H)',
    tag: 'Classique',
    editions: ['Texte de lâ€™auteur'],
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

  const byArabic = baseCollection.hadiths.find(
    (h) => h.arabicnumber !== undefined && Math.floor(h.arabicnumber) === targetNumber
  );

  const results: VerifiedResult[] = [];
  if (byIntl) {
    results.push(buildVerifiedResult(bookKey, targetNumber, byIntl, 'hadithnumber', rawQuery));
  }
  if (byArabic && (!byIntl || byArabic.hadithnumber !== byIntl.hadithnumber)) {
    results.push(buildVerifiedResult(bookKey, targetNumber, byArabic, 'arabicnumber', rawQuery));
  }

  if (results.length > 0) return results;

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
      chapters = [{ id: 0, name: 'Tous les hadiths du recueil', ar: 'Ø¬Ù…ÙŠØ¹ Ø§Ù„Ø£Ø­Ø§Ø¯ÙŠØ«' }];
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

export function getChapterHadiths(bookKey: string, chapterId: number): VerifiedResult[] {
  const book = loadBook(bookKey);
  const base = book.eng || book.ara || book.fra;
  if (!base) return [];

  const matching =
    chapterId === 0
      ? base.hadiths.slice(0, 60)
      : base.hadiths.filter((h) => h.reference?.book === chapterId).slice(0, 60);

  return matching.map((h) => verifySingleReference(bookKey, h.hadithnumber));
}