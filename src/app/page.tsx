'use client';

import React, { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import type { VerifiedResult, GradeCategory } from '../lib/hadith-engine';

interface LibraryBookInfo {
  key: string;
  name: string;
  short: string;
  ar: string;
  author: string;
  tag: string;
  editions: string[];
  count: number;
  chapters: Array<{ id: number; name: string; ar: string }>;
}

/** Libellé explicite de la numérotation qui a permis de retrouver le hadith. */
function numberingBadge(r: VerifiedResult, mode: 'references' | 'keywords' | null): string {
  const arabic = r.arabicNumber !== undefined && r.arabicNumber !== null && r.arabicNumber !== '' ? String(r.arabicNumber) : null;
  const arabicDiffers = arabic !== null && Number(arabic) !== r.hadithNumber;
  if (mode === 'keywords') {
    return `Index international n° ${r.hadithNumber}${arabicDiffers ? ` · Numérotation arabe n° ${arabic}` : ''}`;
  }
  if (r.matchedBy === 'arabicnumber') {
    return `Trouvé via numérotation arabe (Fuad ‘Abd al-Baqi${arabic ? ` n° ${arabic}` : ''}) · Index international n° ${r.hadithNumber}`;
  }
  return `Trouvé via numérotation internationale (Darussalam / Sunnah.com)${
    arabicDiffers ? ` · Numérotation arabe n° ${arabic}` : arabic ? ' · identique en numérotation arabe' : ''
  }`;
}

/** Version courte du badge de numérotation, pour mobile. */
function numberingBadgeShort(r: VerifiedResult, mode: 'references' | 'keywords' | null): string {
  const arabic = r.arabicNumber !== undefined && r.arabicNumber !== null && r.arabicNumber !== '' ? String(r.arabicNumber) : null;
  if (mode !== 'keywords' && r.matchedBy === 'arabicnumber') {
    return `Num. arabe${arabic ? ` ${arabic}` : ''} · intl ${r.hadithNumber}`;
  }
  return 'Num. internationale';
}

/** Identifiants des recueils sur Sunnah.com (qui utilise la numérotation internationale). */
const SUNNAH_SLUGS: Record<string, string> = {
  bukhari: 'bukhari',
  muslim: 'muslim',
  abudawud: 'abudawud',
  tirmidhi: 'tirmidhi',
  nasai: 'nasai',
  ibnmajah: 'ibnmajah',
  nawawi: 'nawawi40',
};

/** Lien direct vers le hadith sur Sunnah.com, ou null s'il n'est pas dans un recueil référencé. */
function getSunnahUrl(bookKey: string, hadithNumber?: number | string): string | null {
  const slug = SUNNAH_SLUGS[bookKey];
  if (!slug || bookKey === 'hors' || hadithNumber === undefined || hadithNumber === null || hadithNumber === '') return null;
  return `https://sunnah.com/${slug}:${hadithNumber}`;
}

/* ───────── Texte arabe : isnad, matn et commentaire de l'auteur ───────── */

/** Voyelles brèves, shadda, alif suscrit et tatwil, tolérés entre les lettres. */
const AR_MARKS = '[\\u064B-\\u065F\\u0670\\u0640]*';

/** Expression qui retrouve une formule arabe quelle que soit sa vocalisation. */
function arabicPattern(phrase: string): string {
  return [...phrase].map((ch) => (ch === ' ' ? '\\s+' : ch + AR_MARKS)).join('');
}

const PROPHET_RE = new RegExp(
  `(?:${['رسول الله', 'نبي الله', 'النبي'].map(arabicPattern).join('|')})\\s*(?:${arabicPattern('صلى الله عليه وسلم')}|ﷺ)`
);
const TIRMIDHI_NOTE_RE = new RegExp(arabicPattern('قال أبو عيسى'));
const RAWAHU_RE = new RegExp(arabicPattern('رواه'), 'g');
/** Mots qui ouvrent le matn juste avant la mention du Prophète ﷺ. */
const MATN_OPENERS = new Set(['كان', 'ان', 'إن', 'أن', 'عن', 'قال', 'قالت', 'يقول', 'سمعت', 'رأيت', 'رايت']);

function stripMarks(s: string): string {
  return s.replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[^\p{L}]/gu, '');
}

/**
 * Sépare la chaîne de transmission (isnad) du texte (matn), et le commentaire final de l'auteur.
 * Heuristique prudente : en cas de doute, tout le texte est rendu comme matn.
 */
function splitArabic(text: string, bookKey: string): { isnad: string; matn: string; note: string } {
  const whole = { isnad: '', matn: text, note: '' };
  if (!text) return whole;

  let body = text;
  let note = '';
  if (bookKey === 'tirmidhi') {
    const m = TIRMIDHI_NOTE_RE.exec(body);
    if (m && m.index > body.length * 0.3) {
      note = body.slice(m.index).trim();
      body = body.slice(0, m.index).trim();
    }
  } else if (bookKey === 'nawawi') {
    const all = [...body.matchAll(RAWAHU_RE)];
    const last = all[all.length - 1];
    if (last && last.index !== undefined && last.index > body.length * 0.7) {
      note = body.slice(last.index).trim();
      body = body.slice(0, last.index).trim();
    }
  }

  const prophet = PROPHET_RE.exec(body);
  if (!prophet) return { isnad: '', matn: body, note };

  // Recule sur 2 mots au plus quand ils ouvrent le matn (« أن النبي ﷺ… », « سمعت رسول الله ﷺ… »).
  let start = prophet.index;
  for (let k = 0; k < 2; k++) {
    const before = body.slice(0, start).trimEnd();
    const sp = before.lastIndexOf(' ');
    const word = before.slice(sp + 1);
    if (!MATN_OPENERS.has(stripMarks(word))) break;
    start = sp + 1;
  }
  // Une virgule ou deux-points juste avant marque souvent la fin de l'isnad.
  const windowStart = Math.max(0, start - 40);
  const punct = Math.max(body.lastIndexOf('،', start - 1), body.lastIndexOf(',', start - 1), body.lastIndexOf(':', start - 1));
  if (punct >= windowStart) start = punct + 1;

  const isnad = body.slice(0, start).trim();
  const matn = body.slice(start).trim();
  if (isnad.length < 15 || isnad.length > body.length * 0.75 || matn.length < 10) return { isnad: '', matn: body, note };
  return { isnad, matn, note };
}

/** Texte arabe composé comme une édition : isnad petit et atténué, matn en grand, commentaire en pied. */
function ArabicText({ r, size = 30, lineHeight = 2.05 }: { r: VerifiedResult; size?: number; lineHeight?: number }) {
  if (!r.arabicText) return null;
  const { isnad, matn, note } = splitArabic(r.arabicText, r.bookKey);
  return (
    <div className="artext" lang="ar" dir="rtl">
      {isnad && <p className="ar isnad">{isnad}</p>}
      <p className="ar arbig matn" style={{ margin: 0, fontSize: `${size}px`, lineHeight, textAlign: 'right' }}>
        {matn}
      </p>
      {note && <p className="ar isnad note">{note}</p>}
    </div>
  );
}

/* ───────── Références : regroupement et décompte ───────── */

interface RefGroup {
  key: string;
  items: VerifiedResult[];
}

/** Un groupe par référence saisie (ou par résultat en recherche par mots-clés). */
function groupResults(list: VerifiedResult[], mode: 'references' | 'keywords' | null): RefGroup[] {
  const groups: RefGroup[] = [];
  const byKey = new Map<string, RefGroup>();
  list.forEach((r, i) => {
    const key =
      r.isFabricatedPhrase || mode === 'keywords'
        ? `${r.bookKey}#${r.hadithNumber ?? r.queryRaw}#${i}`
        : `${r.bookKey}|${r.requestedNumber}`;
    const g = byKey.get(key);
    if (g) g.items.push(r);
    else {
      const ng = { key, items: [r] };
      byKey.set(key, ng);
      groups.push(ng);
    }
  });
  return groups;
}

function countGroups(groups: RefGroup[]) {
  let ok = 0;
  let amb = 0;
  let miss = 0;
  let fake = 0;
  for (const g of groups) {
    const first = g.items[0];
    if (!first.found) miss++;
    else if (first.isFabricatedPhrase || g.items.every((r) => r.gradeCategory === 'mawdu')) fake++;
    else if (g.items.length > 1) amb++;
    else ok++;
  }
  return { total: groups.length, ok, amb, miss, fake };
}

const ARABIC_RUN = /([؀-ۿݐ-ݿﭐ-﷿ﹰ-ﻼ]+(?:[\s،]+[؀-ۿݐ-ݿﭐ-﷿ﹰ-ﻼ]+)*)/;

/** Texte latin contenant des formules arabes : chaque passage arabe est isolé dans un <bdi>. */
function Bidi({ text }: { text: string }) {
  const parts = text.split(ARABIC_RUN);
  return (
    <>
      {parts.map((s, i) =>
        i % 2 ? (
          <bdi key={i} lang="ar" dir="rtl">
            {s}
          </bdi>
        ) : (
          s
        )
      )}
    </>
  );
}

const plural = (n: number, one: string, many: string) => (n > 1 ? many : one);

/** Début du texte (traduction de préférence) pour reconnaître un hadith d'un coup d'œil. */
function incipit(r: VerifiedResult, words = 16): string {
  const src = r.frenchText || r.englishText || splitArabic(r.arabicText || '', r.bookKey).matn;
  const parts = src.replace(/\s+/g, ' ').trim().split(' ');
  return parts.length > words ? `${parts.slice(0, words).join(' ')}…` : parts.join(' ');
}

