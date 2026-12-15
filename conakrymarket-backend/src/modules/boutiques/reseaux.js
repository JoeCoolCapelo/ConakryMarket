// Liens des réseaux sociaux de la vitrine : un lien complet ou un simple pseudo, ramené à une adresse https
// du réseau attendu. Tout autre domaine (ou javascript:, data:…) est refusé : le lien s'affiche sur la vitrine.

const RESEAUX = {
  facebook: { domaines: ['facebook.com', 'fb.com'], profil: (p) => `https://www.facebook.com/${p}` },
  instagram: { domaines: ['instagram.com'], profil: (p) => `https://www.instagram.com/${p}` },
  tiktok: { domaines: ['tiktok.com'], profil: (p) => `https://www.tiktok.com/@${p}` },
};

const PSEUDO = /^@?([A-Za-z0-9._-]{1,100})$/;
const LONGUEUR_MAX = 300;

const domaineAutorise = (hote, domaines) => domaines.some((d) => hote === d || hote.endsWith(`.${d}`));

// Renvoie l'adresse https normalisée, ou null si la valeur n'est ni un pseudo ni un lien de ce réseau.
function normaliserLienReseau(reseau, valeur) {
  const config = RESEAUX[reseau];
  if (!config || typeof valeur !== 'string') return null;
  const brut = valeur.trim();
  if (!brut || brut.length > LONGUEUR_MAX) return null;

  // Pseudo (« @ma.boutique », « ma_boutique ») : tout ce qui n'est pas un nom de domaine du réseau.
  const pseudo = PSEUDO.exec(brut);
  if (pseudo && (brut.startsWith('@') || !domaineAutorise(pseudo[1].toLowerCase(), config.domaines))) {
    return config.profil(pseudo[1]);
  }

  const avecProtocole = /^[a-z][a-z0-9+.-]*:/i.test(brut) ? brut : `https://${brut}`;
  let url;
  try {
    url = new URL(avecProtocole);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.username || url.password || url.port) return null;
  const hote = url.hostname.toLowerCase();
  if (!domaineAutorise(hote, config.domaines)) return null;
  url.protocol = 'https:';
  const resultat = url.toString();
  return resultat.length > LONGUEUR_MAX ? null : resultat;
}

module.exports = { normaliserLienReseau, RESEAUX };
