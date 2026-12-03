---
name: Takhrij
description: Vérificateur de hadiths sobre et académique, à la manière d'une édition critique imprimée.
colors:
  ivory-paper: "#FAF9F6"
  leaf-white: "#FFFFFF"
  vellum-shade: "#F3F2EE"
  hairline: "#E5E7EB"
  ink: "#111827"
  ink-muted: "#4B5563"
  ink-faint: "#5F6672"
  scholar-green: "#0F5132"
  scholar-green-wash: "#E8F2EC"
  rubric-gold: "#B45309"
  gilt-logo: "#B8913A"
  logo-ink: "#0E3F2C"
  grade-hasan: "#0F6E75"
  grade-hasan-wash: "#E4F2F3"
  grade-daif: "#B0490A"
  grade-daif-wash: "#FDF0E3"
  grade-mawdu: "#9B2C1F"
  grade-mawdu-wash: "#FBEAE7"
  night-paper: "#121411"
  night-leaf: "#1B1D19"
  night-shade: "#181A16"
  night-hairline: "#2C2F29"
  night-ink: "#EDEFEA"
  night-ink-muted: "#B4B8AF"
  night-green: "#1F7D53"
  night-green-text: "#5CC48C"
  night-gold: "#F0A64A"
typography:
  display:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "40px"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "26px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  arabic:
    fontFamily: "Amiri, 'Noto Naskh Arabic', serif"
    fontSize: "30px"
    fontWeight: 400
    lineHeight: 2.05
  translation:
    fontFamily: "Newsreader, Georgia, serif"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1.7
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0.08em"
  wordmark:
    fontFamily: "'Cormorant Garamond', Georgia, serif"
    fontSize: "18px"
    fontWeight: 600
    letterSpacing: "0.26em"
rounded:
  sm: "8px"
  md: "10px"
  lg: "14px"
  pill: "999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "28px"
  xl: "48px"
  gutter-mobile: "20px"
  gutter-desktop: "24px"
components:
  button-primary:
    backgroundColor: "{colors.scholar-green}"
    textColor: "{colors.leaf-white}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 20px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.leaf-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "0 16px"
    height: "40px"
  button-secondary-hover:
    backgroundColor: "{colors.vellum-shade}"
  chip-example:
    backgroundColor: "{colors.leaf-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
  chip-example-selected:
    backgroundColor: "{colors.scholar-green-wash}"
    textColor: "{colors.ink}"
  card:
    backgroundColor: "{colors.leaf-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "24px"
  field:
    backgroundColor: "{colors.leaf-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
  grade-sahih:
    backgroundColor: "{colors.scholar-green-wash}"
    textColor: "{colors.scholar-green}"
    rounded: "{rounded.pill}"
    padding: "7px 12px"
  grade-hasan:
    backgroundColor: "{colors.grade-hasan-wash}"
    textColor: "{colors.grade-hasan}"
    rounded: "{rounded.pill}"
    padding: "7px 12px"
  grade-daif:
    backgroundColor: "{colors.grade-daif-wash}"
    textColor: "{colors.grade-daif}"
    rounded: "{rounded.pill}"
    padding: "7px 12px"
  grade-mawdu:
    backgroundColor: "{colors.grade-mawdu-wash}"
    textColor: "{colors.grade-mawdu}"
    rounded: "{rounded.pill}"
    padding: "7px 12px"
  nav-tab:
    backgroundColor: "transparent"
    textColor: "{colors.ink-muted}"
    rounded: "{rounded.sm}"
    padding: "0 14px"
    height: "40px"
  nav-tab-active:
    backgroundColor: "{colors.vellum-shade}"
    textColor: "{colors.ink}"
  menu-item-active:
    backgroundColor: "{colors.scholar-green-wash}"
    textColor: "{colors.scholar-green}"
    rounded: "{rounded.md}"
    height: "48px"
---

# Design System: Takhrij

## Overview

**Creative North Star: "L'Édition critique"**

Takhrij se lit comme une édition savante imprimée. Le texte arabe occupe le centre de la page, grand, aéré, composé en Amiri. Autour de lui, l'apparat critique reste discret : recueil, numéro, numérotation utilisée, chapitre, jugement et savant qui l'a prononcé. Le papier est ivoire, l'encre presque noire ; le vert profond et l'or jouent le rôle des rubriques d'un livre ancien, rares et toujours porteurs de sens.

L'interface est un outil de travail, pas une vitrine. Densité modérée, hiérarchie nette, aucune décoration qui ne serve la lecture ou la vérification. L'ambition se voit dans la précision : alignements, interlignes, attribution exacte. Le mode sombre transpose la même page à la lueur d'une lampe : papier presque noir, encre claire, vert et or éclaircis pour rester lisibles.

**Key Characteristics:**
- Texte arabe roi : la plus grande taille de l'écran lui revient, jamais au titre.
- Trois voix typographiques : serif de livre (Newsreader) pour titres et traductions, Amiri pour l'arabe, Inter pour l'interface.
- Couleur rare et sémantique : vert = action et authentique, or = rubrique, teintes de jugement réservées aux badges.
- Surfaces plates sur papier ivoire, filets fins, ombre à peine perceptible.
- Mobile réduit à l'essentiel : un titre, un champ, un bouton, des exemples en colonne.

