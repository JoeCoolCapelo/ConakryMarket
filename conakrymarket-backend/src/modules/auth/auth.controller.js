const service = require('./auth.service');

// Express 4 : les rejets de promesse sont transmis à errorHandler.
const capturer = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const inscription = capturer(async (req, res) => {
  res.status(201).json(await service.inscrire(req.body));
});

const connexion = capturer(async (req, res) => {
  res.status(200).json(await service.connecter(req.body));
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

module.exports = { confirmerEmail, renvoyerConfirmation, inscription, connexion, moi, modifierProfil, changerMotDePasse, motDePasseOublie, reinitialiserMotDePasse };
