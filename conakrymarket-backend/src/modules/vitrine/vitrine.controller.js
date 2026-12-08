const service = require('./boutique.service');
const catalogue = require('./catalogue.service');

const handler = (fn) => async (req, res, next) => {
  try {
    res.json(await fn(req));
  } catch (err) {
    next(err);
  }
};

const infosBoutique = handler((req) => service.lireInfosPubliques(req.boutique, req.boutiqueDisponible));
const categories = handler((req) => catalogue.listerCategories(req.boutique));
const produits = handler((req) => catalogue.listerProduits(req.boutique, req.query));
const produit = handler((req) => catalogue.lireProduit(req.boutique, req.params.produitSlug));
const avis = handler((req) => catalogue.listerAvis(req.boutique, req.params.produitSlug, req.query));

module.exports = { infosBoutique, categories, produits, produit, avis };
