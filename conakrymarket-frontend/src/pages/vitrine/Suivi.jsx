import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FiStar } from 'react-icons/fi';
import InstructionsPaiement from '../../components/vitrine/InstructionsPaiement';
import { suivi as chargerSuivi, deposerAvis } from '../../services/vitrine';
import { formatPrice } from '../../utils/formatPrice';
import { retenirCommande } from '../../utils/mesCommandes';

export const STATUTS = {
  nouvelle: 'Nouvelle',
  confirmee: 'Confirmée',
  payee: 'Payée',
  livree: 'Livrée',
  annulee: 'Annulée',
};
const libelleStatut = (s) => STATUTS[s] || s;

const formatDateHeure = (iso) =>
  new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

const FormulaireAvis = ({ slug, jeton, article, onEnvoye }) => {
  const [note, setNote] = useState(0);
  const [commentaire, setCommentaire] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const envoyer = async (e) => {
    e.preventDefault();
    if (!note) {
      setErreur('Choisissez une note de 1 à 5.');
      return;
    }
    setEnvoi(true);
    setErreur('');
    try {
      const corps = { produit_id: article.produit_id, note };
      if (commentaire.trim()) corps.commentaire = commentaire.trim();
      await deposerAvis(slug, jeton, corps, { silencieux: true });
      onEnvoye(article.produit_id);
    } catch (err) {
      if (err?.response?.data?.code === 'AVIS_EXISTANT') {
        onEnvoye(article.produit_id); // déjà déposé : plus de formulaire
      } else {
        setErreur(err?.response?.data?.message || "Impossible d'envoyer votre avis pour le moment.");
        setEnvoi(false);
      }
    }
  };

  return (
    <form aria-label={`Avis sur ${article.nom}`} onSubmit={envoyer} className="border border-stone-200 rounded-2xl p-4 space-y-3">
      <p className="font-semibold text-stone-900">{article.nom}</p>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => setNote(n)} aria-label={`${n} étoile${n > 1 ? 's' : ''}`} aria-pressed={note === n}>
            <FiStar size={24} className={n <= note ? 'text-yellow-400 fill-current' : 'text-gray-300'} />
          </button>
        ))}
      </div>
      <div>
        <label htmlFor={`commentaire-${article.produit_id}`} className="block text-sm text-gray-600 mb-1">Commentaire (facultatif)</label>
        <textarea
          id={`commentaire-${article.produit_id}`}
          rows={2}
          maxLength={1000}
          value={commentaire}
          onChange={(e) => setCommentaire(e.target.value)}
          className="w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-stone-900/10 focus:border-stone-900"
        />
      </div>
      {erreur && <p className="text-sm text-red-600">{erreur}</p>}
      <button type="submit" disabled={envoi} className="bg-boutique text-sur-boutique text-sm font-semibold px-5 py-2.5 rounded-full hover:opacity-90 disabled:opacity-60">
        Envoyer mon avis
      </button>
    </form>
  );
};

