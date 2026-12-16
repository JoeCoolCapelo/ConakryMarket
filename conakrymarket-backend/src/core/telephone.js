// Normalise un numéro guinéen en « +224 » suivi de 9 chiffres commençant par 6 ; null sinon.
function normaliserTelephone(brut) {
  if (typeof brut !== 'string') return null;
  let n = brut.replace(/[\s.\-()]/g, '');
  if (n.startsWith('+224')) n = n.slice(4);
  else if (n.startsWith('00224')) n = n.slice(5);
  // « 224 » sans le + : 12 chiffres au total (un numéro local seul n'en a que 9).
  else if (/^224\d{9}$/.test(n)) n = n.slice(3);
  return /^6\d{8}$/.test(n) ? `+224${n}` : null;
}

module.exports = { normaliserTelephone };
