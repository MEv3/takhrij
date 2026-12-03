# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Étudiants et chercheurs francophones en sciences islamiques : étudiants en cursus, enseignants, auteurs de mémoires, conférenciers, rédacteurs.

Deux situations dominent (confirmées) :

- **Vérifier avant de citer.** L'utilisateur prépare un mémoire, un cours, une conférence ou un article et doit contrôler une référence (« Muslim 738 ») ou un passage avant de l'employer.
- **Démentir un partage.** L'utilisateur a reçu un hadith sur les réseaux ou par message et veut savoir s'il figure dans un recueil, avec quel jugement, ou s'il est inventé (ex. « Cherchez la science jusqu'en Chine »).

Le travail à accomplir : obtenir en quelques secondes la source exacte et le jugement attribué, puis pouvoir le citer proprement.

## Product Purpose

Takhrij fait le *takhrij* d'un hadith : retrouver où il est rapporté et ce qu'en disent les savants. On colle une ou plusieurs références, ou un texte entier ; l'app détecte chaque référence, la retrouve dans les recueils, et affiche le texte arabe, la traduction, la source et le jugement.

Succès : l'utilisateur repart avec une citation vérifiée qu'il peut copier telle quelle, ou avec la certitude qu'un texte ne doit pas être attribué au Prophète ﷺ.

## Positioning

Un vérificateur francophone qui lit des références telles que les gens les écrivent (« Bukhari 998 · Muslim 751 », texte collé en vrac) et qui rend explicite le piège des numérotations : il indique si un hadith a été trouvé via la numérotation internationale (Darussalam / Sunnah.com) ou via la numérotation arabe (Fuad ‘Abd al-Baqi), et signale quand un même numéro renvoie à plusieurs hadiths selon l'édition.

## Operating Context

- Usage surtout mobile (iPhone / Safari) pour démentir un partage, et desktop pour préparer un travail écrit.
- Saisie : coller une référence, plusieurs références ou un paragraphe ; ou partir d'un exemple.
- Après vérification : copier la citation vérifiée, comparer les éditions, ouvrir le hadith dans son livre, contre-vérifier sur Sunnah.com ou Dorar.net.
- Bibliothèque : lecture d'un recueil chapitre par chapitre, arabe et traduction.
- Historique local des vérifications (stocké dans le navigateur, `localStorage`).

## Capabilities and Constraints

- **Recueils couverts :** Sahih al-Bukhari, Sahih Muslim, Sunan Abi Dawud, Jami‘ at-Tirmidhi, Sunan an-Nasa'i, Sunan Ibn Majah, les 40 hadiths de an-Nawawi.
- **Données :** fichiers JSON locaux par recueil et par langue (`data/hadiths/ara-*.json`, `eng-*.json`, `fra-*.json`). Traduction française quand elle existe, sinon texte anglais officiel signalé comme tel.
- **Jugements :** quatre catégories, Sahih, Hasan, Da‘if, Mawdu‘, chacune attribuée au savant qui l'a prononcée (ex. Al-Albani).
- **Numérotations :** internationale (`hadithnumber`) et arabe (`arabicnumber`, parfois décimale comme « 738.01 »). Les deux sont affichées quand elles diffèrent.
- **Phrases connues comme inventées :** affichées comme « Hadith non attesté », hors recueils de référence.
- **Terminologie :** takhrij, matn (texte), isnad (chaîne de transmission), recueil, édition, numérotation, jugement. Les termes arabes translittérés gardent leurs signes (‘, ’).
- **Stack existante :** Next.js 16 (App Router), React 19, déploiement Vercel.
- **Non décidé :** couverture d'autres recueils, comptes utilisateurs, synchronisation de l'historique.

## Brand Commitments

- Nom : **Takhrij**, avec son équivalent arabe **تخريج** dans le logo.
- Ton : sobre, académique, précis. Phrases courtes. Aucune formule promotionnelle.
- Le français est la langue de l'interface ; l'arabe est la langue du texte source.
- Esthétique imposée par le porteur du projet : édition classique, papier ivoire, vert profond, or, arabe en Amiri très lisible, mode sombre (détail dans DESIGN.md).

## Evidence on Hand

- Corpus réel des sept recueils dans `data/hadiths/`.
- Exemples réels utilisés dans l'interface : « Tirmidhi 471 · Abi Dawud 1351 · Ibn Majah 1195 », « Bukhari 998 · Muslim 751 », « Muslim 738 ».
- Aucun témoignage, aucune statistique d'usage, aucun partenariat institutionnel : ne pas en inventer.

## Product Principles

1. **Toujours la source exacte.** Chaque résultat affiche recueil, numéro, numérotation utilisée, édition et chapitre. Un résultat sans source vérifiable n'est pas affiché comme hadith.
2. **Ne jamais juger soi-même.** Takhrij rapporte le jugement d'un savant nommé ; il ne prononce jamais d'authenticité de lui-même.
3. **Dire l'ambiguïté.** Quand un numéro renvoie à plusieurs hadiths selon l'édition, l'app le dit au lieu de choisir en silence.
4. **Citer sans retoucher.** La citation copiée reprend le texte, la source et le jugement tels qu'affichés.
5. **L'essentiel d'abord.** Sur mobile, seulement ce qu'il faut pour comprendre vite et agir.

## Accessibility & Inclusion

- Texte arabe en très grande taille et interligne généreux ; `lang="ar"` et `dir="rtl"` sur chaque bloc arabe.
- Zones tactiles d'au moins 44 px sur mobile ; champs de saisie à 16 px minimum (pas de zoom automatique iOS).
- Mode clair et mode sombre, contrastes lisibles dans les deux.
