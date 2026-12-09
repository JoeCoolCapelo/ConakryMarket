// Traitement admin des demandes de paiement d'abonnement (accès plateforme via prismaAdmin).
const { prismaAdmin } = require('../../core/db/admin');
const { AppError } = require('../../core/errors');
const { calculerStatut } = require('../boutiques/statut');
const { calculerPeriode } = require('../abonnements/periode');
const { lireReglage } = require('../reglages/reglages.service');
const evenements = require('../notifications/evenements');

const TX_OPTIONS = { maxWait: 5000, timeout: 10000 };

const introuvable = () => new AppError('Demande d’abonnement introuvable.', 404, 'ABONNEMENT_INTROUVABLE');
const dejaTraitee = () => new AppError('Cette demande a déjà été traitée.', 409, 'DEMANDE_DEJA_TRAITEE');

const formeAbonnement = (a) => ({
  id: a.id, boutique_id: a.boutique_id, formule_id: a.formule_id, duree: a.duree, montant: a.montant,
  statut: a.statut, mode_paiement: a.mode_paiement, reference: a.reference, date_debut: a.date_debut,
  date_fin: a.date_fin, valide_par: a.valide_par, note: a.note, note_admin: a.note_admin, traite_le: a.traite_le, cree_le: a.cree_le,
});

const normaliser = (ref) => (ref ?? '').trim().toLowerCase();

// Forme liste admin d'une page de demandes (include boutique{id,nom,slug} et formule{id,nom}).
async function formerDemandes(lignes) {
  // Doublons de référence : une autre demande en_attente ou valide porte la même référence (sans casse ni espaces extrêmes).
  const refs = [...new Set(lignes.map((a) => normaliser(a.reference)).filter(Boolean))];
  const homonymes = refs.length
    ? await prismaAdmin.$queryRaw`
        SELECT id, lower(btrim(reference)) AS ref FROM abonnements
        WHERE statut IN ('en_attente', 'valide') AND lower(btrim(reference)) = ANY(${refs}::text[])`
    : [];

  return lignes.map((a) => {
    const ref = normaliser(a.reference);
    return {
      id: a.id, boutique: a.boutique, formule: a.formule, duree: a.duree, montant: a.montant,
      reference: a.reference, note: a.note, note_admin: a.note_admin, statut: a.statut, date_debut: a.date_debut, date_fin: a.date_fin,
      cree_le: a.cree_le,
      reference_deja_utilisee: ref !== '' && homonymes.some((h) => h.ref === ref && h.id !== a.id),
    };
  });
}

const INCLUDE_LISTE = { boutique: { select: { id: true, nom: true, slug: true } }, formule: { select: { id: true, nom: true } } };

async function lister({ statut, page, par_page }) {
  const where = { statut };
  const [lignes, total] = await Promise.all([
    prismaAdmin.abonnement.findMany({
      where,
      include: INCLUDE_LISTE,
      orderBy: [{ cree_le: statut === 'en_attente' ? 'asc' : 'desc' }, { id: 'asc' }],
      skip: (page - 1) * par_page, take: par_page,
    }),
    prismaAdmin.abonnement.count({ where }),
  ]);
  return { abonnements: await formerDemandes(lignes), total, page, par_page };
}

// Verrou de la boutique puis lecture de la demande (même ordre pour valider et refuser).
async function verrouillerDemande(tx, id) {
  const apercu = await tx.abonnement.findUnique({ where: { id }, select: { boutique_id: true } });
  if (!apercu) throw introuvable();
  await tx.$queryRaw`SELECT id FROM boutiques WHERE id = ${apercu.boutique_id}::uuid FOR UPDATE`;
  const demande = await tx.abonnement.findUnique({ where: { id } });
  if (!demande) throw introuvable();
  if (demande.statut !== 'en_attente') throw dejaTraitee();
  return demande;
}

async function valider(admin, id, { note } = {}) {
  const seuil = Number((await lireReglage('seuil_alerte_jours')) ?? 7);
  return prismaAdmin.$transaction(async (tx) => {
    const demande = await verrouillerDemande(tx, id);
    const boutique = await tx.boutique.findUniqueOrThrow({ where: { id: demande.boutique_id } });
    const maintenant = new Date();
    const { date_debut, date_fin, etaitSuspendue } = calculerPeriode({
      boutique, demande: { formule_id: demande.formule_id, duree: demande.duree }, maintenant, seuilAlerteJours: seuil,
    });

    const { count } = await tx.abonnement.updateMany({
      where: { id, statut: 'en_attente' },
      data: { statut: 'valide', date_debut, date_fin, valide_par: admin.id, traite_le: maintenant, ...(note !== undefined && { note_admin: note }) },
    });
    if (count !== 1) throw dejaTraitee();

    const majBoutique = await tx.boutique.update({
      where: { id: boutique.id },
      data: {
        formule_id: demande.formule_id,
        date_fin_abonnement: date_fin,
        statut: calculerStatut({ date_fin_essai: boutique.date_fin_essai, date_fin_abonnement: date_fin }, maintenant, seuil),
        ...(etaitSuspendue && { reactivee_le: maintenant }),
      },
      select: { id: true, statut: true, formule_id: true, date_fin_abonnement: true },
    });
    const abonnement = await tx.abonnement.findUniqueOrThrow({ where: { id } });
    await evenements.abonnementValide(tx, {
      abonnement_id: id, boutique, date_fin, reactivation: Boolean(etaitSuspendue),
    });
    return { abonnement: formeAbonnement(abonnement), boutique: majBoutique };
  }, TX_OPTIONS);
}

function refuser(admin, id, { note }) {
  return prismaAdmin.$transaction(async (tx) => {
    const demande = await verrouillerDemande(tx, id);
    const { count } = await tx.abonnement.updateMany({
      where: { id, statut: 'en_attente' },
      data: { statut: 'refuse', valide_par: admin.id, traite_le: new Date(), note_admin: note },
    });
    if (count !== 1) throw dejaTraitee();
    const abonnement = await tx.abonnement.findUniqueOrThrow({ where: { id } });
    const boutique = await tx.boutique.findUniqueOrThrow({
      where: { id: demande.boutique_id }, select: { nom: true, proprietaire_id: true },
    });
    await evenements.abonnementRefuse(tx, { abonnement_id: id, boutique, note_admin: note });
    return { abonnement: formeAbonnement(abonnement) };
  }, TX_OPTIONS);
}

module.exports = { lister, valider, refuser, formerDemandes, INCLUDE_LISTE };