const rowKey = (r: VerifiedResult) => `${r.bookKey}#${r.hadithNumber ?? r.requestedNumber}`;

/** Nombre de mots gardés en fin de texte pour la recherche Dorar. */
const DORAR_SNIPPET_WORDS = 9;

/**
 * Recherche Dorar.net à partir du texte arabe.
 * On garde les derniers mots : ils couvrent le cœur du matn plutôt que la chaîne de transmission (isnad),
 * ce qui donne des résultats bien plus précis. Voyelles brèves, tatwil et ponctuation sont retirés.
 */
function getDorarUrl(arabicText?: string): string | null {
  if (!arabicText || !arabicText.trim()) return null;
  const words = arabicText
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[«»"'.،؛؟!:()[\]]/g, ' ')
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w));
  if (words.length === 0) return null;
  const snippet = words.slice(-DORAR_SNIPPET_WORDS).join(' ');
  return `https://www.dorar.net/hadith/search?q=${encodeURIComponent(snippet)}`;
}

const COPY_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 7.828a4 4 0 0 0 4 4c.932 0 1.398 0 1.765.152a2 2 0 0 1 1.083 1.082c.152.368.152.834.152 1.766V15c0 2.828 0 4.243-.879 5.122S15.828 21 13 21h-2c-2.828 0-4.242 0-5.121-.878C5 19.242 5 17.828 5 14.999v-4c0-2.808 0-4.212.674-5.221a4 4 0 0 1 1.103-1.104c.39-.26.837-.42 1.402-.518 1.538-.267 2.307-.401 2.99.09.073.053.165.13.23.193C12 5.028 12 5.961 12 7.828" />
    <path d="M14 6.365c0-1.004 0-1.506.304-1.636s.666.219 1.39.915l2.792 2.688c.316.304.501.701.507 1.14.003.186-.147.356-.334.356H16l-.204-.011A2 2 0 0 1 14 7.827z" />
  </svg>
);

const EDITIONS_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M7 13c.552 0 1.036.023 1.454.058 1.364.114 2.374 1.124 2.488 2.488.035.418.058.902.058 1.454s-.023 1.036-.058 1.454c-.114 1.363-1.124 2.374-2.488 2.488C8.036 20.977 7.552 21 7 21s-1.036-.023-1.454-.058c-1.364-.114-2.374-1.125-2.488-2.488A17 17 0 0 1 3 17c0-.552.023-1.036.058-1.454.114-1.364 1.124-2.374 2.488-2.488C5.964 13.023 6.448 13 7 13M17 13c.552 0 1.036.023 1.454.058 1.363.114 2.374 1.124 2.488 2.488.035.418.058.902.058 1.454s-.023 1.036-.058 1.454c-.114 1.363-1.125 2.374-2.488 2.488-.418.035-.902.058-1.454.058s-1.036-.023-1.454-.058c-1.364-.114-2.374-1.125-2.488-2.488A18 18 0 0 1 13 17c0-.552.023-1.036.058-1.454.114-1.364 1.124-2.374 2.488-2.488.418-.035.902-.058 1.454-.058M7 3c.552 0 1.036.023 1.454.058 1.364.114 2.374 1.124 2.488 2.488.035.418.058.902.058 1.454s-.023 1.036-.058 1.454c-.114 1.364-1.124 2.374-2.488 2.488C8.036 10.977 7.552 11 7 11s-1.036-.023-1.454-.058c-1.364-.114-2.374-1.124-2.488-2.488A17 17 0 0 1 3 7c0-.552.023-1.036.058-1.454.114-1.364 1.124-2.374 2.488-2.488C5.964 3.023 6.448 3 7 3M17 3c.552 0 1.036.023 1.454.058 1.363.114 2.374 1.124 2.488 2.488.035.418.058.902.058 1.454s-.023 1.036-.058 1.454c-.114 1.364-1.125 2.374-2.488 2.488-.418.035-.902.058-1.454.058s-1.036-.023-1.454-.058c-1.364-.114-2.374-1.124-2.488-2.488A18 18 0 0 1 13 7c0-.552.023-1.036.058-1.454.114-1.364 1.124-2.374 2.488-2.488C15.964 3.023 16.448 3 17 3" />
  </svg>
);

const BOOK_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path
      fillRule="evenodd"
      d="M12 3c1.483 0 2.748.073 3.805.179 2.723.274 4.743 2.293 5.017 5.015C20.928 9.251 21 10.517 21 12s-.072 2.748-.178 3.805c-.274 2.723-2.294 4.743-5.017 5.016a38 38 0 0 1-3.805.18c-1.483 0-2.749-.073-3.805-.18-2.723-.274-4.742-2.293-5.016-5.016A38 38 0 0 1 3 12c0-1.483.073-2.749.179-3.806.274-2.722 2.293-4.741 5.016-5.015A38 38 0 0 1 12 3m-.5 4a1 1 0 1 0 0 2h2.086l-6.793 6.793a1 1 0 1 0 1.414 1.414L15 10.414V13a1 1 0 1 0 2 0V8a1 1 0 0 0-1-1z"
      clipRule="evenodd"
    />
  </svg>
);

const EXTERNAL_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
  </svg>
);

/** Boutons de contre-vérification externe (Sunnah.com, Dorar.net), ouverts dans un nouvel onglet. */
function ExternalCheckLinks({ r }: { r: VerifiedResult }) {
  const sunnah = getSunnahUrl(r.bookKey, r.hadithNumber);
  const dorar = getDorarUrl(r.arabicText ? splitArabic(r.arabicText, r.bookKey).matn : '');
  return (
    <>
      {sunnah && (
        <a className="btn" href={sunnah} target="_blank" rel="noopener noreferrer" aria-label="Voir sur Sunnah.com (nouvel onglet)">
          {EXTERNAL_ICON}
          Sunnah.com
        </a>
      )}
      {dorar && (
        <a className="btn" href={dorar} target="_blank" rel="noopener noreferrer" aria-label="Rechercher sur Dorar.net (nouvel onglet)">
          {EXTERNAL_ICON}
          Dorar.net
        </a>
      )}
    </>
  );
}

/** Taille d'une page de la Bibliothèque (identique à LIBRARY_PAGE côté serveur). */
const LIB_PAGE = 60;

const MOBILE_QUERY = '(max-width: 720px)';

/** true sur mobile (≤ 720 px) ; false au rendu serveur. */
function useIsMobile(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(MOBILE_QUERY);
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    },
    () => window.matchMedia(MOBILE_QUERY).matches,
    () => false,
  );
}

const NAV_ICONS = {
  verif: 'M18.953 3.992a2.05 2.05 0 0 1 1.496.447c.428.342.705.834.764 1.36a1.9 1.9 0 0 1-.451 1.45l-.5.585-8.991 10.519-.5.585c-.251.292-.614.474-1.003.511a1.5 1.5 0 0 1-.745-.118 1.4 1.4 0 0 1-.484-.27l-.258-.222-4.637-4.002-.258-.223a1.79 1.79 0 0 1-.639-1.362c0-.53.236-1.063.639-1.466s.936-.638 1.466-.637c.53-.001 1.015.234 1.362.637l.223.258 3.077 3.566 7.664-10.244.46-.615a1.9 1.9 0 0 1 1.315-.759',
  lib: 'M12.935 9.076c3.192-.1 4.79-.15 5.381.368.066.057.089.08.148.144.536.576.536 1.92.536 4.605 0 2.641 0 3.962-.774 4.819a3 3 0 0 1-.214.214c-.857.774-2.178.774-4.819.774h-2.386c-2.641 0-3.962 0-4.819-.774a3 3 0 0 1-.214-.214C5 18.155 5 16.834 5 14.193c0-2.686 0-4.03.536-4.605.06-.064.082-.087.148-.144.592-.517 2.189-.468 5.381-.368a30 30 0 0 0 1.87 0M12 12c-.713 0-1.275.017-1.695.037C9.668 12.068 9 12.363 9 13s.668.932 1.305.963c.42.02.982.037 1.695.037s1.275-.017 1.695-.037C14.332 13.932 15 13.637 15 13s-.668-.932-1.305-.963A35 35 0 0 0 12 12m6.65-8c.745 0 1.35.605 1.35 1.35 0 .663-.48 1.224-1.138 1.297C17.547 6.795 15.151 7 12 7c-3.15 0-5.546-.205-6.862-.353A1.29 1.29 0 0 1 4 5.351C4 4.605 4.605 4 5.35 4z',
  hist: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18m0 3a1 1 0 0 0-1 1v3.93c0 .334-.167.647-.445.832l-2.11 1.406a1 1 0 0 0 1.11 1.665l2.11-1.407A3 3 0 0 0 13 10.93V7a1 1 0 0 0-1-1',
};

interface HistoryEntry {
  id: number;
  date: string;
  query: string;
  total: number;
  found: number;
  fake: number;
  /** Références dont le numéro renvoie plusieurs hadiths selon l'édition. */
  ambiguous?: number;
}

const EXAMPLES = [
  {
    q: 'Sunan at-Tirmidhi (n° 471), Sunan Abi Dawud (n° 1351) et Sunan Ibn Majah (n° 1195)',
    label: 'Tirmidhi 471 · Abi Dawud 1351 · Ibn Majah 1195',
    sub: '3 sources · le witr à toute heure de la nuit',
  },
  {
    q: 'Sahih al-Bukhari (n° 998) et Sahih Muslim (n° 751)',
    label: 'Bukhari 998 · Muslim 751',
    sub: '2 sources · le witr en dernière prière',
  },
  {
    q: 'Sahih Muslim (n° 738)',
    label: 'Muslim 738',
    sub: '1 source · la prière de nuit du Prophète ﷺ',
  },
];

