// Double authentification : codes TOTP (RFC 6238, compatibles Google/Microsoft Authenticator),
// chiffrement du secret en base et codes de secours à usage unique.
const { createHmac, createHash, createCipheriv, createDecipheriv, hkdfSync, randomBytes, randomInt } = require('crypto');
const config = require('./config');

const PERIODE_S = 30;
const CHIFFRES = 6;
const FENETRE = 1; // tolérance d'horloge : ±1 pas (±30 s)
const EMETTEUR = 'ConakryMarket';
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function versBase32(octets) {
  let bits = 0;
  let valeur = 0;
  let sortie = '';
  for (const o of octets) {
    valeur = (valeur << 8) | o;
    bits += 8;
    while (bits >= 5) {
      sortie += BASE32[(valeur >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) sortie += BASE32[(valeur << (5 - bits)) & 31];
  return sortie;
}

function depuisBase32(texte) {
  const propre = texte.toUpperCase().replace(/[\s=]/g, '');
  let bits = 0;
  let valeur = 0;
  const octets = [];
  for (const c of propre) {
    const i = BASE32.indexOf(c);
    if (i === -1) throw new Error('Secret base32 invalide');
    valeur = (valeur << 5) | i;
    bits += 5;
    if (bits >= 8) {
      octets.push((valeur >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(octets);
}

// 20 octets aléatoires (taille recommandée pour HMAC-SHA1), en base32 sans « = ».
const genererSecret = () => versBase32(randomBytes(20));

function codeTotp(secret, pas) {
  const compteur = Buffer.alloc(8);
  compteur.writeBigUInt64BE(BigInt(pas));
  const hmac = createHmac('sha1', depuisBase32(secret)).update(compteur).digest();
  const decalage = hmac[hmac.length - 1] & 0x0f;
  const binaire = hmac.readUInt32BE(decalage) & 0x7fffffff;
  return String(binaire % 10 ** CHIFFRES).padStart(CHIFFRES, '0');
}

// → pas accepté (à mémoriser comme dernierPas) ou null. Un pas ≤ dernierPas est refusé : un code ne sert qu'une fois.
function verifierCode(secret, saisie, { dernierPas = null, maintenant = Date.now() } = {}) {
  const code = String(saisie ?? '').replace(/\s/g, '');
  if (!new RegExp(`^\\d{${CHIFFRES}}$`).test(code)) return null;
  const courant = Math.floor(maintenant / 1000 / PERIODE_S);
  for (let d = -FENETRE; d <= FENETRE; d++) {
    const pas = courant + d;
    if (dernierPas !== null && pas <= dernierPas) continue;
    if (codeTotp(secret, pas) === code) return pas;
  }
  return null;
}

const urlOtpauth = ({ secret, email }) => `otpauth://totp/${EMETTEUR}:${encodeURIComponent(email)}`
  + `?secret=${secret}&issuer=${EMETTEUR}&algorithm=SHA1&digits=${CHIFFRES}&period=${PERIODE_S}`;

// Secret chiffré en base (AES-256-GCM), clé dérivée de JWT_SECRET : une fuite de la base seule ne livre pas les secrets.
const cle = () => Buffer.from(hkdfSync('sha256', config.jwtSecret, Buffer.alloc(0), 'conakrymarket-totp', 32));

function chiffrer(texte) {
  const iv = randomBytes(12);
  const chiffreur = createCipheriv('aes-256-gcm', cle(), iv);
  const contenu = Buffer.concat([chiffreur.update(texte, 'utf8'), chiffreur.final()]);
  return [iv, chiffreur.getAuthTag(), contenu].map((b) => b.toString('base64url')).join('.');
}

function dechiffrer(paquet) {
  const [iv, tag, contenu] = String(paquet).split('.').map((p) => Buffer.from(p, 'base64url'));
  const dechiffreur = createDecipheriv('aes-256-gcm', cle(), iv);
  dechiffreur.setAuthTag(tag);
  return Buffer.concat([dechiffreur.update(contenu), dechiffreur.final()]).toString('utf8');
}

// Codes de secours : 10 codes « xxxx-xxxx » sans caractères ambigus (0/o, 1/l/i).
const ALPHABET_SECOURS = 'abcdefghjkmnpqrstuvwxyz23456789';
const NB_CODES_SECOURS = 10;

const normaliserCodeSecours = (code) => String(code ?? '').toLowerCase().replace(/[\s-]/g, '');
const hacherCodeSecours = (code) => createHash('sha256').update(normaliserCodeSecours(code)).digest('hex');

function genererCodesSecours() {
  const codes = new Set();
  while (codes.size < NB_CODES_SECOURS) {
    let c = '';
    for (let i = 0; i < 8; i++) c += ALPHABET_SECOURS[randomInt(ALPHABET_SECOURS.length)];
    codes.add(`${c.slice(0, 4)}-${c.slice(4)}`);
  }
  const liste = [...codes];
  return { codes: liste, hashes: liste.map(hacherCodeSecours) };
}

module.exports = {
  genererSecret, codeTotp, verifierCode, urlOtpauth, chiffrer, dechiffrer,
  genererCodesSecours, hacherCodeSecours, normaliserCodeSecours,
};
