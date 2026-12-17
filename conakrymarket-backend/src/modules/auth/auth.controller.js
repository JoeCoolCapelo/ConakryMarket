const service = require('./auth.service');
const deuxFacteurs = require('./deuxFacteurs.service');

// Express 4 : les rejets de promesse sont transmis à errorHandler.
const capturer = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const inscription = capturer(async (req, res) => {
  res.status(201).json(await service.inscrire(req.body));
});

// Appareil et navigateur de la requête, pour l'alerte « nouvel appareil ».
const contexte = (req) => ({ appareil: req.get('X-Appareil'), userAgent: req.get('User-Agent') });

const connexion = capturer(async (req, res) => {
  res.status(200).json(await service.connecter(req.body, contexte(req)));
});

const moi = capturer(async (req, res) => {
  res.status(200).json(await service.profil(req.user));
});

const modifierProfil = capturer(async (req, res) => {
  res.status(200).json(await service.modifierProfil(req.user.id, req.body));
});

const changerMotDePasse = capturer(async (req, res) => {
  res.status(200).json(await service.changerMotDePasse(req.user.id, req.body));
});

const motDePasseOublie = capturer(async (req, res) => {
  res.status(200).json(await service.demanderReinitialisation(req.body));
});

const reinitialiserMotDePasse = capturer(async (req, res) => {
  res.status(200).json(await service.reinitialiserMotDePasse(req.body));
});

const confirmerEmail = capturer(async (req, res) => {
  res.status(200).json(await service.confirmerEmail(req.body));
});

const renvoyerConfirmation = capturer(async (req, res) => {
  res.status(200).json(await service.renvoyerConfirmation(req.user));
});

const ok = (fn) => capturer(async (req, res) => { res.status(200).json(await fn(req)); });
const preparer2fa = ok((req) => deuxFacteurs.preparer(req.body));
const activer2fa = ok((req) => deuxFacteurs.activer(req.body, contexte(req)));
const verifier2fa = ok((req) => deuxFacteurs.verifier(req.body, contexte(req)));
const codesSecours2fa = ok((req) => deuxFacteurs.regenererCodesSecours(req.user, req.body));
const desactiver2fa = ok((req) => deuxFacteurs.desactiver(req.user, req.body));

module.exports = { preparer2fa, activer2fa, verifier2fa, codesSecours2fa, desactiver2fa, confirmerEmail, renvoyerConfirmation, inscription, connexion, moi, modifierProfil, changerMotDePasse, motDePasseOublie, reinitialiserMotDePasse };
