import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FiChevronRight, FiPackage } from 'react-icons/fi';
import BoutonInstaller from '../../components/BoutonInstaller';
import { suivi as chargerSuivi } from '../../services/vitrine';
import { formatPrice } from '../../utils/formatPrice';
import { formatDate } from '../../utils/formatDate';
import { extraireJeton, lireMesCommandes } from '../../utils/mesCommandes';
import { STATUTS } from './Suivi';

// Statut à jour des commandes les plus récentes (les plus anciennes gardent leur lien sans pastille).
const STATUTS_A_JOUR = 10;

const COULEURS = {
  livree: 'bg-green-100 text-green-800',
  annulee: 'bg-stone-200 text-stone-600',
};

const RetrouverCommande = ({ slug }) => {
  const navigate = useNavigate();
  const [saisie, setSaisie] = useState('');
  const [erreur, setErreur] = useState(null);

  const ouvrir = (e) => {
    e.preventDefault();
    const jeton = extraireJeton(saisie);
    if (!jeton) {
      setErreur('Collez le lien de suivi reçu après votre commande (il contient « /suivi/ »).');
      return;
    }
    navigate(`/b/${slug}/suivi/${jeton}`);
  };

  return (
    <form onSubmit={ouvrir} noValidate className="bg-white rounded-2xl border border-stone-200 p-5">
      <label htmlFor="lien-suivi" className="block font-semibold text-stone-900">Retrouver une commande</label>
      <p className="text-sm text-stone-600 mt-1 mb-3">Commande passée depuis un autre téléphone ? Collez son lien de suivi.</p>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          id="lien-suivi"
          type="text"
          inputMode="url"
          value={saisie}
          onChange={(e) => { setSaisie(e.target.value); setErreur(null); }}
          placeholder="https://…/suivi/…"
          className="flex-1 min-w-0 bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-stone-900/10 focus:border-stone-900"
        />
        <button type="submit" className="bg-boutique text-sur-boutique font-semibold text-sm px-6 py-3 rounded-full hover:opacity-90">
          Suivre
        </button>
      </div>
      {erreur && <p className="text-sm text-red-600 mt-2">{erreur}</p>}
    </form>
  );
};

const MesCommandes = () => {
  const { slug } = useParams();
  const [commandes] = useState(() => lireMesCommandes(slug));
  const [statuts, setStatuts] = useState({});

  useEffect(() => {
    let annule = false;
    commandes.slice(0, STATUTS_A_JOUR).forEach(({ jeton }) => {
      chargerSuivi(slug, jeton, { silencieux: true })
        .then((d) => !annule && setStatuts((s) => ({ ...s, [jeton]: d.commande?.statut })))
        .catch(() => {}); // commande supprimée ou réseau absent : la ligne reste, sans statut
    });
    return () => { annule = true; };
  }, [slug, commandes]);

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 md:py-12">
      <h1 className="font-titre-vitrine text-3xl md:text-4xl font-semibold text-stone-900 mb-6">Mes commandes</h1>

      {commandes.length === 0 ? (
        <div className="text-center py-10">
          <FiPackage size={48} className="mx-auto text-gray-300 mb-4" aria-hidden="true" />
          <p className="font-semibold text-stone-900 mb-1">Aucune commande sur ce téléphone</p>
          <p className="text-gray-600 mb-6">Vos commandes passées ici apparaîtront dans cette liste.</p>
          <Link to={`/b/${slug}/produits`} className="inline-block bg-boutique text-sur-boutique font-semibold px-8 py-3 rounded-full hover:opacity-90 transition-opacity">
            Voir les produits
          </Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {commandes.map((c) => {
            const statut = statuts[c.jeton];
            return (
              <li key={c.jeton}>
                <Link
                  to={`/b/${slug}/suivi/${c.jeton}`}
                  className="flex items-center gap-4 bg-white rounded-2xl border border-stone-200 p-4 hover:border-stone-400 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-stone-900">{c.reference || 'Commande'}</p>
                    <p className="text-sm text-stone-600">
                      {c.cree_le && <span>{formatDate(c.cree_le)}</span>}
                      {c.cree_le && c.montant_total != null && ' · '}
                      {c.montant_total != null && <span className="whitespace-nowrap">{formatPrice(c.montant_total)}</span>}
                    </p>
                  </div>
                  {statut && (
                    <span className={`shrink-0 text-xs font-bold px-3 py-1 rounded-full ${COULEURS[statut] || 'bg-boutique text-sur-boutique'}`}>
                      {STATUTS[statut] || statut}
                    </span>
                  )}
                  <FiChevronRight className="shrink-0 text-stone-400" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-8">
        <RetrouverCommande slug={slug} />
      </div>
      <div className="mt-6 text-center">
        <BoutonInstaller className="text-sm text-boutique underline underline-offset-4 py-2" />
      </div>
    </div>
  );
};

export default MesCommandes;
