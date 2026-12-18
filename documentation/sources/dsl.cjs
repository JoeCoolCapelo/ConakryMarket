// Petit langage de description du contenu des documents (indépendant de Word).
// Chaque fonction renvoie un bloc { type, ... } que build.cjs transforme en éléments docx.
const h1 = (texte) => ({ type: 'titre', niveau: 1, texte });
const h2 = (texte) => ({ type: 'titre', niveau: 2, texte });
const h3 = (texte) => ({ type: 'titre', niveau: 3, texte });
// Paragraphe ; **gras** et `code` sont reconnus.
const p = (texte) => ({ type: 'paragraphe', texte });
const liste = (elements) => ({ type: 'liste', elements });
const etapes = (elements) => ({ type: 'etapes', elements });
// Tableau : entêtes, lignes, largeurs relatives (somme quelconque).
const tableau = (entetes, lignes, largeurs) => ({ type: 'tableau', entetes, lignes, largeurs });
// Image : chemin relatif au dossier documentation/, légende, largeur en cm.
const image = (chemin, legende, largeurCm = 16.5) => ({ type: 'image', chemin, legende, largeurCm });
// Deux images côte à côte (captures mobiles).
const images = (elements, legende) => ({ type: 'images', elements, legende });
const code = (texte) => ({ type: 'code', lignes: texte.replace(/^\n/, '').replace(/\s+$/, '').split('\n') });
// Encadré : 'info' | 'attention' | 'astuce' | 'statut'.
const note = (genre, titre, texte) => ({ type: 'note', genre, titre, texte });
const saut = () => ({ type: 'saut' });

module.exports = { h1, h2, h3, p, liste, etapes, tableau, image, images, code, note, saut };