const GRADE_INFO: Record<GradeCategory, { label: string; fr: string; tip: string }> = {
  sahih: {
    label: 'Sahih',
    fr: 'Authentique',
    tip: 'Chaîne de transmission continue, rapporteurs intègres et précis, sans anomalie ni défaut caché.',
  },
  hasan: {
    label: 'Hasan',
    fr: 'Bon',
    tip: 'Conditions du sahih réunies, mais la précision d’un rapporteur est légèrement moindre. Recevable comme preuve.',
  },
  daif: {
    label: 'Da‘if',
    fr: 'Faible',
    tip: 'Une condition d’authenticité manque (chaîne rompue, rapporteur faible…). Ne pas l’attribuer au Prophète ﷺ avec certitude.',
  },
  mawdu: {
    label: 'Mawdu‘',
    fr: 'Inventé',
    tip: 'Texte forgé et faussement attribué au Prophète ﷺ. À ne citer que pour mettre en garde.',
  },
};

/** Icône propre à chaque jugement : jamais de coche sur un hadith faible ou inventé. */
function GradeIcon({ cat, size = 15 }: { cat: GradeCategory; size?: number }) {
  if (cat === 'daif') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path
          fillRule="evenodd"
          d="M10.946 3.121a2.5 2.5 0 0 1 2.108 0c.768.357 1.342 1.453 2.49 3.644l4.388 8.378c1.013 1.934 1.52 2.902 1.414 3.69a2.5 2.5 0 0 1-1.033 1.707c-.649.46-1.74.46-3.924.46H7.611c-2.183 0-3.275 0-3.924-.46a2.5 2.5 0 0 1-1.033-1.707c-.106-.788.401-1.756 1.414-3.69l4.389-8.378c1.147-2.191 1.721-3.287 2.489-3.644M12 15.869a1.566 1.566 0 1 0 0 3.132 1.566 1.566 0 0 0 0-3.132M12 7a1.968 1.968 0 0 0-1.893 2.509l1.227 4.295a.693.693 0 0 0 1.33 0l1.227-4.295A1.967 1.967 0 0 0 12.001 7"
          clipRule="evenodd"
        />
      </svg>
    );
  }
  if (cat === 'mawdu') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path
          fillRule="evenodd"
          d="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18m3.207 5.793a1 1 0 0 0-1.414 0L12 10.586l-1.793-1.793a1 1 0 1 0-1.414 1.414L10.586 12l-1.793 1.793a1 1 0 1 0 1.414 1.414L12 13.414l1.793 1.793a1 1 0 0 0 1.414-1.414L13.414 12l1.793-1.793a1 1 0 0 0 0-1.414"
          clipRule="evenodd"
        />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.953 3.992a2.05 2.05 0 0 1 1.496.447c.428.342.705.834.764 1.36a1.9 1.9 0 0 1-.451 1.45l-.5.585-8.991 10.519-.5.585c-.251.292-.614.474-1.003.511a1.5 1.5 0 0 1-.745-.118 1.4 1.4 0 0 1-.484-.27l-.258-.222-4.637-4.002-.258-.223a1.79 1.79 0 0 1-.639-1.362c0-.53.236-1.063.639-1.466s.936-.638 1.466-.637c.53-.001 1.015.234 1.362.637l.223.258 3.077 3.566 7.664-10.244.46-.615a1.9 1.9 0 0 1 1.315-.759" />
    </svg>
  );
}

/** Qui porte le jugement : toujours affiché, sur toutes les tailles d'écran. */
function judgeLine(r: VerifiedResult): string {
  if (/consensus/i.test(r.judgeName)) return 'Recueil sahih : authenticité admise par consensus';
  return `Jugement : ${r.judgeName}`;
}

/** Badge de jugement + savant qui l'a prononcé, avec l'explication de la catégorie. */
function Verdict({ r, compact = false }: { r: VerifiedResult; compact?: boolean }) {
  const g = GRADE_INFO[r.gradeCategory];
  return (
    <div className="verdict">
      <span className="tipwrap">
        <button className={`g g-${r.gradeCategory}`}>
          <GradeIcon cat={r.gradeCategory} />
          {compact ? g.label : `${g.label} (${g.fr})`}
        </button>
        <span className="tip" role="tooltip">
          <strong>
            {g.label} — {g.fr}.
          </strong>{' '}
          {g.tip}
        </span>
      </span>
      <span className="judge">{judgeLine(r)}</span>
    </div>
  );
}

/**
 * Mobile : quand le clavier virtuel s'ouvre, remonte le bloc de recherche en haut de l'écran
 * pour que le texte saisi ET le bouton d'action restent visibles au-dessus du clavier.
 * Le délai laisse au clavier le temps de s'ouvrir (le viewport visible change pendant l'animation).
 */
