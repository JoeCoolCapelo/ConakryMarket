// Abonnement côté commerçant : état, formules, demande de paiement Orange Money. Tout passe par withBoutique (RLS).
const { withBoutique } = require('../../core/db/tenant');
const { AppError } = require('../../core/errors');
const { calculerStatut, JOUR_MS } = require('../boutiques/statut');
const { lireReglage } = require('../reglages/reglages.service');
const evenements = require('../notifications/evenements');

const HISTORIQUE_MAX = 20;

const formeFormule = (f) => ({
  id: f.id, nom: f.nom, prix_mensuel: f.prix_mensuel, prix_annuel: f.prix_annuel,
  max_produits: f.max_produits, retirer_mention: f.retirer_mention,
});

// db : client Prisma (tx sous RLS pour le commerçant, client admin pour la route publique).
async function listerFormulesActives(db) {
  const formules = await db.formule.findMany({ where: { actif: true }, orderBy: { ordre: 'asc' } });
  return formules.map(formeFormule);
}

const formeDemande = (a) => ({
  id: a.id, formule: { id: a.formule.id, nom: a.formule.nom }, duree: a.duree, montant: a.montant,
  reference: a.reference, cree_le: a.cree_le,
});

const formeDemandeCreee = (a) => ({
  id: a.id, formule_id: a.formule_id, duree: a.duree, montant: a.montant, statut: a.statut,
  mode_paiement: a.mode_paiement, reference: a.reference, note: a.note, cree_le: a.cree_le,
});

const numeroPlateforme = async () => {
  const n = await lireReglage('numero_orange_money_plateforme');
  return typeof n === 'string' && n.trim() !== '' ? n.trim() : null;
};

async function lire(boutique) {
  const maintenant = new Date();
  const seuil = Number((await lireReglage('seuil_alerte_jours')) ?? 7);
  const statut = calculerStatut(boutique, maintenant, seuil);
  const echeance = statut === 'essai' ? boutique.date_fin_essai : statut === 'suspendue' ? null : boutique.date_fin_abonnement;
  const jours_restants = echeance ? Math.max(0, Math.ceil((echeance - maintenant) / JOUR_MS)) : null;
  const numero = await numeroPlateforme();

  const { formule, historique, formules } = await withBoutique(boutique.id, async (tx) => ({
    formule: boutique.formule_id
      ? await tx.formule.findUnique({ where: { id: boutique.formule_id } })
      : null,
    historique: await tx.abonnement.findMany({
      where: { boutique_id: boutique.id },
      include: { formule: { select: { id: true, nom: true } } },
      orderBy: [{ cree_le: 'desc' }, { id: 'desc' }],
      take: HISTORIQUE_MAX,
    }),
    formules: await listerFormulesActives(tx),
  }));

  const enAttente = historique.find((a) => a.statut === 'en_attente');
  return {
    statut,
    date_fin_essai: boutique.date_fin_essai,
    date_fin_abonnement: boutique.date_fin_abonnement,
    jours_restants,
    formule: formule ? { id: formule.id, nom: formule.nom, max_produits: formule.max_produits } : null,
    demande_en_attente: enAttente ? formeDemande(enAttente) : null,
    historique: historique.map((a) => ({
      id: a.id, formule_nom: a.formule.nom, duree: a.duree, montant: a.montant, statut: a.statut,
      reference: a.reference, date_debut: a.date_debut, date_fin: a.date_fin, note: a.note, note_admin: a.note_admin, cree_le: a.cree_le,
    })),
    formules,
    paiement: { numero_orange_money: numero },
  };
}

const demandeEnAttente = () => new AppError(
  'Une demande de paiement est déjà en attente de validation.', 409, 'DEMANDE_EN_ATTENTE'
);

async function creerDemande(boutique, { formule_id, duree, reference, note }) {
  if (!(await numeroPlateforme())) {
    throw new AppError('Le paiement par Orange Money n’est pas encore disponible.', 503, 'PAIEMENT_NON_CONFIGURE');
  }
  try {
    const demande = await withBoutique(boutique.id, async (tx) => {
      const formule = await tx.formule.findFirst({ where: { id: formule_id, actif: true } });
      if (!formule) throw new AppError('Cette formule n’est pas disponible.', 400, 'FORMULE_INDISPONIBLE');
      const existante = await tx.abonnement.findFirst({
        where: { boutique_id: boutique.id, statut: 'en_attente' }, select: { id: true },
      });
      if (existante) throw demandeEnAttente();
      const creee = await tx.abonnement.create({
        data: {
          boutique_id: boutique.id, formule_id: formule.id, duree,
          montant: duree === 'annuel' ? formule.prix_annuel : formule.prix_mensuel,
          statut: 'en_attente', mode_paiement: 'orange_money', reference, note: note ?? null,
        },
      });
      await evenements.abonnementSoumis(tx, { abonnement_id: creee.id, boutique_nom: boutique.nom, formule_nom: formule.nom });
      return creee;
    });
    return { demande: formeDemandeCreee(demande) };
  } catch (err) {
    // Course entre deux demandes : l'index partiel abonnements_une_demande_en_attente refuse la seconde.
    if (err && err.code === 'P2002') throw demandeEnAttente();
    throw err;
  }
}

module.exports = { lire, creerDemande, listerFormulesActives };