## Colors

Un papier ivoire, une encre neutre et deux couleurs de rubrique, vert profond et or, complétées par quatre teintes réservées aux jugements.

### Primary
- **Vert des savants** (scholar-green): bouton Vérifier, onglet et entrée de menu actifs, focus des champs, jugement Sahih. C'est la couleur de l'action et de l'authentique.
- **Lavis vert** (scholar-green-wash): fond des éléments sélectionnés (exemple choisi, chapitre actif, badge Sahih, halo de focus).

### Secondary
- **Or de rubrique** (rubric-gold): étiquettes de catégorie des recueils, liens, numéro du hadith à côté du titre, badge de numérotation arabe. Il signale un repère, jamais une action.
- **Or du logo** (gilt-logo) et **encre du logo** (logo-ink): réservés au monogramme et au mot-symbole.

### Tertiary
- **Jugements** : Hasan en bleu-vert (grade-hasan), Da‘if en ocre (grade-daif), Mawdu‘ en brique (grade-mawdu), chacun avec son lavis clair. Ces teintes n'apparaissent que dans les badges de jugement et les statuts de détection.

### Neutral
- **Papier ivoire** (ivory-paper): fond de page.
- **Feuillet blanc** (leaf-white): cartes, champs, boutons secondaires, posés sur le papier.
- **Ombre de vélin** (vellum-shade): survol, onglet actif, zones de repos.
- **Filet** (hairline): bordures de cartes, séparateurs, contours de boutons.
- **Encre** (ink), **encre adoucie** (ink-muted), **encre pâle** (ink-faint): texte principal, texte secondaire, mentions et métadonnées.
- **Mode sombre** : night-paper, night-leaf, night-shade, night-hairline, night-ink, night-ink-muted, avec night-green / night-green-text et night-gold comme rubriques éclaircies.

### Named Rules
**La règle des rubriques.** Vert et or occupent au plus une petite fraction de l'écran. Le vert marque l'action principale et l'authentique ; l'or marque un repère. Jamais l'un à la place de l'autre.

**La règle du jugement réservé.** Les teintes Hasan, Da‘if et Mawdu‘ ne servent qu'à exprimer un jugement. Ne jamais les employer comme décoration, alerte générique ou couleur de marque.

## Typography

**Display Font:** Newsreader (avec Georgia)
**Body Font:** Inter (avec system-ui)
**Arabic Font:** Amiri (avec Noto Naskh Arabic)
**Wordmark:** Cormorant Garamond, petites capitales espacées

**Character:** Un serif de livre sobre et un sans-serif neutre encadrent l'Amiri, qui garde le rôle noble. L'ensemble évoque une page imprimée plutôt qu'une application.

### Hierarchy
- **Display** (600, 40px, 1.15): titre de page (Vérifier, Bibliothèque). 26px sur mobile.
- **Headline** (600, 26px): nom du recueil en tête de carte de résultat.
- **Title** (600, 22px): nom des recueils dans la Bibliothèque.
- **Arabic** (400, 30px, 2.05): texte du hadith dans les résultats ; 26px / 2 dans la Bibliothèque ; 21 à 23px sur mobile. Toujours aligné à droite, `dir="rtl"`.
- **Translation** (400, 18px, 1.7): traduction française ou anglaise, en serif ; 16px sur mobile.
- **Body** (400, 16px, 1.5): texte d'interface, accroches. Mesure limitée à environ 640px.
- **Label** (600, 11 à 12px, 0.06 à 0.08em, capitales): étiquettes de catégorie (cartes des recueils, en-tête des chapitres). Jamais de sur-titre au-dessus d'un titre.

### Named Rules
**La règle de l'arabe roi.** Le bloc arabe est toujours le texte le plus grand de sa carte, avec l'interligne le plus généreux (au moins 1.9). Ne jamais le réduire pour faire tenir la mise en page.

**La règle des trois voix.** Newsreader pour ce qui se lit, Inter pour ce qui se manipule, Amiri pour la source. Pas de quatrième famille hors du mot-symbole.

## Layout

Colonne de lecture centrée : 920px de large pour Vérifier, 1200px pour la Bibliothèque et l'en-tête. Marges de 24px sur desktop ; sur mobile, une gouttière d'au moins 20px qui respecte les zones sûres (`env(safe-area-inset-*)`). Rythme vertical : 28px entre blocs de page, 14 à 16px dans une carte, 8px entre boutons.

Points de rupture à 720px (mobile) et 430px (petits téléphones). Sous 720px : en-tête sur une ligne (logo, bouton thème, menu hamburger), titres raccourcis, exemples en colonne pleine largeur, actions de carte à la largeur de leur libellé avec retour à la ligne. Sur desktop, la Bibliothèque place une colonne de chapitres (240 à 300px) à côté des hadiths. Bas de page dégagé pour les barres du navigateur mobile.

## Elevation & Depth

