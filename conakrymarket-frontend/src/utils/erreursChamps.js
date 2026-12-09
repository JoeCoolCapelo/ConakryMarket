// Le backend préfixe `champ` par body./query./params. : on retire ce premier segment.
const PREFIXES = ['body', 'query', 'params'];

// Erreur axios (400 VALIDATION) → { [champ]: message } ; 'boutique.nom' reste une clé pointée.
export const erreursParChamp = (erreurAxios) => {
  const erreurs = erreurAxios?.response?.data?.erreurs;
  const resultat = {};
  if (!Array.isArray(erreurs)) return resultat;
  for (const { champ, message } of erreurs) {
    if (typeof champ !== 'string' || !champ) continue;
    const segments = champ.split('.');
    const cle = PREFIXES.includes(segments[0]) && segments.length > 1 ? segments.slice(1).join('.') : champ;
    if (!(cle in resultat)) resultat[cle] = message;
  }
  return resultat;
};
