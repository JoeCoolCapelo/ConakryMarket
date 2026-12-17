const service = require('./boutique.service');
const catalogue = require('./catalogue.service');
const commandes = require('./commande.service');
const suivi = require('./suivi.service');

const handler = (fn, statut = 200) => async (req, res, next) => {
  try {
    res.status(statut).json(await fn(req));
  } catch (err) {
    next(err);
  }
};

const infosBoutique = handler((req) => service.lireInfosPubliques(req.boutique, req.boutiqueDisponible, req.boutiqueEnPreparation));
const categories = handler((req) => catalogue.listerCategories(req.boutique));
const produits = handler((req) => catalogue.listerProduits(req.boutique, req.query));
const produit = handler((req) => catalogue.lireProduit(req.boutique, req.params.produitSlug));
const avis = handler((req) => catalogue.listerAvis(req.boutique, req.params.produitSlug, req.query));

const creerCommande = handler((req) => commandes.creerCommande(req.boutique, req.body), 201);
const lireSuivi = handler((req) => suivi.lireSuivi(req.boutique, req.boutiqueDisponible, req.params.jeton));
const deposerAvis = handler((req) => suivi.deposerAvis(req.boutique, req.params.jeton, req.body), 201);

module.exports = { infosBoutique, categories, produits, produit, avis, creerCommande, lireSuivi, deposerAvis };