Système plat. La profondeur vient du contraste entre le papier ivoire et les feuillets blancs, et d'un filet d'un pixel. Une seule ombre, presque imperceptible, détache les cartes en mode clair ; elle disparaît en mode sombre, où seule la différence de teinte sépare les surfaces.

### Shadow Vocabulary
- **Feuillet posé** (`box-shadow: 0 1px 2px rgba(17,24,39,.04), 0 12px 32px -18px rgba(17,24,39,.14)`): cartes et bloc de saisie, mode clair uniquement.
- **Menu déroulant** (`box-shadow: 0 18px 40px -16px rgba(0,0,0,.35)`): panneau du menu mobile, seul élément qui flotte.

### Named Rules
**La règle de la page à plat.** Rien ne se soulève au repos. Une ombre plus marquée n'est permise qu'aux éléments qui flottent réellement au-dessus de la page (menu, info-bulle, notification).

## Shapes

Coins doucement arrondis, du plus petit au plus grand selon la taille de l'objet : 8px pour boutons et onglets, 10px pour champs, exemples et bouton principal, 14px pour cartes et panneaux. Les badges de jugement et de statut sont des pilules complètes. Les bordures sont des filets d'un pixel ; un contour vert de 2px signale le hadith mis en évidence.

## Components

### Buttons
- **Shape:** coins doux (8px), 10px pour le bouton principal.
- **Primary:** fond vert des savants, texte blanc, 44px de haut, graisse 600. Un seul par écran : Vérifier.
- **Secondary:** feuillet blanc, filet, texte encre, 40px (44px sur mobile). Copier, Éditions, Livre, Sunnah.com, Dorar.net ; les liens externes ont exactement le même rendu, avec une icône de lien sortant.
- **Hover / Focus:** survol (souris uniquement) en ombre de vélin ; le bouton principal s'éclaircit légèrement. Les états de survol ne s'appliquent jamais au toucher.

### Chips
- **Style:** exemples cliquables en feuillet blanc avec filet, 10px de rayon, libellé 14px et sous-titre pâle sur desktop.
- **State:** sélectionné en lavis vert avec bordure verte. Sur mobile, une colonne de puces pleine largeur.

### Cards / Containers
- **Corner Style:** 14px.
- **Background:** feuillet blanc sur papier ivoire.
- **Shadow Strategy:** feuillet posé (voir Elevation & Depth).
- **Border:** filet d'un pixel.
- **Internal Padding:** 24px sur desktop, 16 à 18px sur mobile.

### Inputs / Fields
- **Style:** feuillet blanc, filet, 10px de rayon, 16px minimum pour éviter le zoom iOS.
- **Focus:** bordure verte et halo de 3px en lavis vert.

### Navigation
- **Desktop:** en-tête collant, logo à gauche, trois onglets (Vérificateur, Bibliothèque, Historique avec compteur), bouton thème carré. Onglet actif en ombre de vélin avec filet intérieur.
- **Mobile:** en-tête non collant sur une ligne : logo, bouton thème, bouton menu. Le menu s'ouvre en panneau sous l'en-tête, entrées de 48px, entrée active en lavis vert, fermeture par Échap, tap extérieur ou choix.

### Badge de jugement (signature)
Pilule colorée selon la catégorie (Sahih, Hasan, Da‘if, Mawdu‘), suivie du nom du savant qui a prononcé le jugement. Une info-bulle explique la catégorie. C'est la pièce qui porte le principe « ne jamais juger soi-même » : le jugement apparaît toujours avec son auteur.

### Apparat de numérotation (signature)
Petite étiquette sous le titre de la carte qui dit par quelle numérotation le hadith a été trouvé : internationale (neutre) ou arabe de Fuad ‘Abd al-Baqi (bordure or). Quand un numéro renvoie à plusieurs hadiths, une note d'information le signale au-dessus des résultats.

## Do's and Don'ts

### Do:
- **Do** garder le fond en papier ivoire (#FAF9F6) et poser le contenu sur des feuillets blancs bordés d'un filet.
- **Do** donner au texte arabe la plus grande taille de la carte (30px desktop, interligne 2.05) en Amiri, aligné à droite.
- **Do** afficher chaque jugement avec le nom du savant et chaque résultat avec recueil, numéro et numérotation.
- **Do** réserver le vert à l'action principale et à l'authentique, l'or aux repères (numéros, étiquettes, liens).
- **Do** vérifier chaque écran en clair et en sombre, et à 375px de large.
- **Do** garder des zones tactiles de 44px minimum sur mobile.

### Don't:
- **Don't** employer les teintes de jugement (Hasan, Da‘if, Mawdu‘) hors des badges de jugement et des statuts.
- **Don't** ajouter d'ombres marquées, de dégradés ou d'effets de verre sur des éléments posés à plat.
- **Don't** introduire une quatrième famille de caractères en dehors du mot-symbole en Cormorant Garamond.
- **Don't** réduire le texte arabe ou son interligne pour faire tenir une mise en page.
- **Don't** afficher de survol sur écran tactile, ni de défilement horizontal sur mobile.
