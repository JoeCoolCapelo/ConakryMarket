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

module.exports = { inscription, connexion, moi };
