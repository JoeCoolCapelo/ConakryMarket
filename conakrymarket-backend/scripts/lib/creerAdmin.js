// Création ou promotion d'un administrateur plateforme (partagé par createAdmin.js et prisma/seed.js).
const { hacherMotDePasse } = require('../../src/core/password');

const MIN_MDP = 8;

async function creerOuPromouvoirAdmin(prisma, { email, nom, motDePasse }) {
  const mail = String(email || '').trim().toLowerCase();
  if (!mail) throw new Error("L'email est obligatoire.");
  if (!motDePasse || motDePasse.length < MIN_MDP) {
    throw new Error(`Le mot de passe doit contenir au moins ${MIN_MDP} caractères.`);
  }
  const hash = await hacherMotDePasse(motDePasse);
  const select = { id: true, nom: true, email: true, role: true };
  return prisma.utilisateur.upsert({
    where: { email: mail },
    create: { nom: nom || 'Administrateur', email: mail, mot_de_passe_hash: hash, role: 'admin' },
    update: { role: 'admin', mot_de_passe_hash: hash, ...(nom ? { nom } : {}) },
    select,
  });
}

module.exports = { creerOuPromouvoirAdmin };