const Suivi = () => {
  const { slug, jeton } = useParams();
  const [donnees, setDonnees] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [avisRestants, setAvisRestants] = useState([]);
  const [avisEnvoyes, setAvisEnvoyes] = useState(0);

  useEffect(() => {
    let annule = false;
    setDonnees(null);
    setErreur(null);
    chargerSuivi(slug, jeton)
      .then((d) => {
        if (annule) return;
        setDonnees(d);
        const { reference, montant_total, cree_le } = d.commande || {};
        retenirCommande(slug, { jeton, reference, montant_total, cree_le });
        setAvisRestants(d.avis_possibles || []);
      })
      .catch((e) => !annule && setErreur(e?.response?.status === 404 ? 'introuvable' : 'autre'));
    return () => { annule = true; };
  }, [slug, jeton]);

  if (erreur) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="font-titre-vitrine text-2xl md:text-3xl font-semibold text-stone-900 mb-2">
          {erreur === 'introuvable' ? 'Commande introuvable' : 'Suivi momentanément indisponible'}
        </h1>
        <p className="text-gray-600 mb-6">
          {erreur === 'introuvable' ? 'Vérifiez le lien de suivi que vous avez reçu.' : 'Veuillez réessayer dans quelques instants.'}
        </p>
        <Link to={`/b/${slug}`} className="text-boutique font-semibold hover:underline">Retour à la boutique</Link>
      </div>
    );
  }
  if (!donnees) return <div className="p-8 text-center text-stone-500">Chargement…</div>;

  const { commande, instructions_paiement } = donnees;
  const aPayer = commande.statut === 'nouvelle' || commande.statut === 'confirmee';

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
      <div>
        <h1 className="font-titre-vitrine text-3xl md:text-4xl font-semibold text-stone-900">{commande.reference}</h1>
        <p className="mt-2">
          <span className="inline-block text-sm font-bold px-3 py-1 rounded-full bg-boutique text-sur-boutique">{libelleStatut(commande.statut)}</span>
        </p>
      </div>

      {aPayer && instructions_paiement && (
        <section className="bg-white rounded-3xl border border-stone-100 shadow-sm p-6 sm:p-8">
          <h2 className="font-titre-vitrine text-xl font-semibold text-stone-900 mb-2">Paiement</h2>
          <InstructionsPaiement instructions={instructions_paiement} />
        </section>
      )}

      <section className="bg-white rounded-3xl border border-stone-100 shadow-sm p-6 sm:p-8">
        <h2 className="font-titre-vitrine text-xl font-semibold text-stone-900 mb-4">Historique</h2>
        <ol className="space-y-3">
          {commande.historique.map((h) => (
            <li key={`${h.statut}-${h.date}`} className="flex justify-between gap-3 text-sm">
              <span className="font-semibold text-gray-800">{libelleStatut(h.statut)}</span>
              <time dateTime={h.date} className="text-gray-500">{formatDateHeure(h.date)}</time>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-white rounded-3xl border border-stone-100 shadow-sm p-6 sm:p-8">
        <h2 className="font-titre-vitrine text-xl font-semibold text-stone-900 mb-4">Articles</h2>
        <ul className="space-y-2 text-sm text-gray-700">
          {commande.articles.map((a) => (
            <li key={`${a.produit_id}-${a.nom}`} className="flex justify-between gap-3">
              <span>{a.nom} × {a.quantite}</span>
              <span className="whitespace-nowrap">
                {a.prix_normal != null && (
                  <span className="mr-2 text-gray-400 line-through">{formatPrice(a.prix_normal * a.quantite)}</span>
                )}
                {formatPrice(a.sous_total)}
              </span>
            </li>
          ))}
        </ul>
        {commande.promotion && (
          <p className="mt-3 text-sm text-red-700 font-semibold">Promo : {commande.promotion.titre} (-{commande.promotion.pourcentage} %)</p>
        )}
        <div className="flex justify-between font-bold text-stone-900 border-t border-gray-100 mt-4 pt-4">
          <span>Total</span>
          <span>{formatPrice(commande.montant_total)}</span>
        </div>
      </section>

      {commande.statut === 'livree' && avisRestants.length > 0 && (
        <section className="bg-white rounded-3xl border border-stone-100 shadow-sm p-6 sm:p-8 space-y-4">
          <h2 className="font-titre-vitrine text-xl font-semibold text-stone-900">Votre avis nous intéresse</h2>
          {avisRestants.map((article) => (
            <FormulaireAvis
              key={article.produit_id}
              slug={slug}
              jeton={jeton}
              article={article}
              onEnvoye={(id) => { setAvisEnvoyes((n) => n + 1); setAvisRestants((l) => l.filter((x) => x.produit_id !== id)); }}
            />
          ))}
        </section>
      )}
      {commande.statut === 'livree' && avisRestants.length === 0 && avisEnvoyes > 0 && (
        <p role="status" className="bg-white rounded-3xl border border-stone-100 shadow-sm p-6 sm:p-8 text-center font-semibold text-stone-900">
          Merci pour votre avis !
        </p>
      )}
    </div>
  );
};

export default Suivi;
