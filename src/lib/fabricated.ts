/**
 * Phrases qui circulent comme hadiths mais que les savants ont jugées inventées ou sans fondement.
 *
 * Liste curée à la main : n'y ajouter une phrase qu'avec un jugement attribué à un savant nommé
 * et l'ouvrage où il figure (principe « ne jamais juger soi-même »).
 *
 * La détection se fait sur des mots entiers, jamais sur une sous-chaîne :
 * « machine » ne déclenche pas « Chine ».
 */

export interface FabricatedJudge {
  /** Savant qui a prononcé le jugement. */
  name: string;
  /** Ouvrage où figure le jugement. */
  work: string;
  /** Jugement tel que le savant l'a formulé (translittéré). */
  verdict: string;
}

export interface FabricatedPhrase {
  id: string;
  /** Formulation arabe usuelle. */
  arabic: string;
  /** Formulation française usuelle, entre guillemets français. */
  french: string;
  judges: FabricatedJudge[];
  /**
   * Combinaisons de mots qui identifient la phrase. Il suffit qu'une combinaison soit
   * entièrement présente (mots entiers, après normalisation) pour que la phrase soit reconnue.
   */
  signatures: string[][];
}

export const FABRICATED_PHRASES: FabricatedPhrase[] = [
  {
    id: 'science-chine',
    arabic: 'اطْلُبُوا الْعِلْمَ وَلَوْ بِالصِّينِ',
    french: '« Recherchez la science, fût-ce en Chine. »',
    judges: [
      { name: 'Ibn al-Jawzi', work: 'al-Mawdu‘at', verdict: 'mawdu‘ (inventé)' },
      { name: 'Al-Albani', work: 'Silsila al-ahadith ad-da‘ifa, n° 416', verdict: 'batil (sans fondement)' },
    ],
    signatures: [
      ['science', 'chine'],
      ['savoir', 'chine'],
      ['connaissance', 'chine'],
      ['knowledge', 'china'],
      ['اطلبوا', 'العلم', 'الصين'],
      ['اطلبوا', 'العلم', 'بالصين'],
    ],
  },
];

/** Minuscules, sans accents latins, sans voyelles brèves arabes, formes de lettres unifiées. */
export function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');
}

/** Mots entiers (lettres et chiffres, tous alphabets) du texte normalisé. */
function wordsOf(text: string): Set<string> {
  return new Set(normalizeForMatch(text).match(/[\p{L}\p{N}]+/gu) ?? []);
}

/** Phrases inventées reconnues dans le texte, sans doublon. */
export function detectFabricatedPhrases(text: string): FabricatedPhrase[] {
  const words = wordsOf(text);
  return FABRICATED_PHRASES.filter((p) =>
    p.signatures.some((sig) => sig.every((w) => words.has(normalizeForMatch(w))))
  );
}
