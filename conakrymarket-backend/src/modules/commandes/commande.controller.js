const { handler } = require('../../core/http');
const service = require('./commande.service');

const lister = handler((req) => service.lister(req.boutique, req.query));
const lire = handler((req) => service.lire(req.boutique, req.params.id));
const changerStatut = handler((req) =>
  service.changerStatut(req.boutique.id, req.params.id, req.body.statut, { par: req.user.id }));

// Le reçu est un fichier, pas du JSON : jamais mis en cache (données du client).
const recu = async (req, res, next) => {
  try {
    const { nomFichier, pdf } = await service.recu(req.boutique, req.params.id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${nomFichier}"`,
      'Cache-Control': 'no-store',
    }).send(pdf);
  } catch (err) {
    next(err);
  }
};

module.exports = { lister, lire, recu, changerStatut };
