// Création ou promotion d'un administrateur plateforme (partagé par createAdmin.js et prisma/seed.js).
// Le mot de passe n'est défini qu'à la création, ou lors d'une réinitialisation explicite.
const { hacherMotDePasse } = require('../../src/core/password');

const MIN_MDP = 8;
const select = { id: true, nom: true, email: true, role: true };

function verifierMdp(motDePasse) {
  if (!motDePasse || motDePasse.length < MIN_MDP) {
    throw new Error(`Le mot de passe doit contenir au moins ${MIN_MDP} caractères.`);
  }
}

// Retourne l'utilisateur + `action` : 'cree' | 'promu' | 'deja_admin' | 'mdp_reinitialise'.
async function creerOuPromouvoirAdmin(prisma, { email, nom, motDePasse, reinitialiserMdp = false }) {
  const mail = String(email || '').trim().toLowerCase();
  if (!mail) throw new Error("L'email est obligatoire.");
  const existant = await prisma.utilisateur.findUnique({ where: { email: mail }, select: { id: true, role: true } });

  if (!existant) {
    verifierMdp(motDePasse);
    const u = await prisma.utilisateur.create({
      data: {
        nom: nom || 'Administrateur',
        email: mail,
        mot_de_passe_hash: await hacherMotDePasse(motDePasse),
        role: 'admin',
        email_verifie_le: new Date(),
      },
      select,
    });
    return { ...u, action: 'cree' };
  }

  const data = { role: 'admin' };
  if (nom) data.nom = nom;
  if (reinitialiserMdp) {
    verifierMdp(motDePasse);
    data.mot_de_passe_hash = await hacherMotDePasse(motDePasse);
  }
  const u = await prisma.utilisateur.update({ where: { id: existant.id }, data, select });
  const action = reinitialiserMdp ? 'mdp_reinitialise' : existant.role === 'admin' ? 'deja_admin' : 'promu';
  return { ...u, action };
}

module.exports = { creerOuPromouvoirAdmin };
