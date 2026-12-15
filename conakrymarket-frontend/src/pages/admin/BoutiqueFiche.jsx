import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiArrowLeft, FiExternalLink } from 'react-icons/fi';
import { lireBoutique, bloquerBoutique, debloquerBoutique } from '../../services/admin';
import { formatDate } from '../../utils/formatDate';
import { formatPrice } from '../../utils/formatPrice';
import { Alerte, Chargement, FenetreSaisie, SILENCIEUX, StatutBoutique, texteErreur } from '../../components/admin/commun';
import LienTelephone from '../../components/LienTelephone';
import { lienWhatsApp } from '../../components/vitrine/BoutonWhatsApp';

const STATUT_DEMANDE = { en_attente: 'En attente', valide: 'Validée', refuse: 'Refusée' };

const Info = ({ libelle, children }) => (
  <div>
    <dt className="text-xs uppercase tracking-wider text-gray-400 font-semibold">{libelle}</dt>
    <dd className="text-sm text-gray-800 mt-0.5 break-words">{children || '—'}</dd>
  </div>
);

const BoutiqueFiche = () => {
  const { id } = useParams();
  const [boutique, setBoutique] = useState(null);
  const [erreur, setErreur] = useState('');
  const [blocage, setBlocage] = useState(false);
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    let annule = false;
    lireBoutique(id)
      .then((d) => !annule && setBoutique(d.boutique))
      .catch((err) => !annule && setErreur(texteErreur(err, 'Impossible de charger la boutique.')));
    return () => { annule = true; };
  }, [id]);

  const bloquer = async (motif) => {
    const d = await bloquerBoutique(id, { motif }, SILENCIEUX);
    setBoutique((b) => ({ ...b, ...d.boutique }));
    setBlocage(false);
    toast.success('Boutique bloquée');
  };

  const debloquer = async () => {
    if (!window.confirm('Débloquer cette boutique ? Son propriétaire en sera informé par email.')) return;
    setOccupe(true);
    setErreur('');
    try {
      const d = await debloquerBoutique(id, {}, SILENCIEUX);
      setBoutique((b) => ({ ...b, ...d.boutique }));
      toast.success('Boutique débloquée');
    } catch (err) {
      setErreur(texteErreur(err, 'Déblocage impossible.'));
    } finally {
      setOccupe(false);
    }
  };

  if (!boutique) {
    return erreur ? <p role="alert" className="text-center text-red-600 py-16">{erreur}</p> : <Chargement />;
  }
  const { stats, proprietaire } = boutique;

  return (
    <div className="max-w-5xl mx-auto">
      <Link to="/admin/boutiques" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-primary mb-4"><FiArrowLeft /> Retour aux boutiques</Link>
      <div className="flex flex-col md:flex-row md:items-center gap-3 mb-6">
        <div className="flex-1">
          <h1 className="text-3xl font-black text-accent-dark">{boutique.nom}</h1>
          <a href={`/b/${boutique.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            Ouvrir la vitrine <FiExternalLink size={14} />
          </a>
        </div>
        <StatutBoutique statut={boutique.statut} />
        {boutique.bloquee_par_admin ? (
          <button type="button" disabled={occupe} onClick={debloquer} className="bg-green-600 hover:bg-green-700 text-white px-5 py-2.5 rounded-xl font-bold disabled:opacity-60">Débloquer</button>
        ) : (
          <button type="button" onClick={() => setBlocage(true)} className="bg-red-600 hover:bg-red-700 text-white px-5 py-2.5 rounded-xl font-bold">Bloquer la boutique</button>
        )}
      </div>

      <Alerte texte={erreur} />
      {boutique.bloquee_par_admin && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-lg mb-6 text-sm text-red-800">
          <p className="font-bold">Boutique bloquée{boutique.bloquee_le ? ` le ${formatDate(boutique.bloquee_le)}` : ''}</p>
          <p>Motif : {boutique.motif_blocage}</p>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
        {[
          ['Produits', stats.nb_produits], ['Catégories', stats.nb_categories], ['Commandes', stats.nb_commandes],
          ['Clients', stats.nb_clients], ["Chiffre d'affaires", formatPrice(stats.chiffre_affaires)],
        ].map(([libelle, valeur]) => (
          <div key={libelle} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs text-gray-500 font-medium">{libelle}</p>
            <p className="text-lg font-black text-gray-900">{valeur}</p>
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-6 mb-6">
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 className="text-lg font-bold text-accent-dark mb-4">Boutique</h2>
          <dl className="grid grid-cols-2 gap-4">
            <Info libelle="Slug">{boutique.slug}</Info>
            <Info libelle="Ville">{boutique.ville}</Info>
            <Info libelle="Téléphone">{boutique.telephone && <LienTelephone numero={boutique.telephone} className="text-primary hover:underline" />}</Info>
            <Info libelle="WhatsApp">
              {lienWhatsApp(boutique.whatsapp) ? (
                <a href={lienWhatsApp(boutique.whatsapp)} target="_blank" rel="noreferrer" className="text-primary hover:underline">{boutique.whatsapp}</a>
              ) : boutique.whatsapp}
            </Info>
            <Info libelle="Adresse">{boutique.adresse}</Info>
            <Info libelle="Inscrite le">{formatDate(boutique.cree_le)}</Info>
            <Info libelle="Formule">{boutique.formule?.nom}</Info>
            <Info libelle="Fin d'essai">{formatDate(boutique.date_fin_essai)}</Info>
            <Info libelle="Fin d'abonnement">{formatDate(boutique.date_fin_abonnement)}</Info>
          </dl>
        </section>
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 className="text-lg font-bold text-accent-dark mb-4">Propriétaire</h2>
          <dl className="grid grid-cols-2 gap-4">
            <Info libelle="Nom">{proprietaire?.nom}</Info>
            <Info libelle="Email">{proprietaire?.email}</Info>
            <Info libelle="Téléphone">{proprietaire?.telephone && <LienTelephone numero={proprietaire.telephone} className="text-primary hover:underline" />}</Info>
          </dl>
        </section>
      </div>

      <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <h2 className="text-lg font-bold text-accent-dark mb-4">Dernières demandes d'abonnement</h2>
        {boutique.abonnements.length === 0 ? (
          <p className="text-sm text-gray-500">Aucune demande.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {boutique.abonnements.map((a) => (
              <li key={a.id} className="py-3 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
                <span className="font-bold text-gray-800">{a.formule?.nom} · {a.duree}</span>
                <span>{formatPrice(a.montant)}</span>
                <span className="font-mono text-gray-500">{a.reference}</span>
                <span className="text-gray-500">{formatDate(a.cree_le)}</span>
                <span className="font-semibold">{STATUT_DEMANDE[a.statut] || a.statut}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {blocage && (
        <FenetreSaisie titre="Bloquer la boutique" libelle="Motif du blocage" obligatoire danger confirmer="Bloquer" onConfirmer={bloquer} onFermer={() => setBlocage(false)} />
      )}
    </div>
  );
};

export default BoutiqueFiche;
