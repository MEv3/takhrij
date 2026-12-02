// Importation des modules natifs de Node.js pour gérer les fichiers (fs) et les chemins de dossiers (path)
import fs from 'node:fs/promises';
import path from 'node:path';

// Adresse de base du dépôt open-source contenant les recueils de hadiths en JSON
const BASE_URL = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1';

// Dossier de destination sur ton PC : app/data/hadiths
const OUTPUT_DIR = path.join(process.cwd(), 'data', 'hadiths');

// Liste des 8 identifiants exacts des recueils que l'on souhaite télécharger
const TARGET_BOOKS = [
  'bukhari',        // Sahih al-Bukhari
  'muslim',         // Sahih Muslim
  'abudawud',       // Sunan Abi Dawud
  'tirmidhi',       // Jami' at-Tirmidhi
  'nasai',          // Sunan an-Nasa'i
  'ibnmajah',       // Sunan Ibn Majah
  'riyadussalihin', // Riyad as-Salihin
  'nawawi',         // Les 40 Hadiths de l'Imam Nawawi
];

async function main() {
  // Crée le dossier app/data/hadiths (recursive: true crée aussi les dossiers parents s'ils n'existent pas)
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  console.log('1. Récupération du catalogue officiel (editions.json)...');

  // Télécharge la table des matières globale de l'API
  const res = await fetch(`${BASE_URL}/editions.json`);
  // Si le serveur répond par une erreur (ex: 404 ou 500), on arrête le script proprement
  if (!res.ok) throw new Error(`Erreur catalogue : ${res.status}`);
  // Convertit la réponse brute en objet JavaScript manipulable
  const editions = await res.json();

  // Objet qui servira à enregistrer la liste des fichiers téléchargés pour chaque livre
  const summary = {};

  // Boucle 1 : On parcourt un par un les 8 livres de notre liste TARGET_BOOKS
  for (const bookKey of TARGET_BOOKS) {
    const bookData = editions[bookKey];
    
    // Sécurité : si le livre n'existe pas dans le catalogue, on passe au suivant
    if (!bookData || !Array.isArray(bookData.collection)) {
      console.warn(`⚠️ Recueil introuvable : ${bookKey}`);
      continue;
    }

    // Initialise la fiche récapitulative pour ce recueil
    summary[bookKey] = { title: bookData.name, files: {} };

    // Boucle 2 : Pour chaque livre, on cherche l'arabe (ara-), le français (fra-) et l'anglais (eng-)
    for (const langPrefix of ['ara-', 'fra-', 'eng-']) {
      const candidates = bookData.collection
        // Garde uniquement la langue voulue et exclut les versions phonétiques en alphabet latin (qui finissent par "la")
        .filter((item) => item.name.startsWith(langPrefix) && !item.name.endsWith('la'))
        // Trie par longueur de nom pour prendre l'édition principale (ex: "ara-bukhari" avant "ara-bukhari1")
        .sort((a, b) => a.name.length - b.name.length);

      // Sélectionne le meilleur candidat trouvé
      const chosen = candidates[0];
      // Si une langue n'existe pas pour ce livre (ex: pas de français), on passe à la langue suivante
      if (!chosen) continue;

      // Prend le lien vers le fichier compressé/minifié (linkmin) s'il existe, sinon le lien standard
      const downloadUrl = chosen.linkmin || chosen.link;
      console.log(`⬇️ Téléchargement : ${chosen.name} (${chosen.language})...`);

      // Télécharge le fichier JSON complet du recueil dans cette langue
      const fileRes = await fetch(downloadUrl);
      if (!fileRes.ok) {
        console.error(`❌ Échec sur ${chosen.name}`);
        continue;
      }

      // Récupère le texte brut du JSON et l'enregistre sur ton disque dur
      const jsonText = await fileRes.text();
      const filePath = path.join(OUTPUT_DIR, `${chosen.name}.json`);
      await fs.writeFile(filePath, jsonText, 'utf-8');

      // Note dans le résumé que cette langue est bien disponible en local (ex: files.ara = "ara-bukhari.json")
      summary[bookKey].files[langPrefix.replace('-', '')] = `${chosen.name}.json`;
    }
  }

  // Sauvegarde le fichier récapitulatif manifest.json qui servira de carte à ton moteur de recherche
  await fs.writeFile(
    path.join(OUTPUT_DIR, 'manifest.json'),
    JSON.stringify(summary, null, 2),
    'utf-8'
  );

  console.log('\n✅ Terminé ! Tous les recueils sont enregistrés dans app/data/hadiths/');
}

// Lance la fonction principale et affiche l'erreur dans le terminal en cas de problème réseau
main().catch((err) => console.error('Erreur critique :', err));