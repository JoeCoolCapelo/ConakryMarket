import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { FiCheckCircle, FiAlertCircle, FiClock, FiCreditCard } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { lireAbonnement, demanderAbonnement } from '../../services/marchand';
import { erreursParChamp } from '../../utils/erreursChamps';
import { formatDate } from '../../utils/formatDate';
import { formatPrice } from '../../utils/formatPrice';
import { PrixFormule, BadgePromo } from '../../components/PrixFormule';

const SILENCIEUX = { silencieux: true };
const STATUTS = {
  essai: { libelle: "Période d'essai", classes: 'bg-blue-100 text-blue-800' },
  active: { libelle: 'Active', classes: 'bg-green-100 text-green-800' },
  alerte: { libelle: 'Se termine bientôt', classes: 'bg-yellow-100 text-yellow-800' },
  suspendue: { libelle: 'Suspendue', classes: 'bg-red-100 text-red-800' },
};
const STATUTS_DEMANDE = {
  en_attente: { libelle: 'En attente', classes: 'bg-yellow-100 text-yellow-800' },
  valide: { libelle: 'Validée', classes: 'bg-green-100 text-green-800' },
  refuse: { libelle: 'Refusée', classes: 'bg-red-100 text-red-800' },
};
const DUREES = { mensuel: 'Mensuel', annuel: 'Annuel' };
const CHAMP = 'w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary';

const Pastille = ({ de, valeur }) => {
  const { libelle, classes } = de[valeur] || { libelle: valeur, classes: 'bg-gray-100 text-gray-800' };
  return <span className={`px-3 py-1 rounded-full text-xs font-bold ${classes}`}>{libelle}</span>;
};

const prixDe = (formule, duree) => (duree === 'annuel' ? formule.prix_annuel : formule.prix_mensuel);
// Prix réduit de la durée choisie ; null sans promo (ou si la réduction ne s'applique pas à cette durée).
const prixPromoDe = (formule, duree) => (duree === 'annuel' ? formule.prix_annuel_promo : formule.prix_mensuel_promo) ?? null;
// Montant réellement demandé : le prix promo quand il existe.
const montantDe = (formule, duree) => prixPromoDe(formule, duree) ?? prixDe(formule, duree);

