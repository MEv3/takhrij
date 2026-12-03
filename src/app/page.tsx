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

interface AmbiguousRef {
  bookKey: string;
  bookShort: string;
  requestedNumber: number;
  count: number;
  hadithNumbers: number[];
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

const EXTERNAL_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
  </svg>
);

/** Boutons de contre-vérification externe (Sunnah.com, Dorar.net), ouverts dans un nouvel onglet. */
function ExternalCheckLinks({ r }: { r: VerifiedResult }) {
  const sunnah = getSunnahUrl(r.bookKey, r.hadithNumber);
  const dorar = getDorarUrl(r.arabicText);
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
  const [ambiguous, setAmbiguous] = useState<AmbiguousRef[]>([]);

  const [books, setBooks] = useState<LibraryBookInfo[]>([]);
  const [libCol, setLibCol] = useState<string | null>(null);
  const [libChap, setLibChap] = useState<number | null>(null);
  const [libItems, setLibItems] = useState<VerifiedResult[]>([]);
  const [libLoading, setLibLoading] = useState(false);
  const [libQuery, setLibQuery] = useState('');
  const [libFilter, setLibFilter] = useState<'all' | 'sahih' | 'sh' | 'nodaif'>('all');
  const [hlNum, setHlNum] = useState<number | null>(null);

  const [cmpItem, setCmpItem] = useState<VerifiedResult | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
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

  function goTab(next: 'verif' | 'lib' | 'hist') {
    if (next === 'lib') setLibCol(null);
    setTab(next);
    setMenuOpen(false);
    window.scrollTo({ top: 0 });
  }

  function showToast(msg: string) {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToastMsg(msg);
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
      showToast('Collez une référence ou un texte à vérifier');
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
      let list: VerifiedResult[] = data.results || [];

      if (/chine/i.test(q) && !list.some((r) => r.isFabricatedPhrase)) {
        list = [
          ...list,
          {
            queryRaw: 'Phrase « Chine »',
            bookKey: 'hors',
            bookTitle: 'Hadith non attesté',
            bookShort: 'Phrase « Chine »',
            bookArabic: 'لا أصل له',
            requestedNumber: '—',
            found: true,
            chapterTitle: 'Hors des recueils de référence',
            arabicText: 'اطْلُبُوا الْعِلْمَ وَلَوْ بِالصِّينِ',
            frenchText:
              '« Recherchez la science, fût-ce en Chine. » Cette phrase circule comme hadith mais ne figure dans aucun des recueils authentiques ; ne la citez pas comme parole du Prophète ﷺ.',
            gradeCategory: 'mawdu',
            judgeName: 'Ibn al-Jawzi · Al-Albani (batil)',
            isFabricatedPhrase: true,
          },
        ];
      }

      setResults(list);
      setSearchMode(data.mode || 'references');
      setAmbiguous(Array.isArray(data.ambiguous) ? data.ambiguous : []);

      if (saveToHistory) {
        const foundCount = list.filter((r) => r.found && r.gradeCategory !== 'mawdu').length;
        const fakeCount = list.filter((r) => r.gradeCategory === 'mawdu').length;
        const entry: HistoryEntry = {
          id: Date.now(),
          date: fmtNow(),
          query: q,
          total: list.length,
          found: foundCount,
          fake: fakeCount,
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
      showToast('Erreur de connexion au moteur local');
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

  function handleCopy(h: VerifiedResult) {
    const text = formatCitation(h);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => showToast('Citation vérifiée copiée dans le presse-papier'))
        .catch(() => showToast('Impossible de copier automatiquement'));
    }
  }

  async function loadBookChapter(bookKey: string, chapterId: number, highlightHadithNum: number | null = null) {
    setLibCol(bookKey);
    setLibChap(chapterId);
    setLibQuery('');
    setLibFilter('all');
    setHlNum(highlightHadithNum);
    setLibLoading(true);
    try {
      const res = await fetch(`/api/library?book=${encodeURIComponent(bookKey)}&chapter=${chapterId}`);
      const data = await res.json();
      setLibItems(data.hadiths || []);
    } catch {
      setLibItems([]);
    } finally {
      setLibLoading(false);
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

  const nFound = results.filter((r) => r.found && r.gradeCategory !== 'mawdu').length;
  const nMiss = results.filter((r) => !r.found).length;
  const nFake = results.filter((r) => r.gradeCategory === 'mawdu').length;

  let summaryLabel = `${nFound}/${results.length} confirmée${nFound > 1 ? 's' : ''}`;
  if (nMiss) summaryLabel += ` · ${nMiss} introuvable${nMiss > 1 ? 's' : ''}`;
  if (nFake) summaryLabel += ` · ${nFake} inventé${nFake > 1 ? 's' : ''}`;

  const currentBook = books.find((b) => b.key === libCol) || null;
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
            <p className="d-only" style={{ margin: 0, fontSize: '13px', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--gold)' }}>
              Vérification multi-sources
            </p>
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
                    setAmbiguous([]);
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
              aria-live="polite"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '10px',
                alignItems: 'center',
                padding: '14px 16px',
                borderRadius: '12px',
                background: 'var(--subtle)',
                border: '1px solid var(--border)',
              }}
            >
              <strong style={{ fontSize: '14px' }}>
                {searchMode === 'keywords'
                  ? `${results.length} résultat${results.length > 1 ? 's' : ''} par mots-clés`
                  : `${results.length} source${results.length > 1 ? 's' : ''} détectée${results.length > 1 ? 's' : ''}`}
              </strong>
              <span className="d-only" style={{ color: 'var(--faint)' }}>·</span>
              {results.map((r, i) => {
                const detCls = r.found ? (r.gradeCategory === 'mawdu' ? 'fake' : 'ok') : 'bad';
                return (
                  <span key={i} className={`det d-only ${detCls}`}>
                    {r.isFabricatedPhrase
                      ? r.bookShort
                      : `${r.bookShort} #${r.requestedNumber}${
                          r.found && r.hadithNumber !== undefined && r.hadithNumber !== r.requestedNumber ? ` → n° ${r.hadithNumber}` : ''
                        }`}
                  </span>
                );
              })}
              <span className="sumlbl" style={{ marginLeft: 'auto', fontSize: '13px', color: 'var(--muted)' }}>{summaryLabel}</span>
              {ambiguous.length > 0 && (
                <p
                  role="note"
                  style={{
                    flexBasis: '100%',
                    margin: '4px 0 0',
                    display: 'flex',
                    gap: '8px',
                    alignItems: 'flex-start',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'var(--hasan-bg)',
                    color: 'var(--hasan)',
                    fontSize: '13px',
                    lineHeight: 1.5,
                  }}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ flex: 'none', marginTop: '2px' }}>
                    <path
                      fillRule="evenodd"
                      d="M12 3c1.483 0 2.748.073 3.805.179 2.723.274 4.743 2.293 5.017 5.015C20.928 9.251 21 10.517 21 12s-.072 2.748-.178 3.805c-.274 2.723-2.294 4.743-5.017 5.016a38 38 0 0 1-3.805.18c-1.483 0-2.749-.073-3.805-.18-2.723-.274-4.742-2.293-5.016-5.016A38 38 0 0 1 3 12c0-1.483.073-2.749.179-3.806.274-2.722 2.293-4.741 5.016-5.015A38 38 0 0 1 12 3m0 8a1 1 0 0 0-1 1v5a1 1 0 1 0 2 0v-5a1 1 0 0 0-1-1m0-4a1 1 0 1 0 0 2 1 1 0 0 0 0-2"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span className="m-only">
                    {ambiguous.map((a) => `${a.bookShort} n° ${a.requestedNumber} : ${a.count} hadiths selon l’édition.`).join(' ')} Vérifiez l’édition citée.
                  </span>
                  <span className="d-only">
                    {ambiguous.map((a, i) => (
                      <span key={`${a.bookKey}-${a.requestedNumber}`}>
                        {i > 0 && ' '}
                        <strong>
                          {a.bookShort} n° {a.requestedNumber}
                        </strong>{' '}
                        renvoie {a.count} hadiths différents selon l’édition (n° {a.hadithNumbers.join(', ')} en index international).
                      </span>
                    ))}{' '}
                    L’index international (Darussalam / Sunnah.com) et la numérotation arabe (Fuad ‘Abd al-Baqi) ne coïncident pas : vérifiez l’édition citée.
                  </span>
                </p>
              )}
            </section>
          )}

          {ranQuery && results.length === 0 && !loading && (
            <div className="card" style={{ padding: '28px', textAlign: 'center', color: 'var(--muted)' }}>
              Aucune référence détectée. Indiquez un recueil suivi d’un numéro, par exemple « Sahih Muslim (n° 738) ».
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {results.map((r, idx) => {
              if (!r.found) {
                return (
                  <article
                    key={idx}
                    className="card pad"
                    style={{ padding: '24px 28px', display: 'flex', gap: '16px', alignItems: 'flex-start', borderStyle: 'dashed' }}
                  >
                    <span
                      style={{
                        flex: 'none',
                        display: 'inline-flex',
                        width: '40px',
                        height: '40px',
                        borderRadius: '10px',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: 'var(--daif-bg)',
                        color: 'var(--daif)',
                      }}
                    >
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path
                          fillRule="evenodd"
                          d="M10.946 3.121a2.5 2.5 0 0 1 2.108 0c.768.357 1.342 1.453 2.49 3.644l4.388 8.378c1.013 1.934 1.52 2.902 1.414 3.69a2.5 2.5 0 0 1-1.033 1.707c-.649.46-1.74.46-3.924.46H7.611c-2.183 0-3.275 0-3.924-.46a2.5 2.5 0 0 1-1.033-1.707c-.106-.788.401-1.756 1.414-3.69l4.389-8.378c1.147-2.191 1.721-3.287 2.489-3.644M12 15.869a1.566 1.566 0 1 0 0 3.132 1.566 1.566 0 0 0 0-3.132M12 7a1.968 1.968 0 0 0-1.893 2.509l1.227 4.295a.693.693 0 0 0 1.33 0l1.227-4.295A1.967 1.967 0 0 0 12.001 7"
                          clipRule="evenodd"
                        />
                      </svg>
                    </span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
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
                            <button
                              key={num}
                              className="btn"
                              style={{ minHeight: '32px', padding: '0 10px', fontSize: '13px' }}
                              onClick={() => runVerify(`${r.bookTitle} ${num}`)}
                            >
                              n° {num}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </article>
                );
              }

              const gInfo = GRADE_INFO[r.gradeCategory];
              const edBadgeText = numberingBadge(r, searchMode);
              const viaArabic = r.matchedBy === 'arabicnumber' && searchMode !== 'keywords';

              return (
                <article key={idx} className="card pad" style={{ padding: '28px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0, flex: '1 1 320px' }}>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap' }}>
                        <h2 className="serif h2" style={{ margin: 0, fontSize: '26px', fontWeight: 600, letterSpacing: '-0.01em' }}>
                          {r.bookTitle}
                        </h2>
                        <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--gold)' }}>
                          n° {r.hadithNumber ?? r.requestedNumber}
                        </span>
                      </div>

                      {r.chapterTitle && (
                        <p style={{ margin: 0, fontSize: '14px', color: 'var(--muted)' }}>
                          Livre : {r.chapterTitle}
                        </p>
                      )}

                      {!r.isFabricatedPhrase && (
                        <span
                          className="numbadge"
                          style={{
                            alignSelf: 'flex-start',
                            maxWidth: '100%',
                            marginTop: '4px',
                            fontSize: '12px',
                            fontWeight: 500,
                            padding: '4px 10px',
                            borderRadius: '6px',
                            border: viaArabic ? '1px solid var(--gold)' : '1px dashed var(--border)',
                            color: viaArabic ? 'var(--gold)' : 'var(--muted)',
                          }}
                        >
                          <span className="d-only">
                            {edBadgeText}
                            {(r.matchCount ?? 1) > 1 && searchMode !== 'keywords' && ` · ${r.matchCount} correspondances pour n° ${r.requestedNumber}`}
                          </span>
                          <span className="m-only">{numberingBadgeShort(r, searchMode)}</span>
                        </span>
                      )}
                    </div>

                    <span className="tipwrap">
                      <button className={`g g-${r.gradeCategory}`} aria-label={`Authenticité : ${gInfo.label}`}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                          <path d="M18.953 3.992a2.05 2.05 0 0 1 1.496.447c.428.342.705.834.764 1.36a1.9 1.9 0 0 1-.451 1.45l-.5.585-8.991 10.519-.5.585c-.251.292-.614.474-1.003.511a1.5 1.5 0 0 1-.745-.118 1.4 1.4 0 0 1-.484-.27l-.258-.222-4.637-4.002-.258-.223a1.79 1.79 0 0 1-.639-1.362c0-.53.236-1.063.639-1.466s.936-.638 1.466-.637c.53-.001 1.015.234 1.362.637l.223.258 3.077 3.566 7.664-10.244.46-.615a1.9 1.9 0 0 1 1.315-.759" />
                        </svg>
                        {gInfo.label} ({gInfo.fr}){' '}
                        <span className="d-only" style={{ fontWeight: 500, opacity: 0.85 }}>— Jugement : {r.judgeName}</span>
                      </button>
                      <span className="tip" role="tooltip">
                        <strong>
                          {gInfo.label} — {gInfo.fr}.
                        </strong>{' '}
                        {gInfo.tip}
                      </span>
                    </span>
                  </header>

                  {r.arabicText && (
                    <p className="ar arbig" lang="ar" dir="rtl" style={{ margin: 0, fontSize: '30px', lineHeight: 2.05, textAlign: 'right', padding: '8px 0 4px' }}>
                      {r.arabicText}
                    </p>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', borderTop: '1px solid var(--border)', paddingTop: '18px' }}>
                    {r.frenchText ? (
                      <p className="serif frtxt" style={{ margin: 0, fontSize: '19px', lineHeight: 1.7 }}>
                        {r.frenchText}
                      </p>
                    ) : r.englishText ? (
                      <>
                        <span style={{ fontSize: '12px', color: 'var(--gold)', fontWeight: 600 }}>
                          <span className="d-only">Traduction française non disponible pour ce recueil · Texte anglais officiel :</span>
                          <span className="m-only">Traduction anglaise</span>
                        </span>
                        <p className="serif frtxt" style={{ margin: 0, fontSize: '18px', lineHeight: 1.7 }}>
                          {r.englishText}
                        </p>
                      </>
                    ) : null}
                  </div>

                  <footer className="acts" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', paddingTop: '4px' }}>
                    <button className="btn" onClick={() => handleCopy(r)}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M12 7.828a4 4 0 0 0 4 4c.932 0 1.398 0 1.765.152a2 2 0 0 1 1.083 1.082c.152.368.152.834.152 1.766V15c0 2.828 0 4.243-.879 5.122S15.828 21 13 21h-2c-2.828 0-4.242 0-5.121-.878C5 19.242 5 17.828 5 14.999v-4c0-2.808 0-4.212.674-5.221a4 4 0 0 1 1.103-1.104c.39-.26.837-.42 1.402-.518 1.538-.267 2.307-.401 2.99.09.073.053.165.13.23.193C12 5.028 12 5.961 12 7.828" />
                        <path d="M14 6.365c0-1.004 0-1.506.304-1.636s.666.219 1.39.915l2.792 2.688c.316.304.501.701.507 1.14.003.186-.147.356-.334.356H16l-.204-.011A2 2 0 0 1 14 7.827z" />
                      </svg>
                      <span className="d-only">Copier la citation vérifiée</span>
                      <span className="m-only">Copier</span>
                    </button>

                    {!r.isFabricatedPhrase && (
                      <>
                        <button className="btn" onClick={() => setCmpItem(r)}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M7 13c.552 0 1.036.023 1.454.058 1.364.114 2.374 1.124 2.488 2.488.035.418.058.902.058 1.454s-.023 1.036-.058 1.454c-.114 1.363-1.124 2.374-2.488 2.488C8.036 20.977 7.552 21 7 21s-1.036-.023-1.454-.058c-1.364-.114-2.374-1.125-2.488-2.488A17 17 0 0 1 3 17c0-.552.023-1.036.058-1.454.114-1.364 1.124-2.374 2.488-2.488C5.964 13.023 6.448 13 7 13M17 13c.552 0 1.036.023 1.454.058 1.363.114 2.374 1.124 2.488 2.488.035.418.058.902.058 1.454s-.023 1.036-.058 1.454c-.114 1.363-1.125 2.374-2.488 2.488-.418.035-.902.058-1.454.058s-1.036-.023-1.454-.058c-1.364-.114-2.374-1.125-2.488-2.488A18 18 0 0 1 13 17c0-.552.023-1.036.058-1.454.114-1.364 1.124-2.374 2.488-2.488.418-.035.902-.058 1.454-.058M7 3c.552 0 1.036.023 1.454.058 1.364.114 2.374 1.124 2.488 2.488.035.418.058.902.058 1.454s-.023 1.036-.058 1.454c-.114 1.364-1.124 2.374-2.488 2.488C8.036 10.977 7.552 11 7 11s-1.036-.023-1.454-.058c-1.364-.114-2.374-1.124-2.488-2.488A17 17 0 0 1 3 7c0-.552.023-1.036.058-1.454.114-1.364 1.124-2.374 2.488-2.488C5.964 3.023 6.448 3 7 3M17 3c.552 0 1.036.023 1.454.058 1.363.114 2.374 1.124 2.488 2.488.035.418.058.902.058 1.454s-.023 1.036-.058 1.454c-.114 1.364-1.125 2.374-2.488 2.488-.418.035-.902.058-1.454.058s-1.036-.023-1.454-.058c-1.364-.114-2.374-1.124-2.488-2.488A18 18 0 0 1 13 7c0-.552.023-1.036.058-1.454.114-1.364 1.124-2.374 2.488-2.488C15.964 3.023 16.448 3 17 3" />
                          </svg>
                          <span className="d-only">Comparer les éditions</span>
                          <span className="m-only">Éditions</span>
                        </button>

                        <button className="btn" onClick={() => openInBookFromResult(r)}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path
                              fillRule="evenodd"
                              d="M12 3c1.483 0 2.748.073 3.805.179 2.723.274 4.743 2.293 5.017 5.015C20.928 9.251 21 10.517 21 12s-.072 2.748-.178 3.805c-.274 2.723-2.294 4.743-5.017 5.016a38 38 0 0 1-3.805.18c-1.483 0-2.749-.073-3.805-.18-2.723-.274-4.742-2.293-5.016-5.016A38 38 0 0 1 3 12c0-1.483.073-2.749.179-3.806.274-2.722 2.293-4.741 5.016-5.015A38 38 0 0 1 12 3m-.5 4a1 1 0 1 0 0 2h2.086l-6.793 6.793a1 1 0 1 0 1.414 1.414L15 10.414V13a1 1 0 1 0 2 0V8a1 1 0 0 0-1-1z"
                              clipRule="evenodd"
                            />
                          </svg>
                          <span className="d-only">Ouvrir dans le livre</span>
                          <span className="m-only">Livre</span>
                        </button>
                      </>
                    )}

                    <ExternalCheckLinks r={r} />
                  </footer>
                </article>
              );
            })}
          </div>
        </main>
      )}

      {tab === 'lib' && !currentBook && (
        <main className="pg" style={{ maxWidth: '1200px', margin: '0 auto', padding: '48px 24px 96px', display: 'flex', flexDirection: 'column', gap: '32px' }}>
          <header style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxWidth: '720px' }}>
            <p className="d-only" style={{ margin: 0, fontSize: '13px', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--gold)' }}>
              Bibliothèque vérifiée
            </p>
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
                    placeholder="Filtrer dans ce chapitre (mot-clé ou numéro)…"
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

              <p style={{ margin: 0, fontSize: '13px', color: 'var(--muted)' }}>
                {libLoading
                  ? 'Chargement du chapitre…'
                  : `${filteredLibItems.length} hadith${filteredLibItems.length > 1 ? 's' : ''} affiché${filteredLibItems.length > 1 ? 's' : ''}`}
              </p>

              {!libLoading &&
                filteredLibItems.map((h) => {
                  const gInfo = GRADE_INFO[h.gradeCategory];
                  return (
                    <article
                      key={h.hadithNumber}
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
                        <span className="tipwrap">
                          <button className={`g g-${h.gradeCategory}`}>
                            {gInfo.label} <span className="d-only" style={{ fontWeight: 500, opacity: 0.85 }}>— {h.judgeName}</span>
                          </button>
                          <span className="tip" role="tooltip">
                            <strong>
                              {gInfo.label} — {gInfo.fr}.
                            </strong>{' '}
                            {gInfo.tip}
                          </span>
                        </span>
                      </header>

                      {h.arabicText && (
                        <p className="ar arbig" lang="ar" dir="rtl" style={{ margin: 0, fontSize: '26px', lineHeight: 2, textAlign: 'right' }}>
                          {h.arabicText}
                        </p>
                      )}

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
            </section>
          </div>
        </main>
      )}

      {tab === 'hist' && (
        <main className="pg" style={{ maxWidth: '920px', margin: '0 auto', padding: '48px 24px 96px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '16px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <p className="d-only" style={{ margin: 0, fontSize: '13px', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--gold)' }}>
                Historique
              </p>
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
                let stLabel = `${h.found}/${h.total} source${h.total > 1 ? 's' : ''} confirmée${h.total > 1 ? 's' : ''}`;
                if (!h.total) {
                  stCls = 'st-none';
                  stLabel = 'Aucune référence détectée';
                } else if (h.fake > 0) {
                  stCls = 'st-bad';
                  stLabel = 'Hadith inventé (Mawdu‘) détecté';
                } else if (miss > 0) {
                  stCls = 'st-warn';
                  stLabel = `${miss} source${miss > 1 ? 's' : ''} introuvable${miss > 1 ? 's' : ''}`;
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
                <span style={{ fontSize: '12px', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--gold)' }}>
                  Comparer les éditions
                </span>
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
          role="status"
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
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M18.953 3.992a2.05 2.05 0 0 1 1.496.447c.428.342.705.834.764 1.36a1.9 1.9 0 0 1-.451 1.45l-.5.585-8.991 10.519-.5.585c-.251.292-.614.474-1.003.511a1.5 1.5 0 0 1-.745-.118 1.4 1.4 0 0 1-.484-.27l-.258-.222-4.637-4.002-.258-.223a1.79 1.79 0 0 1-.639-1.362c0-.53.236-1.063.639-1.466s.936-.638 1.466-.637c.53-.001 1.015.234 1.362.637l.223.258 3.077 3.566 7.664-10.244.46-.615a1.9 1.9 0 0 1 1.315-.759" />
          </svg>
          {toastMsg}
        </div>
      )}
    </div>
  );
}