function scrollSearchIntoView(e: React.FocusEvent<HTMLElement>) {
  if (typeof window === 'undefined' || window.innerWidth > 720) return;
  const box = e.currentTarget.closest<HTMLElement>('.searchbox') ?? e.currentTarget;
  window.setTimeout(() => box.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
}

export default function TakhrijApp() {
  const [tab, setTab] = useState<'verif' | 'lib' | 'hist'>('verif');
  const [dark, setDark] = useState(false);

  const [query, setQuery] = useState('');
  const [ranQuery, setRanQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<VerifiedResult[]>([]);
  const [searchMode, setSearchMode] = useState<'references' | 'keywords' | null>(null);
  const [openRows, setOpenRows] = useState<Set<string>>(new Set());
  const summaryRef = useRef<HTMLElement | null>(null);
  const [resultsToken, setResultsToken] = useState(0);

  const [books, setBooks] = useState<LibraryBookInfo[]>([]);
  const [libCol, setLibCol] = useState<string | null>(null);
  const [libChap, setLibChap] = useState<number | null>(null);
  const [libItems, setLibItems] = useState<VerifiedResult[]>([]);
  const [libLoading, setLibLoading] = useState(false);
  const [libTotal, setLibTotal] = useState(0);
  const [libOffset, setLibOffset] = useState(0);
  const [libMore, setLibMore] = useState<'prev' | 'next' | null>(null);
  /** Hadith à amener à l'écran une fois le chapitre chargé (« Ouvrir dans le livre »). */
  const pendingScroll = useRef<number | null>(null);
  const [libQuery, setLibQuery] = useState('');
  const [libFilter, setLibFilter] = useState<'all' | 'sahih' | 'sh' | 'nodaif'>('all');
  const [hlNum, setHlNum] = useState<number | null>(null);

  const [cmpItem, setCmpItem] = useState<VerifiedResult | null>(null);
  const [toastMsg, setToastMsg] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  // Après une vérification : amène le résumé en haut de l'écran et y place le focus
  // (sur mobile, cela ferme aussi le clavier et évite de chercher les résultats sous les exemples).
  useEffect(() => {
    if (!resultsToken) return;
    const el = summaryRef.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }, [resultsToken]);

  function toggleRow(key: string) {
    setOpenRows((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function goTab(next: 'verif' | 'lib' | 'hist') {
    if (next === 'lib') setLibCol(null);
    setTab(next);
    setMenuOpen(false);
    window.scrollTo({ top: 0 });
  }

  function showToast(msg: string, kind: 'ok' | 'error' = 'ok') {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToastMsg({ text: msg, kind });
    toastTimer.current = setTimeout(() => setToastMsg(null), 2600);
  }

  function fmtNow() {
    const n = new Date();
    try {
      return (
        n.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) +
        ' · ' +
        n.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
      );
    } catch {
      return n.toISOString().slice(0, 16).replace('T', ' · ');
    }
  }

  useEffect(() => {
    try {
      const saved = localStorage.getItem('takhrij_history_v1');
      if (saved) setHistory(JSON.parse(saved));
    } catch {
      // ignore
    }

    fetch('/api/library')
      .then((r) => r.json())
      .then((d) => {
        if (d.books) setBooks(d.books);
      })
      .catch(() => {});
  }, []);

  async function runVerify(qInput?: string, saveToHistory = true) {
    const q = (qInput ?? query).trim();
    if (!q) {
      showToast('Collez une référence ou un texte à vérifier', 'error');
      return;
    }

    setQuery(q);
    setRanQuery(q);
    setTab('verif');
    setCmpItem(null);
    setLoading(true);

    try {
      const res = await fetch('/api/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
      });
      const data = await res.json();
      const list: VerifiedResult[] = data.results || [];
      setResults(list);
      setSearchMode(data.mode || 'references');
      setOpenRows(new Set());
      setResultsToken((n) => n + 1);

      if (saveToHistory) {
        const c = countGroups(groupResults(list, data.mode || 'references'));
        const entry: HistoryEntry = {
          id: Date.now(),
          date: fmtNow(),
          query: q,
          total: c.total,
          found: c.ok + c.amb,
          fake: c.fake,
          ambiguous: c.amb,
        };
        setHistory((prev) => {
          const next = [entry, ...prev].slice(0, 16);
          try {
            localStorage.setItem('takhrij_history_v1', JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      }
    } catch {
      showToast('Vérification impossible : le serveur ne répond pas. Réessayez.', 'error');
    } finally {
      setLoading(false);
    }
  }

  function formatCitation(h: VerifiedResult) {
    const g = GRADE_INFO[h.gradeCategory];
    const mainText = h.frenchText || h.englishText || '';
    const src = h.bookKey !== 'hors' ? `${h.bookTitle}, n° ${h.hadithNumber}` : 'Hors recueils de référence';
    return `${mainText}\n\n${h.arabicText || ''}\n\n${src}${h.chapterTitle ? ' — ' + h.chapterTitle : ''}.\nAuthenticité : ${g.label} (${g.fr}) — Jugement : ${h.judgeName}.\nVérifié avec Takhrij.`;
  }

  /** Texte copié pour une phrase inventée : une mise en garde, jamais une « citation vérifiée ». */
  function formatWarning(h: VerifiedResult) {
    const judges = (h.fabricatedJudges ?? []).map((j) => `— ${j.name} (${j.work}) : ${j.verdict}.`).join('\n');
    return `${h.frenchText || ''}\n${h.arabicText || ''}\n\nCette phrase n’est pas un hadith authentique : elle ne figure dans aucun des recueils de référence et ne doit pas être attribuée au Prophète ﷺ.\n${judges}\n\nVérifié avec Takhrij.`;
  }

  function handleCopy(h: VerifiedResult) {
    const warning = !!h.isFabricatedPhrase;
    const text = warning ? formatWarning(h) : formatCitation(h);
    if (!navigator.clipboard?.writeText) {
      showToast('Copie automatique indisponible dans ce navigateur', 'error');
      return;
    }
    navigator.clipboard
      .writeText(text)
      .then(() => showToast(warning ? 'Mise en garde copiée' : 'Citation vérifiée copiée'))
      .catch(() => showToast('Copie impossible : autorisez l’accès au presse-papier', 'error'));
  }

  async function loadBookChapter(bookKey: string, chapterId: number, highlightHadithNum: number | null = null) {
    setLibCol(bookKey);
    setLibChap(chapterId);
    setLibQuery('');
    setLibFilter('all');
    setHlNum(highlightHadithNum);
    pendingScroll.current = highlightHadithNum;
    setLibLoading(true);
    try {
      const around = highlightHadithNum !== null ? `&around=${highlightHadithNum}` : '';
      const res = await fetch(`/api/library?book=${encodeURIComponent(bookKey)}&chapter=${chapterId}${around}`);
      const data = await res.json();
      setLibItems(data.hadiths || []);
      setLibTotal(data.total ?? (data.hadiths || []).length);
      setLibOffset(data.offset ?? 0);
    } catch {
      setLibItems([]);
      setLibTotal(0);
      setLibOffset(0);
      showToast('Chapitre indisponible : le serveur ne répond pas. Réessayez.', 'error');
    } finally {
      setLibLoading(false);
    }
  }

  /** Charge la page précédente ou suivante du chapitre ouvert, sans perdre la position de lecture. */
  async function loadMoreLib(direction: 'prev' | 'next') {
    if (!libCol || libChap === null || libMore) return;
    const offset = direction === 'next' ? libOffset + libItems.length : Math.max(0, libOffset - LIB_PAGE);
    const limit = direction === 'next' ? LIB_PAGE : libOffset - offset;
    if (limit <= 0) return;
    setLibMore(direction);
    try {
      const res = await fetch(`/api/library?book=${encodeURIComponent(libCol)}&chapter=${libChap}&offset=${offset}&limit=${limit}`);
      const data = await res.json();
      const page: VerifiedResult[] = data.hadiths || [];
      setLibItems((prev) => (direction === 'next' ? [...prev, ...page] : [...page, ...prev]));
      if (direction === 'prev') setLibOffset(offset);
      if (typeof data.total === 'number') setLibTotal(data.total);
    } catch {
      showToast('Chargement impossible : le serveur ne répond pas. Réessayez.', 'error');
    } finally {
      setLibMore(null);
    }
  }

  function openBookFromGrid(bookInfo: LibraryBookInfo) {
    const firstChap = bookInfo.chapters[0]?.id ?? 0;
    loadBookChapter(bookInfo.key, firstChap, null);
  }

  function openInBookFromResult(h: VerifiedResult) {
    setTab('lib');
    const targetChap = h.chapterNumber ?? 0;
    loadBookChapter(h.bookKey, targetChap, h.hadithNumber ?? null);
  }

  function normalizeText(s: string) {
    return (s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[’‘']/g, '');
  }

  const groups = groupResults(results, searchMode);
  const counts = countGroups(groups);
  const summaryTitle =
    searchMode === 'keywords'
      ? [
          counts.total - counts.fake > 0 &&
            `${counts.total - counts.fake} ${plural(counts.total - counts.fake, 'résultat', 'résultats')} par mots-clés`,
          counts.fake > 0 && `${counts.fake} ${plural(counts.fake, 'phrase non attestée', 'phrases non attestées')}`,
        ]
          .filter(Boolean)
          .join(' · ')
      : `${counts.total} ${plural(counts.total, 'référence', 'références')}`;
  const summaryLabel =
    searchMode === 'keywords'
      ? ''
      : [
          counts.ok > 0 && `${counts.ok} ${plural(counts.ok, 'confirmée', 'confirmées')}`,
          counts.amb > 0 && `${counts.amb} ${plural(counts.amb, 'ambiguë', 'ambiguës')}`,
          counts.miss > 0 && `${counts.miss} ${plural(counts.miss, 'introuvable', 'introuvables')}`,
          counts.fake > 0 && `${counts.fake} non ${plural(counts.fake, 'attestée', 'attestées')}`,
        ]
          .filter(Boolean)
          .join(' · ');

  /** Corps d'un hadith trouvé : en-tête, texte arabe, traduction, actions. */
  const renderHadith = (r: VerifiedResult) => {
    const edBadgeText = numberingBadge(r, searchMode);
    const viaArabic = r.matchedBy === 'arabicnumber' && searchMode !== 'keywords';
    return (
      <>
        <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0, flex: '1 1 320px' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap' }}>
              <h2 className="serif h2" style={{ margin: 0, fontSize: '26px', fontWeight: 600, letterSpacing: '-0.01em' }}>
                {r.bookTitle}
              </h2>
              <span style={{ fontSize: '16px', fontWeight: 700, color: 'var(--gold)' }}>n° {r.hadithNumber ?? r.requestedNumber}</span>
            </div>

            {r.chapterTitle && <p style={{ margin: 0, fontSize: '14px', color: 'var(--muted)' }}>Livre : {r.chapterTitle}</p>}

            <span className={`numbadge ${viaArabic ? 'via-ar' : ''}`}>
              <span className="d-only">{edBadgeText}</span>
              <span className="m-only">{numberingBadgeShort(r, searchMode)}</span>
            </span>
          </div>

          <Verdict r={r} />
        </header>

        <ArabicText r={r} />

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', borderTop: '1px solid var(--border)', paddingTop: '18px' }}>
          {r.frenchText ? (
            <p className="serif frtxt" style={{ margin: 0, fontSize: '18px', lineHeight: 1.7 }}>
              <Bidi text={r.frenchText} />
            </p>
          ) : r.englishText ? (
            <>
              <span style={{ fontSize: '13px', color: 'var(--gold)', fontWeight: 600 }}>
                <span className="d-only">Traduction française non disponible pour ce recueil · Texte anglais officiel :</span>
                <span className="m-only">Traduction anglaise</span>
              </span>
              <p className="serif frtxt" style={{ margin: 0, fontSize: '18px', lineHeight: 1.7 }}>
                <Bidi text={r.englishText} />
              </p>
            </>
          ) : null}
        </div>

        <footer className="acts" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', paddingTop: '4px' }}>
          <button className="btn" onClick={() => handleCopy(r)}>
            {COPY_ICON}
            <span className="d-only">Copier la citation vérifiée</span>
            <span className="m-only">Copier</span>
          </button>
          <button className="btn" onClick={() => setCmpItem(r)}>
            {EDITIONS_ICON}
            <span className="d-only">Comparer les éditions</span>
            <span className="m-only">Éditions</span>
          </button>
          <button className="btn" onClick={() => openInBookFromResult(r)}>
            {BOOK_ICON}
            <span className="d-only">Ouvrir dans le livre</span>
            <span className="m-only">Livre</span>
          </button>
          <ExternalCheckLinks r={r} />
        </footer>
      </>
    );
  };

  const currentBook = books.find((b) => b.key === libCol) || null;
  const libFiltering = libFilter !== 'all' || libQuery.trim() !== '';
  const filteredLibItems = libItems.filter((h) => {
    if (libFilter === 'sahih' && h.gradeCategory !== 'sahih') return false;
    if (libFilter === 'sh' && h.gradeCategory !== 'sahih' && h.gradeCategory !== 'hasan') return false;
    if (libFilter === 'nodaif' && (h.gradeCategory === 'daif' || h.gradeCategory === 'mawdu')) return false;
    if (libQuery.trim()) {
      const qNorm = normalizeText(libQuery.trim());
      const blob = normalizeText(
        `${h.frenchText || ''} ${h.englishText || ''} ${h.arabicText || ''} ${h.chapterTitle || ''} ${h.hadithNumber || ''}`
      );
      if (!blob.includes(qNorm)) return false;
    }
    return true;
  });

  // « Ouvrir dans le livre » : amène le hadith visé à l'écran et y place le focus.
  useEffect(() => {
    const target = pendingScroll.current;
    if (target === null || libLoading) return;
    const el = document.querySelector<HTMLElement>(`[data-hnum="${target}"]`);
    if (!el) return;
    pendingScroll.current = null;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
  }, [libItems, libLoading, tab]);

  useEffect(() => {
    if (tab !== 'lib' || libChap === null) return;
    const el = document.querySelector<HTMLElement>('.chaps .chap.on');
    const bar = el?.parentElement;
    if (!el || !bar || bar.scrollWidth <= bar.clientWidth) return;
    bar.scrollTo({ left: el.offsetLeft - bar.offsetLeft - (bar.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' });
  }, [tab, libCol, libChap, books]);

  const okHistoryCount = history.filter((h) => h.total > 0 && h.found === h.total).length;

  return (
    <div
      className={`app ${dark ? 'dark' : ''}`}
      style={{
        background: 'var(--bg)',
        color: 'var(--text)',
        fontSize: '15px',
        lineHeight: 1.5,
        position: 'relative',
      }}
    >
      {/* sticky uniquement sur desktop (cf. .topnav dans globals.css) : sur iOS, un header sticky multi-lignes vibre au scroll */}
      <nav className="topnav" style={{ zIndex: 20, background: 'var(--bg)', borderBottom: '1px solid var(--border)' }}>
        <div
          className="navin"
          style={{
            maxWidth: '1200px',
            margin: '0 auto',
            padding: '12px 24px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '24px',
            justifyContent: 'space-between',
          }}
        >
          <div className="logo" style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }} onClick={() => setTab('verif')}>
            <svg width="36" height="38" viewBox="0 0 100 104" role="img" aria-label="Logo Takhrij" style={{ flex: 'none' }}>
              <path d="M13 100V40.5a37 37 0 0 1 74 0V100" fill="none" stroke="var(--logo-gold)" strokeWidth="5.5" />
              <path d="M50 32v10M50 55v5M50 73v5" stroke="var(--logo-ink)" strokeWidth="4.5" />
              <circle cx="50" cy="24" r="9" fill="var(--logo-gold)" />
              <circle cx="50" cy="48.5" r="7" fill="none" stroke="var(--logo-ink)" strokeWidth="4.5" />
              <circle cx="50" cy="66.5" r="7" fill="none" stroke="var(--logo-ink)" strokeWidth="4.5" />
              <circle cx="50" cy="84.5" r="7" fill="none" stroke="var(--logo-ink)" strokeWidth="4.5" />
              <path d="M4 100h92" stroke="var(--logo-ink)" strokeWidth="6" strokeLinecap="round" />
            </svg>
            <span style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
              <span className="wordmark" style={{ fontSize: '18px', fontWeight: 600, letterSpacing: '0.26em', color: 'var(--logo-ink)' }}>
                TAKHRIJ
              </span>
              <span className="ar" lang="ar" style={{ fontSize: '22px', fontWeight: 700, color: 'var(--logo-ink)' }}>
                تخريج
              </span>
            </span>
          </div>

          <div className="tabs" role="tablist" aria-label="Sections" style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
            <button className={`tab ${tab === 'verif' ? 'on' : ''}`} role="tab" onClick={() => setTab('verif')}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M18.953 3.992a2.05 2.05 0 0 1 1.496.447c.428.342.705.834.764 1.36a1.9 1.9 0 0 1-.451 1.45l-.5.585-8.991 10.519-.5.585c-.251.292-.614.474-1.003.511a1.5 1.5 0 0 1-.745-.118 1.4 1.4 0 0 1-.484-.27l-.258-.222-4.637-4.002-.258-.223a1.79 1.79 0 0 1-.639-1.362c0-.53.236-1.063.639-1.466s.936-.638 1.466-.637c.53-.001 1.015.234 1.362.637l.223.258 3.077 3.566 7.664-10.244.46-.615a1.9 1.9 0 0 1 1.315-.759" />
              </svg>
              <span>Vérificateur</span>
            </button>

            <button
              className={`tab ${tab === 'lib' ? 'on' : ''}`}
              role="tab"
              onClick={() => {
                if (tab === 'lib') setLibCol(null);
                setTab('lib');
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12.935 9.076c3.192-.1 4.79-.15 5.381.368.066.057.089.08.148.144.536.576.536 1.92.536 4.605 0 2.641 0 3.962-.774 4.819a3 3 0 0 1-.214.214c-.857.774-2.178.774-4.819.774h-2.386c-2.641 0-3.962 0-4.819-.774a3 3 0 0 1-.214-.214C5 18.155 5 16.834 5 14.193c0-2.686 0-4.03.536-4.605.06-.064.082-.087.148-.144.592-.517 2.189-.468 5.381-.368a30 30 0 0 0 1.87 0M12 12c-.713 0-1.275.017-1.695.037C9.668 12.068 9 12.363 9 13s.668.932 1.305.963c.42.02.982.037 1.695.037s1.275-.017 1.695-.037C14.332 13.932 15 13.637 15 13s-.668-.932-1.305-.963A35 35 0 0 0 12 12m6.65-8c.745 0 1.35.605 1.35 1.35 0 .663-.48 1.224-1.138 1.297C17.547 6.795 15.151 7 12 7c-3.15 0-5.546-.205-6.862-.353A1.29 1.29 0 0 1 4 5.351C4 4.605 4.605 4 5.35 4z" />
              </svg>
              <span>Bibliothèque</span>
            </button>

            <button className={`tab ${tab === 'hist' ? 'on' : ''}`} role="tab" onClick={() => setTab('hist')}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18m0 3a1 1 0 0 0-1 1v3.93c0 .334-.167.647-.445.832l-2.11 1.406a1 1 0 0 0 1.11 1.665l2.11-1.407A3 3 0 0 0 13 10.93V7a1 1 0 0 0-1-1"
                  clipRule="evenodd"
                />
              </svg>
              <span>Historique</span>{' '}
              <span className="badge" style={{ fontSize: '12px', padding: '1px 7px', borderRadius: '999px', background: 'var(--border)', color: 'var(--text)' }}>
                {history.length}
              </span>
            </button>
          </div>

          <button
            className="iconbtn themebtn"
            aria-label={dark ? 'Passer en mode clair' : 'Passer en mode sombre'}
            onClick={() => setDark(!dark)}
          >
            {dark ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M15 12.857a3 3 0 1 1-6 0 3 3 0 0 1 6 0" />
                <path d="M12 9.857a3 3 0 1 1 0 6 3 3 0 0 1 0-6" />
                <path
                  fillRule="evenodd"
                  d="M12.224 2.713c.974.11 1.65 1.22 3.004 3.441 2.58-.326 3.87-.49 4.563.202q.16.16.28.352c.52.83.075 2.05-.818 4.493 1.864 1.814 2.796 2.72 2.687 3.694q-.025.225-.1.438c-.323.925-1.557 1.338-4.023 2.163-.256 2.588-.385 3.882-1.214 4.403q-.191.12-.403.195c-.925.323-2.018-.384-4.2-1.797-2.183 1.413-3.275 2.12-4.2 1.797a2 2 0 0 1-.404-.195c-.83-.521-.957-1.815-1.213-4.403-2.466-.825-3.7-1.238-4.023-2.163a2 2 0 0 1-.1-.438c-.11-.973.823-1.88 2.687-3.694-.893-2.442-1.339-3.663-.818-4.493q.12-.192.28-.352c.692-.692 1.983-.528 4.563-.202 1.353-2.22 2.03-3.331 3.004-3.441a2 2 0 0 1 .448 0m-.225 5.144a5 5 0 1 0 .001 10 5 5 0 0 0 0-10"
                  clipRule="evenodd"
                />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M11 3.857c.79 0 1 1.185.464 1.764a5.5 5.5 0 0 0 7.77 7.772c.58-.536 1.766-.325 1.766.464.003 4.97-4.03 8-9 8a9 9 0 0 1-9-9c0-4.97 3.03-9 8-9" />
              </svg>
            )}
          </button>

          <button
            className="iconbtn burger"
            aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>

        {menuOpen && (
          <>
            <button className="menu-backdrop" aria-label="Fermer le menu" tabIndex={-1} onClick={() => setMenuOpen(false)} />
            <div id="mobile-menu" className="menu-sheet" role="menu" aria-label="Navigation">
              {(
                [
                  ['verif', 'Vérifier', NAV_ICONS.verif],
                  ['lib', 'Bibliothèque', NAV_ICONS.lib],
                  ['hist', 'Historique', NAV_ICONS.hist],
                ] as const
              ).map(([id, label, icon]) => (
                <button
                  key={id}
                  role="menuitem"
                  className={`menu-item ${tab === id ? 'on' : ''}`}
                  aria-current={tab === id ? 'page' : undefined}
                  onClick={() => goTab(id)}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path fillRule="evenodd" clipRule="evenodd" d={icon} />
                  </svg>
                  <span style={{ flex: 1 }}>{label}</span>
                  {id === 'hist' && history.length > 0 && <span className="menu-count">{history.length}</span>}
                </button>
              ))}
            </div>
          </>
        )}
      </nav>

      <div className="pgx d-only" style={{ maxWidth: '1200px', margin: '0 auto', padding: '10px 24px 0' }}>
        <p style={{ margin: 0, fontSize: '12px', color: 'var(--faint)', display: 'flex', gap: '6px', alignItems: 'center' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M12 3c1.483 0 2.748.073 3.805.179 2.723.274 4.743 2.293 5.017 5.015C20.928 9.251 21 10.517 21 12s-.072 2.748-.178 3.805c-.274 2.723-2.294 4.743-5.017 5.016a38 38 0 0 1-3.805.18c-1.483 0-2.749-.073-3.805-.18-2.723-.274-4.742-2.293-5.016-5.016A38 38 0 0 1 3 12c0-1.483.073-2.749.179-3.806.274-2.722 2.293-4.741 5.016-5.015A38 38 0 0 1 12 3m0 8a1 1 0 0 0-1 1v5a1 1 0 1 0 2 0v-5a1 1 0 0 0-1-1m0-4a1 1 0 1 0 0 2 1 1 0 0 0 0-2"
              clipRule="evenodd"
            />
          </svg>
          Base locale active — 7 recueils officiels indexés en arabe, français et anglais.
        </p>
      </div>

      {tab === 'verif' && (
        <main className="pg" style={{ maxWidth: '920px', margin: '0 auto', padding: '48px 24px 96px', display: 'flex', flexDirection: 'column', gap: '28px' }}>
          <header style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h1 className="serif h1" style={{ margin: 0, fontSize: '40px', lineHeight: 1.15, fontWeight: 600, letterSpacing: '-0.02em' }}>
              <span className="d-only">Collez une référence, ou tout un texte.{' '}<br />Takhrij retrouve chaque source.</span>
              <span className="m-only">Vérifiez un hadith</span>
            </h1>
            <p className="d-only" style={{ margin: 0, fontSize: '16px', color: 'var(--muted)', maxWidth: '640px' }}>
              Hadiths cités par une IA, un article ou un message : chaque référence est extraite, retrouvée dans le recueil et accompagnée de son jugement d’authenticité.
            </p>
            <p className="m-only lede-m" style={{ margin: 0, color: 'var(--muted)' }}>
              Collez une référence : source et authenticité en un clic.
            </p>
          </header>

          <section className="card searchbox" style={{ padding: '8px', display: 'flex', flexDirection: 'column', gap: 0 }}>
            <label htmlFor="smartpaste" style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
              Références ou texte à vérifier
            </label>
            <textarea
              id="smartpaste"
              className="field"
              rows={4}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={scrollSearchIntoView}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  runVerify();
                }
              }}
              placeholder={isMobile ? 'Ex. : Sahih Muslim 738' : 'Ex. : « Le Prophète ﷺ faisait le witr à différents moments de la nuit (Sunan at-Tirmidhi n° 471…) »'}
              style={{ border: 0, boxShadow: 'none', resize: 'vertical', padding: '16px 16px 8px', fontSize: '17px', lineHeight: 1.6, minHeight: '112px' }}
            />
            <div className="searchbar" style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', justifyContent: 'space-between', padding: '8px 8px 8px 16px', borderTop: '1px solid var(--border)' }}>
              <span className="hint" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: 'var(--faint)' }}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12.647 16.859c-1.087 2.185-1.63 3.278-2.412 3.543a2 2 0 0 1-1.284 0c-.782-.265-1.325-1.358-2.412-3.543-1.156-.202-1.735-.302-1.876-.35-1.888-.626-1.801-3.326.123-3.831.144-.038.68-.097 1.753-.213 1.064-2.252 1.596-3.378 2.365-3.66a2 2 0 0 1 1.378 0c.77.282 1.301 1.408 2.365 3.66 1.176.114 1.765.172 1.91.208 1.958.49 2.038 3.246.11 3.849-.142.044-.768.142-2.02.337M14.294 9.114l-.25-.14c-.944-.531-1.416-.796-1.549-1.114a1 1 0 0 1 .081-.925c.186-.29.697-.47 1.718-.827.768-1.43 1.152-2.146 1.682-2.343a1.5 1.5 0 0 1 1.047 0c.53.197.915.912 1.683 2.343 1.021.358 1.532.537 1.718.827a1 1 0 0 1 .08.925c-.132.318-.604.583-1.547 1.113l-.251.141c-.79 1.39-1.184 2.085-1.726 2.269a1.5 1.5 0 0 1-.96 0c-.542-.183-.937-.879-1.726-2.269" />
                </svg>
                Smart Paste · détecte Bukhari, Muslim, Abi Dawud, Tirmidhi, Nasa’i, Ibn Majah, Nawawi… · Ctrl + Entrée
              </span>
              <div className="actions" style={{ display: 'flex', gap: '8px' }}>
                <button
                  className="btn"
                  onClick={() => {
                    setQuery('');
                    setRanQuery('');
                    setResults([]);
                    setSearchMode(null);
                    setOpenRows(new Set());
                  }}
                >
                  Effacer
                </button>
                <button className="btn-primary" disabled={loading} onClick={() => runVerify()}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path
                      fillRule="evenodd"
                      d="M10 3a7 7 0 0 1 5.573 11.232l4.078 3.548c1.28 1.114.492 3.22-1.205 3.22a1.84 1.84 0 0 1-1.43-.685l-3.453-4.29A7 7 0 1 1 10 3m0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8"
                      clipRule="evenodd"
                    />
                  </svg>
                  {loading ? 'Vérification…' : (
                    <>
                      <span className="d-only">Vérifier les sources</span>
                      <span className="m-only">Vérifier</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </section>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--faint)' }}>
              <span className="d-only">Essayer un exemple</span>
              <span className="m-only">Exemples</span>
            </p>
            <div className="examples" style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              {EXAMPLES.map((ex) => (
                <button
                  key={ex.q}
                  className={`chip ${ranQuery === ex.q ? 'on' : ''}`}
                  onClick={() => runVerify(ex.q)}
                >
                  <span style={{ fontSize: '14px', fontWeight: 500 }}>{ex.label}</span>
                  <span className="d-only" style={{ fontSize: '12px', color: 'var(--faint)' }}>{ex.sub}</span>
                </button>
              ))}
            </div>
          </div>

          {results.length > 0 && !loading && (
            <section
              ref={summaryRef}
              tabIndex={-1}
              aria-live="polite"
              className="results-anchor"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '10px',
                alignItems: 'center',
                padding: '14px 16px',
                borderRadius: '14px',
                background: 'var(--subtle)',
                border: '1px solid var(--border)',
              }}
            >
              <strong style={{ fontSize: '15px' }}>{summaryTitle}</strong>
              {searchMode !== 'keywords' &&
                groups.map((g) => {
                  const first = g.items[0];
                  const cls = !first.found ? 'bad' : first.isFabricatedPhrase || first.gradeCategory === 'mawdu' ? 'fake' : g.items.length > 1 ? '' : 'ok';
                  return (
                    <span key={g.key} className={`det d-only ${cls}`}>
                      {first.isFabricatedPhrase
                        ? 'Phrase non attestée'
                        : `${first.bookShort} n° ${first.requestedNumber}${g.items.length > 1 ? ` · ${g.items.length} possibles` : ''}`}
                    </span>
                  );
                })}
              {summaryLabel && (
                <span className="sumlbl" style={{ marginLeft: 'auto', fontSize: '14px', color: 'var(--muted)' }}>
                  {summaryLabel}
                </span>
              )}
            </section>
          )}

          {ranQuery && results.length === 0 && !loading && (
            <section ref={summaryRef} tabIndex={-1} className="card pad results-anchor" aria-live="polite" style={{ padding: '28px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <h2 className="serif" style={{ margin: 0, fontSize: '22px', fontWeight: 600 }}>
                Texte non retrouvé dans les 7 recueils
              </h2>
              <p style={{ margin: 0, color: 'var(--muted)', maxWidth: '62ch' }}>
                Takhrij n’a trouvé ni référence (recueil et numéro) ni ce passage dans sa base. Cela ne prouve pas qu’il soit inventé : la base couvre 7 recueils, et la recherche par texte suit la formulation des traductions.
              </p>
              <p style={{ margin: 0, color: 'var(--muted)', maxWidth: '62ch' }}>
                Pour une référence, indiquez le recueil et le numéro, par exemple « Sahih Muslim 738 ».
              </p>
              {getDorarUrl(ranQuery) && (
                <div className="acts" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 12px', marginTop: '4px' }}>
                  <a className="btn" href={getDorarUrl(ranQuery) ?? undefined} target="_blank" rel="noopener noreferrer">
                    {EXTERNAL_ICON}
                    Rechercher sur Dorar.net
                  </a>
                  <span style={{ fontSize: '13px', color: 'var(--faint)' }}>Dorar cherche dans les textes arabes : collez de préférence le texte arabe.</span>
                </div>
              )}
            </section>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {groups.map((g) => {
              const r = g.items[0];

              if (!r.found) {
                return (
                  <article key={g.key} className="card pad" style={{ padding: '24px 28px', display: 'flex', gap: '16px', alignItems: 'flex-start', borderStyle: 'dashed' }}>
                    <span
                      style={{
                        flex: 'none',
                        display: 'inline-flex',
                        width: '40px',
                        height: '40px',
                        borderRadius: '10px',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'var(--subtle)',
                        color: 'var(--muted)',
                      }}
                    >
                      <GradeIcon cat="daif" size={20} />
                    </span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: 0 }}>
                      <h2 className="serif" style={{ margin: 0, fontSize: '22px', fontWeight: 600 }}>
                        {r.bookTitle} · n° {r.requestedNumber} — introuvable
                      </h2>
                      <p className="d-only" style={{ margin: 0, color: 'var(--muted)' }}>
                        Aucun hadith indexé sous ce numéro dans ce recueil. Il peut s’agir d’une hallucination d’IA ou d’une différence de numérotation selon l’édition.
                      </p>
                      <p className="m-only" style={{ margin: 0, color: 'var(--muted)' }}>
                        Numéro absent : erreur de citation ou autre édition.
                      </p>
                      {r.nearbyNumbers && r.nearbyNumbers.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', marginTop: '4px' }}>
                          <span style={{ fontSize: '13px', color: 'var(--faint)' }}>Proches :</span>
                          {r.nearbyNumbers.map((num) => (
                            <button key={num} className="btn" style={{ minHeight: '32px', padding: '0 10px', fontSize: '13px' }} onClick={() => runVerify(`${r.bookTitle} ${num}`)}>
                              n° {num}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </article>
                );
              }

              if (r.isFabricatedPhrase) {
                return (
                  <article key={g.key} className="card warncard">
                    <header className="warnhead">
                      <GradeIcon cat="mawdu" size={22} />
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <h2 className="serif" style={{ margin: 0, fontSize: '26px', fontWeight: 600, letterSpacing: '-0.01em' }}>
                          Hadith non attesté
                        </h2>
                        <p style={{ margin: 0, fontWeight: 500 }}>Ne pas attribuer cette phrase au Prophète ﷺ.</p>
                      </div>
                    </header>
                    <div className="pad" style={{ padding: '24px 28px 28px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
                      <ArabicText r={r} />
                      <p className="serif frtxt" style={{ margin: 0, fontSize: '18px', lineHeight: 1.7 }}>
                        <Bidi text={r.frenchText || ''} />
                      </p>
                      <p style={{ margin: 0, color: 'var(--muted)', maxWidth: '62ch' }}>
                        Cette phrase circule comme hadith mais ne figure dans aucun des recueils de référence.
                      </p>
                      <dl className="judges">
                        {(r.fabricatedJudges ?? []).map((j) => (
                          <div key={j.name}>
                            <dt>{j.name}</dt>
                            <dd>
                              {j.verdict} — <cite>{j.work}</cite>
                            </dd>
                          </div>
                        ))}
                      </dl>
                      <footer className="acts" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', paddingTop: '4px' }}>
                        <button className="btn" onClick={() => handleCopy(r)}>
                          {COPY_ICON}
                          Copier la mise en garde
                        </button>
                        <ExternalCheckLinks r={r} />
                      </footer>
                    </div>
                  </article>
                );
              }

              if (g.items.length > 1) {
                const headId = `concord-${g.key.replace(/[^a-z0-9]/gi, '-')}`;
                return (
                  <section key={g.key} className="card concord" aria-labelledby={headId}>
                    <header className="concord-head pad">
                      <h2 id={headId} className="serif" style={{ margin: 0, fontSize: '22px', fontWeight: 600 }}>
                        {r.bookTitle} n° {r.requestedNumber} : {g.items.length} hadiths possibles
                      </h2>
                      <p style={{ margin: 0, color: 'var(--muted)', maxWidth: '64ch' }}>
                        Ce numéro ne désigne pas le même hadith selon l’édition. Repérez l’édition citée par votre source, puis ouvrez la ligne correspondante.
                      </p>
                    </header>
                    <ul className="concord-list">
                      {g.items.map((it) => {
                        const k = rowKey(it);
                        const open = openRows.has(k);
                        const viaAr = it.matchedBy === 'arabicnumber';
                        const bodyId = `row-${k.replace(/[^a-z0-9]/gi, '-')}`;
                        return (
                          <li key={k}>
                            <button className="concord-row" aria-expanded={open} aria-controls={bodyId} onClick={() => toggleRow(k)}>
                              <span className="concord-ed">
                                <small>{viaAr ? 'Fuad ‘Abd al-Baqi · numérotation arabe' : 'Darussalam · Sunnah.com · numérotation internationale'}</small>
                                <span className={`concord-num ${viaAr ? 'via-ar' : ''}`}>n° {viaAr ? String(it.arabicNumber) : it.hadithNumber}</span>
                                {viaAr && <small>index international n° {it.hadithNumber}</small>}
                              </span>
                              <span className="concord-inc">
                                <span><Bidi text={incipit(it)} /></span>
                                {it.chapterTitle && <small>Livre : {it.chapterTitle}</small>}
                              </span>
                              <svg className="concord-chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M6 9l6 6 6-6" />
                              </svg>
                            </button>
                            {open && (
                              <div id={bodyId} className="concord-body pad">
                                {renderHadith(it)}
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              }

              return (
                <article key={g.key} className="card pad" style={{ padding: '28px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  {renderHadith(r)}
                </article>
              );
            })}
          </div>
        </main>
      )}

      {tab === 'lib' && !currentBook && (
        <main className="pg" style={{ maxWidth: '1200px', margin: '0 auto', padding: '48px 24px 96px', display: 'flex', flexDirection: 'column', gap: '32px' }}>
          <header style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxWidth: '720px' }}>
            <h1 className="serif h1" style={{ margin: 0, fontSize: '40px', lineHeight: 1.15, fontWeight: 500, letterSpacing: '-0.02em' }}>
              <span className="d-only">Les recueils de référence, indexés et annotés.</span>
              <span className="m-only">Recueils</span>
            </h1>
            <p className="d-only" style={{ margin: 0, fontSize: '16px', color: 'var(--muted)' }}>
              Les six livres (Kutub as-Sitta) et les 40 Hadiths an-Nawawi chargés directement depuis votre base locale.
            </p>
          </header>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '16px' }}>
            {books.map((b) => (
              <button key={b.key} className="book" onClick={() => openBookFromGrid(b)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px', width: '100%' }}>
                  <span style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--gold)' }}>
                    {b.tag}
                  </span>
                  <span className="ar" lang="ar" dir="rtl" style={{ fontSize: '24px', lineHeight: 1.3 }}>
                    {b.ar}
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span className="serif" style={{ fontSize: '22px', fontWeight: 600, letterSpacing: '-0.01em' }}>
                    {b.name}
                  </span>
                  <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{b.author}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', paddingTop: '10px', borderTop: '1px solid var(--border)', width: '100%' }}>
                  <span className="serif" style={{ fontSize: '26px', fontWeight: 600 }}>
                    {b.count.toLocaleString('fr-FR')}
                  </span>
                  <span style={{ fontSize: '13px', color: 'var(--muted)' }}>hadiths</span>
                </div>
                <div className="d-only" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {b.editions.map((e) => (
                    <span key={e} style={{ fontSize: '12px', padding: '3px 8px', borderRadius: '6px', background: 'var(--subtle)', color: 'var(--muted)' }}>
                      {e}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>
        </main>
      )}

      {tab === 'lib' && currentBook && (
        <main className="pg" style={{ maxWidth: '1200px', margin: '0 auto', padding: '28px 24px 96px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '16px', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
              <button className="btn" onClick={() => { setLibCol(null); setHlNum(null); }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M10.804 4.44a1.5 1.5 0 1 1 2.12 2.12l-3.878 3.878 8.445-.413L18 10c.53-.027 1.04.162 1.415.537S20 11.443 20 12a2.07 2.07 0 0 1-.585 1.463A1.85 1.85 0 0 1 18 14l-.509-.025q-4.08-.201-8.16-.4l3.594 3.592a1.5 1.5 0 0 1-2.121 2.121l-6.365-6.363a1.5 1.5 0 0 1 0-2.122z" />
                </svg>
                Recueils
              </button>
              <h1 className="serif h1s" style={{ margin: 0, fontSize: '32px', fontWeight: 600, letterSpacing: '-0.01em' }}>
                {currentBook.name}
              </h1>
              <span className="ar" lang="ar" dir="rtl" style={{ fontSize: '24px', color: 'var(--gold)' }}>
                {currentBook.ar}
              </span>
            </div>
            <span style={{ fontSize: '13px', color: 'var(--muted)' }}>
              {currentBook.count.toLocaleString('fr-FR')} hadiths<span className="d-only"> · {currentBook.author}</span>
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '24px', alignItems: 'flex-start' }}>
            <aside className="chaps" style={{ flex: '1 1 240px', maxWidth: '300px', maxHeight: '72vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '4px' }} aria-label="Chapitres">
              <p className="chaps-t" style={{ margin: '0 0 6px 12px', fontSize: '12px', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--faint)' }}>
                Chapitres (Kitab)
              </p>
              {currentBook.chapters.map((c) => (
                <button
                  key={c.id}
                  className={`chap ${libChap === c.id ? 'on' : ''}`}
                  onClick={() => loadBookChapter(currentBook.key, c.id, null)}
                >
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                    <span>
                      {c.id > 0 ? `${c.id}. ` : ''}{c.name}
                    </span>
                    {c.ar && (
                      <span className="ar" lang="ar" dir="rtl" style={{ fontSize: '15px', opacity: 0.8, textAlign: 'left' }}>
                        {c.ar}
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </aside>

            <section style={{ flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="card searchbox" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ position: 'relative' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ position: 'absolute', left: '14px', top: '13px', color: 'var(--faint)' }}>
                    <path
                      fillRule="evenodd"
                      d="M10 3a7 7 0 0 1 5.573 11.232l4.078 3.548c1.28 1.114.492 3.22-1.205 3.22a1.84 1.84 0 0 1-1.43-.685l-3.453-4.29A7 7 0 1 1 10 3m0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8"
                      clipRule="evenodd"
                    />
                  </svg>
                  <input
                    id="libsearch"
                    className="field"
                    type="search"
                    value={libQuery}
                    onChange={(e) => setLibQuery(e.target.value)}
                    onFocus={scrollSearchIntoView}
                    placeholder="Filtrer les hadiths chargés (mot-clé ou numéro)…"
                    style={{ height: '44px', padding: '0 14px 0 42px', fontSize: '15px' }}
                  />
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  <span className="d-only" style={{ fontSize: '13px', color: 'var(--faint)', marginRight: '4px' }}>Authenticité</span>
                  {(
                    [
                      ['all', 'Tous'],
                      ['sahih', 'Sahih uniquement'],
                      ['sh', 'Sahih & Hasan'],
                      ['nodaif', 'Masquer les Da‘if'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      className={`pill ${libFilter === id ? 'on' : ''}`}
                      onClick={() => setLibFilter(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <p role="status" style={{ margin: 0, fontSize: '14px', color: 'var(--muted)' }}>
                {libLoading
                  ? 'Chargement du chapitre…'
                  : libFiltering
                    ? `${filteredLibItems.length} ${plural(filteredLibItems.length, 'correspondance', 'correspondances')} parmi les ${libItems.length} hadiths chargés (sur ${libTotal})`
                    : libItems.length === 0
                      ? 'Aucun hadith dans ce chapitre.'
                      : `Hadiths ${libOffset + 1} à ${libOffset + libItems.length} sur ${libTotal} dans ce chapitre`}
              </p>

              {!libLoading && libOffset > 0 && (
                <button className="btn loadmore" disabled={libMore !== null} onClick={() => loadMoreLib('prev')}>
                  {libMore === 'prev' ? 'Chargement…' : `Charger les ${Math.min(LIB_PAGE, libOffset)} hadiths précédents`}
                </button>
              )}

              {!libLoading &&
                filteredLibItems.map((h) => {
                  return (
                    <article
                      key={h.hadithNumber}
                      data-hnum={h.hadithNumber}
                      tabIndex={hlNum === h.hadithNumber ? -1 : undefined}
                      className={`card pad ${hlNum === h.hadithNumber ? 'hl' : ''}`}
                      style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}
                    >
                      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', flexWrap: 'wrap' }}>
                          <span className="serif" style={{ fontSize: '20px', fontWeight: 600 }}>
                            n° {h.hadithNumber}
                          </span>
                          {h.hadithInChapter && (
                            <span className="d-only" style={{ fontSize: '14px', color: 'var(--muted)' }}>
                              Hadith {h.hadithInChapter} du chapitre
                            </span>
                          )}
                        </div>
                        <Verdict r={h} compact />
                      </header>

                      <ArabicText r={h} size={26} lineHeight={2} />

                      <p className="serif frtxt" style={{ margin: 0, fontSize: '17px', lineHeight: 1.7, borderTop: '1px solid var(--border)', paddingTop: '14px' }}>
                        {h.frenchText || h.englishText}
                      </p>

                      <div className="acts" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button className="btn" onClick={() => handleCopy(h)}>
                          Copier
                        </button>
                        <button className="btn" onClick={() => setCmpItem(h)}>
                          Éditions
                        </button>
                        <ExternalCheckLinks r={h} />
                      </div>
                    </article>
                  );
                })}

              {!libLoading && libOffset + libItems.length < libTotal && (
                <button className="btn loadmore" disabled={libMore !== null} onClick={() => loadMoreLib('next')}>
                  {libMore === 'next'
                    ? 'Chargement…'
                    : `Charger la suite · ${libTotal - libOffset - libItems.length} ${plural(libTotal - libOffset - libItems.length, 'hadith restant', 'hadiths restants')}`}
                </button>
              )}
            </section>
          </div>
        </main>
      )}

      {tab === 'hist' && (
        <main className="pg" style={{ maxWidth: '920px', margin: '0 auto', padding: '48px 24px 96px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '16px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <h1 className="serif h1" style={{ margin: 0, fontSize: '40px', fontWeight: 500, letterSpacing: '-0.02em' }}>
                <span className="d-only">Vos dernières vérifications</span>
                <span className="m-only">Historique</span>
              </h1>
            </div>
            <span style={{ fontSize: '14px', color: 'var(--muted)' }}>
              {history.length} vérifications<span className="d-only"> · {okHistoryCount} entièrement confirmées</span>
            </span>
          </header>

          {history.length === 0 ? (
            <div className="card" style={{ padding: '32px', textAlign: 'center', color: 'var(--muted)' }}>
              Aucune vérification enregistrée pour le moment.
            </div>
          ) : (
            <div className="card" style={{ overflow: 'hidden' }}>
              {history.map((h) => {
                const miss = h.total - h.found - h.fake;
                let stCls = 'st-ok';
                let stLabel = `${h.found}/${h.total} ${plural(h.total, 'référence confirmée', 'références confirmées')}`;
                if (!h.total) {
                  stCls = 'st-none';
                  stLabel = 'Aucune référence détectée';
                } else if (h.fake > 0) {
                  stCls = 'st-bad';
                  stLabel = 'Hadith inventé (Mawdu‘) détecté';
                } else if (miss > 0) {
                  stCls = 'st-warn';
                  stLabel = `${miss} ${plural(miss, 'référence introuvable', 'références introuvables')}`;
                } else if (h.ambiguous) {
                  stCls = 'st-none';
                  stLabel = `${h.ambiguous} ${plural(h.ambiguous, 'référence ambiguë', 'références ambiguës')} selon l’édition`;
                }

                return (
                  <div
                    key={h.id}
                    className="row"
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '16px',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '18px 22px',
                      borderBottom: '1px solid var(--border)',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: '1 1 380px', minWidth: 0 }}>
                      <span style={{ fontSize: '12px', color: 'var(--faint)' }}>{h.date}</span>
                      <span style={{ fontSize: '15px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {h.query}
                      </span>
                    </div>
                    <div className="histacts" style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                      <span className={`st ${stCls}`}>{stLabel}</span>
                      <button className="btn" onClick={() => runVerify(h.query, false)}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                          <path d="M6 14.77V9.23c0-3.578 0-5.367 1.126-5.914s2.532.558 5.345 2.769l2.525 1.983c2.305 1.811 3.457 2.717 3.457 3.932s-1.152 2.12-3.457 3.932l-2.525 1.983c-2.813 2.21-4.22 3.316-5.345 2.769S6 18.348 6 14.77" />
                        </svg>
                        Relancer
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      )}

      {cmpItem && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 40, background: 'var(--overlay)', display: 'flex', justifyContent: 'flex-end' }}>
          <button aria-label="Fermer" onClick={() => setCmpItem(null)} style={{ position: 'absolute', inset: 0, cursor: 'default' }} />
          <aside
            className="drawer drawer-p"
            role="dialog"
            aria-modal="true"
            aria-label="Comparer les éditions"
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: '480px',
              height: '100%',
              overflowY: 'auto',
              background: 'var(--card)',
              borderLeft: '1px solid var(--border)',
              padding: '28px',
              display: 'flex',
              flexDirection: 'column',
              gap: '20px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0 }}>
                <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Comparer les éditions</span>
                <span className="serif cmptitle" style={{ fontSize: '24px', fontWeight: 600 }}>
                  {cmpItem.bookTitle} · n° {cmpItem.hadithNumber}
                </span>
                {cmpItem.chapterTitle && <span style={{ fontSize: '14px', color: 'var(--muted)' }}>{cmpItem.chapterTitle}</span>}
              </div>
              <button className="iconbtn" aria-label="Fermer" onClick={() => setCmpItem(null)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M17.958 3.958c.53 0 1.059.23 1.456.628.397.397.628.926.628 1.456s-.23 1.02-.628 1.372l-.317.282L14.253 12l4.844 4.304.317.282c.397.353.628.841.628 1.372 0 .53-.23 1.059-.628 1.456-.397.397-.926.628-1.456.628s-1.02-.23-1.372-.628l-.282-.317L12 14.253l-4.304 4.844-.282.317a1.82 1.82 0 0 1-1.372.628c-.53 0-1.059-.23-1.456-.628-.398-.397-.628-.926-.628-1.456s.23-1.02.628-1.372l.317-.282L9.746 12 4.903 7.696l-.317-.282a1.82 1.82 0 0 1-.628-1.372c0-.53.23-1.059.628-1.456.397-.398.926-.628 1.456-.628s1.02.23 1.372.628l.282.317L12 9.746l4.304-4.843.282-.317a1.82 1.82 0 0 1 1.372-.628" />
                </svg>
              </button>
            </div>

            <p style={{ margin: 0, fontSize: '14px', color: 'var(--muted)' }}>
              Un même hadith porte souvent des numéros différents selon l’édition. Citez toujours l’édition utilisée.
            </p>

            <div style={{ border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden' }}>
              {[
                { ed: 'Index international (Darussalam / Sunnah.com)', num: String(cmpItem.hadithNumber ?? '—'), same: true },
                {
                  ed: 'Numérotation arabe (Fuad ‘Abd al-Baqi)',
                  num: String(cmpItem.arabicNumber ?? cmpItem.hadithNumber ?? '—'),
                  same: cmpItem.arabicNumber === undefined || Number(cmpItem.arabicNumber) === cmpItem.hadithNumber,
                },
                {
                  ed: 'Référence interne (Livre / Hadith)',
                  num: cmpItem.chapterNumber ? `Livre ${cmpItem.chapterNumber}, Hadith ${cmpItem.hadithInChapter}` : '—',
                  same: false,
                },
              ].map((row, idx) => (
                <div
                  key={idx}
                  className="cmprow"
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '14px 16px',
                    borderBottom: '1px solid var(--border)',
                  }}
                >
                  <span style={{ fontSize: '14px' }}>{row.ed}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '15px', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{row.num}</span>
                    <span className={`gs ${row.same ? 'g-sahih' : 'g-daif'}`}>{row.same ? 'Identique' : 'Spécifique'}</span>
                  </span>
                </div>
              ))}
            </div>

            <button className="btn" onClick={() => handleCopy(cmpItem)} style={{ alignSelf: 'flex-start' }}>
              Copier la citation vérifiée
            </button>
          </aside>
        </div>
      )}

      {toastMsg && (
        <div
          className="toast"
          role={toastMsg.kind === 'error' ? 'alert' : 'status'}
          style={{
            position: 'fixed',
            left: '50%',
            bottom: '28px',
            maxWidth: 'calc(100vw - 32px)',
            transform: 'translateX(-50%)',
            zIndex: 60,
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 18px',
            borderRadius: '10px',
            background: 'var(--tip-bg)',
            color: 'var(--tip-fg)',
            fontSize: '14px',
            fontWeight: 500,
            boxShadow: '0 12px 32px -12px rgba(0,0,0,.4)',
          }}
        >
          <GradeIcon cat={toastMsg.kind === 'error' ? 'daif' : 'sahih'} size={16} />
          {toastMsg.text}
        </div>
      )}
    </div>
  );
}