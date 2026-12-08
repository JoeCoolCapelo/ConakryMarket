// Nom public d'un client sur les avis : « Mariama Diallo » → « Mariama D. ».
// Prénom (premier mot) + initiale du dernier mot ; un seul mot reste inchangé.
function nomPublic(nom) {
  const mots = String(nom ?? '').trim().split(/\s+/).filter(Boolean);
  if (mots.length === 0) return '';
  if (mots.length === 1) return mots[0];
  const [initiale] = [...mots[mots.length - 1]];
  return `${mots[0]} ${initiale}.`;
}

module.exports = { nomPublic };