const Abonnement = () => {
  const [abo, setAbo] = useState(null);
  const [chargementEchoue, setChargementEchoue] = useState(false);
  const [formuleId, setFormuleId] = useState('');
  const [duree, setDuree] = useState('mensuel');
  const [reference, setReference] = useState('');
  const [erreur, setErreur] = useState('');
  const [erreurs, setErreurs] = useState({});
  const [indisponible, setIndisponible] = useState(false);
  const [occupe, setOccupe] = useState(false);

  const charger = useCallback(() => lireAbonnement().then((d) => {
    setAbo(d);
    // Formule actuelle présélectionnée si elle est encore proposée, sinon la première.
    setFormuleId((courante) => (d.formules.some((f) => f.id === courante) ? courante : (d.formules.find((f) => f.id === d.formule?.id) || d.formules[0])?.id || ''));
  }), []);

  useEffect(() => {
    charger().catch(() => setChargementEchoue(true));
  }, [charger]);

  const envoyer = async (e) => {
    e.preventDefault();
    setOccupe(true);
    setErreur('');
    setErreurs({});
    try {
      await demanderAbonnement({ formule_id: formuleId, duree, reference: reference.trim() }, SILENCIEUX);
      toast.success('Demande envoyée : nous la vérifions rapidement.');
      setReference('');
      // La demande est partie : un échec du rechargement ne doit pas la faire passer pour perdue.
      await charger().catch(() => {});
    } catch (err) {
      const data = err?.response?.data;
      if (data?.code === 'PAIEMENT_NON_CONFIGURE') {
        setIndisponible(true);
      } else if (data?.code === 'VALIDATION') {
        setErreurs(erreursParChamp(err));
      } else {
        setErreur(data?.message || "Impossible d'envoyer la demande.");
        // Demande déjà en attente ou formule retirée : on affiche l'état réel.
        if (data?.code === 'DEMANDE_EN_ATTENTE' || data?.code === 'FORMULE_INDISPONIBLE') await charger().catch(() => {});
      }
    } finally {
      setOccupe(false);
    }
  };

  if (chargementEchoue) return <p role="alert" className="text-center text-red-600 py-16">Impossible de charger votre abonnement.</p>;
  if (!abo) return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-12 w-12 border-t-4 border-b-4 border-primary"></div></div>;

  const echeance = abo.statut === 'essai' ? abo.date_fin_essai : abo.statut === 'suspendue' ? null : abo.date_fin_abonnement;
  const formule = abo.formules.find((f) => f.id === formuleId);
  const montant = formule ? montantDe(formule, duree) : null;
  const promoAffichee = formule?.promo && prixPromoDe(formule, duree) !== null ? formule.promo : null;
  const numero = abo.paiement?.numero_orange_money;
  const Icone = abo.statut === 'suspendue' ? FiAlertCircle : abo.statut === 'alerte' ? FiClock : FiCheckCircle;

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-3xl font-black text-accent-dark mb-2">Abonnement</h1>
      <p className="text-gray-500 mb-8">Gardez votre boutique ouverte à vos clients.</p>

      <motion.section initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6">
        <div className="flex items-center gap-3 mb-4">
          <Icone size={24} className={abo.statut === 'suspendue' ? 'text-red-500' : 'text-primary'} />
          <h2 className="text-lg font-bold text-accent-dark">Ma situation</h2>
          <Pastille de={STATUTS} valeur={abo.statut} />
        </div>
        <dl className="grid sm:grid-cols-3 gap-4 text-sm">
          <div><dt className="text-gray-500">Formule</dt><dd className="font-bold text-gray-800">{abo.formule?.nom || '—'}</dd></div>
          <div><dt className="text-gray-500">Échéance</dt><dd className="font-bold text-gray-800">{echeance ? formatDate(echeance) : '—'}</dd></div>
          <div><dt className="text-gray-500">Jours restants</dt><dd className="font-bold text-gray-800">{abo.jours_restants ?? '—'}</dd></div>
        </dl>
      </motion.section>

      {abo.demande_en_attente ? (
        <section className="bg-yellow-50 border border-yellow-200 rounded-2xl p-6 mb-6">
          <h2 className="text-lg font-bold text-yellow-900 mb-2 flex items-center gap-2"><FiClock /> Demande en attente de validation</h2>
          <p className="text-sm text-yellow-900">
            {abo.demande_en_attente.formule.nom} · {DUREES[abo.demande_en_attente.duree]} · {formatPrice(abo.demande_en_attente.montant)}
          </p>
          <p className="text-sm text-yellow-900">Référence : <span className="font-mono font-bold">{abo.demande_en_attente.reference}</span></p>
          <p className="text-xs text-yellow-800 mt-2">Envoyée le {formatDate(abo.demande_en_attente.cree_le)}. Vous serez prévenu dès sa validation.</p>
        </section>
      ) : indisponible || !numero ? (
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6 text-center">
          <FiCreditCard size={36} className="mx-auto text-gray-300 mb-2" />
          <p className="font-bold text-gray-700">Paiement momentanément indisponible</p>
          <p className="text-sm text-gray-500 mt-1">Réessayez un peu plus tard.</p>
        </section>
      ) : (
        <form onSubmit={envoyer} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6 space-y-4">
          <h2 className="text-lg font-bold text-accent-dark">Payer mon abonnement</h2>
          {erreur && <p role="alert" className="bg-red-50 border border-red-100 text-red-700 text-sm rounded-xl px-4 py-3">{erreur}</p>}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="abo-formule" className="block text-sm font-bold text-gray-700 mb-1">Formule</label>
              <select id="abo-formule" value={formuleId} onChange={(e) => setFormuleId(e.target.value)} className={CHAMP}>
                {abo.formules.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="abo-duree" className="block text-sm font-bold text-gray-700 mb-1">Durée</label>
              <select id="abo-duree" value={duree} onChange={(e) => setDuree(e.target.value)} className={CHAMP}>
                {Object.entries(DUREES).map(([valeur, libelle]) => <option key={valeur} value={valeur}>{libelle}</option>)}
              </select>
            </div>
          </div>
          {montant !== null && (
            <div className="bg-primary/5 rounded-xl p-4">
              <p><PrixFormule prix={prixDe(formule, duree)} prixPromo={prixPromoDe(formule, duree)} classePrincipal="text-2xl font-black text-primary" classeBarre="text-base text-gray-400" /></p>
              {promoAffichee && <p className="mt-1"><BadgePromo promo={promoAffichee} /></p>}
              <p className="text-sm text-gray-700 mt-1">{`Envoyez ${formatPrice(montant)} par Orange Money au ${numero}`}</p>
              <p className="text-xs text-gray-500 mt-1">Puis saisissez ci-dessous la référence de la transaction reçue par SMS.</p>
            </div>
          )}
          <div>
            <label htmlFor="abo-reference" className="block text-sm font-bold text-gray-700 mb-1">Référence du paiement</label>
            <input id="abo-reference" type="text" value={reference} onChange={(e) => setReference(e.target.value)} minLength={3} maxLength={100} required className={CHAMP} />
            {erreurs.reference && <p className="text-sm text-red-600 mt-1">{erreurs.reference}</p>}
          </div>
          <button type="submit" disabled={occupe || !formule || reference.trim().length < 3} className="bg-primary hover:bg-primary-dark text-white px-6 py-3 rounded-xl font-bold disabled:opacity-60">
            Envoyer ma demande
          </button>
        </form>
      )}

      <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <h2 className="text-lg font-bold text-accent-dark mb-4">Historique</h2>
        {abo.historique.length === 0 ? (
          <p className="text-sm text-gray-500">Aucune demande pour le moment.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {abo.historique.map((h) => (
              <li key={h.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-gray-800">{h.formule_nom} · {DUREES[h.duree]} · {formatPrice(h.montant)}</p>
                  <Pastille de={STATUTS_DEMANDE} valeur={h.statut} />
                </div>
                <p className="text-xs text-gray-500 mt-1">{formatDate(h.cree_le)} · Réf. {h.reference}</p>
                {h.statut === 'refuse' && h.note_admin && <p className="text-sm text-red-700 mt-1">Motif du refus : {h.note_admin}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default Abonnement;
