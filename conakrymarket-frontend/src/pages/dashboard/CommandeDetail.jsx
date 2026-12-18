import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FiArrowLeft, FiPhone, FiMapPin, FiImage, FiFileText } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import toast from 'react-hot-toast';
import { lireCommande, changerStatutCommande, recuCommande } from '../../services/marchand';
import { partagerOuTelecharger } from '../../utils/partagerFichier';
import { formatPrice } from '../../utils/formatPrice';
import { imageOptimisee } from '../../utils/imageCloudinary';
import { libelleMoyen } from '../../components/vitrine/InstructionsPaiement';
import StatutCommande, { STATUTS_COMMANDE } from '../../components/dashboard/StatutCommande';
import { versInternational } from '../../components/vitrine/BoutonWhatsApp';
import LienTelephone from '../../components/LienTelephone';

// Lien WhatsApp vers le client avec un message déjà rempli qui rappelle la commande.
export const lienWhatsAppClient = (telephone, nom, reference) => {
  const cible = versInternational(telephone);
  if (!cible) return '';
  const message = `Bonjour ${nom}, je vous contacte au sujet de votre commande ${reference}.`;
  return `https://wa.me/${cible}?text=${encodeURIComponent(message)}`;
};

const SILENCIEUX = { silencieux: true };
const RECU_POSSIBLE = ['payee', 'livree'];
const ORDRE = { nouvelle: 0, confirmee: 1, payee: 2, livree: 3 };
const ANNULABLES = ['nouvelle', 'confirmee', 'payee'];

// Mêmes règles que le backend : vers l'avant (sauts possibles), annulation sauf après livraison, rien après livree / annulee.
export const statutsSuivants = (statut) => {
  if (!(statut in ORDRE)) return [];
  const avant = Object.keys(ORDRE).filter((s) => ORDRE[s] > ORDRE[statut]);
  return ANNULABLES.includes(statut) ? [...avant, 'annulee'] : avant;
};

const dateHeure = (d) => new Date(d).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' });

const CommandeDetail = () => {
  const { id } = useParams();
  const [commande, setCommande] = useState(null);
  const [erreur, setErreur] = useState('');
  const [avis, setAvis] = useState('');
  const [occupe, setOccupe] = useState(false);
  const [recu, setRecu] = useState(null); // reçu déjà chargé, gardé si le partage a été refusé
  const [recuEnCours, setRecuEnCours] = useState(false);

  const charger = useCallback(() => lireCommande(id).then((d) => setCommande(d.commande)), [id]);

  useEffect(() => {
    charger().catch(() => setErreur('Impossible de charger cette commande.'));
  }, [charger]);

  // Un reçu chargé ne vaut que pour le statut d'alors (payée puis livrée : nouveau reçu).
  useEffect(() => setRecu(null), [commande?.statut]);

  // Reçu PDF : menu « Partager » du téléphone (WhatsApp), sinon téléchargement. Si le téléphone refuse le partage
  // parce que le chargement a pris trop de temps, le reçu reste prêt et un second appui l'envoie.
  const envoyerRecu = async () => {
    setRecuEnCours(true);
    let fichier = recu;
    try {
      if (!fichier) fichier = await recuCommande(id);
      await partagerOuTelecharger(fichier.blob, fichier.nomFichier, `Reçu ${commande.reference}`);
      setRecu(null);
    } catch (err) {
      if (fichier && err?.name === 'NotAllowedError') {
        setRecu(fichier);
        toast('Reçu prêt : touchez « Envoyer le reçu » pour le partager.');
      } else {
        toast.error(err?.response?.status === 409
          ? 'Le reçu est disponible une fois la commande payée ou livrée.'
          : 'Impossible de préparer le reçu. Réessayez.');
      }
    } finally {
      setRecuEnCours(false);
    }
  };

  const changer = async (vers) => {
    if (vers === 'annulee' && !window.confirm("Annuler cette commande ? Le stock sera remis en vente et l'action est définitive.")) return;
    setOccupe(true);
    setAvis('');
    try {
      const d = await changerStatutCommande(id, { statut: vers }, SILENCIEUX);
      setCommande(d.commande);
      toast.success(`Commande ${STATUTS_COMMANDE[vers].libelle.toLowerCase()}`);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 409) {
        // STATUT_CONFLIT ou TRANSITION_INVALIDE : la commande a changé ailleurs, on affiche son état réel.
        setAvis('La commande a été modifiée entre-temps');
        await charger().catch(() => setErreur('Impossible de recharger la commande.'));
      } else {
        setAvis(err?.response?.data?.message || 'Changement de statut impossible.');
      }
    } finally {
      setOccupe(false);
    }
  };

  if (erreur) return <p role="alert" className="text-center text-red-600 py-16">{erreur}</p>;
  if (!commande) return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-12 w-12 border-t-4 border-b-4 border-primary"></div></div>;

  const { client } = commande;
  const suivants = statutsSuivants(commande.statut);

  return (
    <div className="max-w-4xl mx-auto">
      <Link to="/dashboard/commandes" className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-primary mb-4"><FiArrowLeft /> Retour aux commandes</Link>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-3xl font-black text-accent-dark font-mono">{commande.reference}</h1>
          <p className="text-gray-500 text-sm">{dateHeure(commande.cree_le)} · {libelleMoyen(commande.mode_paiement)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StatutCommande statut={commande.statut} data-testid="statut-commande" />
          {RECU_POSSIBLE.includes(commande.statut) && (
            <button
              type="button" onClick={envoyerRecu} disabled={recuEnCours}
              className="inline-flex items-center gap-2 rounded-xl bg-gray-900 text-white px-4 py-2 text-sm font-semibold hover:bg-gray-700 disabled:opacity-60"
            >
              <FiFileText aria-hidden="true" /> {recuEnCours ? 'Préparation…' : recu ? 'Envoyer le reçu' : 'Reçu PDF'}
            </button>
          )}
        </div>
      </div>

      {avis && <p role="alert" className="mb-4 bg-yellow-50 border border-yellow-200 text-yellow-800 text-sm rounded-xl px-4 py-3">{avis}</p>}

      {suivants.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 mb-6 flex flex-wrap gap-2">
          {suivants.map((s) => (
            <button
              key={s} type="button" disabled={occupe} onClick={() => changer(s)}
              className={`px-4 py-2 rounded-xl text-sm font-bold disabled:opacity-60 ${s === 'annulee' ? 'bg-red-50 text-red-600 hover:bg-red-100' : 'bg-primary/10 text-primary hover:bg-primary hover:text-white'} transition-colors`}
            >
              {s === 'annulee' ? 'Annuler la commande' : STATUTS_COMMANDE[s].libelle}
            </button>
          ))}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6 mb-6">
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <h2 className="font-bold text-gray-800 mb-3">Client</h2>
          <p className="font-semibold text-gray-900">{client.nom}</p>
          <p className="text-sm text-gray-600">
            <LienTelephone numero={client.telephone} className="hover:text-primary underline-offset-4 hover:underline" />
          </p>
          {client.email && <p className="text-sm text-gray-600">{client.email}</p>}
          <div className="flex flex-wrap gap-2 mt-3">
            <a
              href={`tel:${client.telephone}`}
              className="inline-flex items-center gap-2 rounded-xl bg-gray-900 text-white px-4 py-2 text-sm font-semibold hover:bg-gray-700"
            >
              <FiPhone aria-hidden="true" /> Appeler
            </a>
            {lienWhatsAppClient(client.telephone, client.nom, commande.reference) && (
              <a
                href={lienWhatsAppClient(client.telephone, client.nom, commande.reference)}
                target="_blank" rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-[#25D366] text-gray-900 px-4 py-2 text-sm font-semibold hover:brightness-95"
              >
                <FaWhatsapp aria-hidden="true" /> WhatsApp
              </a>
            )}
          </div>
          <h3 className="flex items-center gap-1.5 font-bold text-gray-800 mt-5 mb-1"><FiMapPin aria-hidden="true" className="text-primary" /> Lieu de livraison</h3>
          <p className="text-sm font-semibold text-gray-800">{[client.quartier, client.ville].filter(Boolean).join(', ') || 'Quartier non indiqué'}</p>
          {client.details && <p className="text-sm text-gray-600 mt-1 whitespace-pre-line">{client.details}</p>}
        </section>

        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <h2 className="font-bold text-gray-800 mb-3">Historique</h2>
          <ol className="space-y-2">
            {commande.historique.map((h) => (
              <li key={`${h.statut}-${h.date}`} className="flex items-center justify-between gap-2 text-sm">
                <StatutCommande statut={h.statut} />
                <span className="text-gray-500">{dateHeure(h.date)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <h2 className="font-bold text-gray-800 mb-3">Articles</h2>
        <ul className="divide-y divide-gray-100">
          {commande.articles.map((a) => (
            <li key={a.id} className="py-3 flex items-center gap-3">
              {/* Photo du produit (la première) : un appui l'ouvre en grand. Produit supprimé ou sans photo : emplacement vide. */}
              {a.image ? (
                <a href={a.image} target="_blank" rel="noopener noreferrer" aria-label={`Voir la photo de ${a.nom} en grand`} className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  <img src={imageOptimisee(a.image, 160)} alt={a.nom} loading="lazy" className="w-16 h-16 rounded-xl object-cover bg-gray-100 border border-gray-100" />
                </a>
              ) : (
                <div data-testid={`sans-photo-${a.id}`} className="shrink-0 w-16 h-16 rounded-xl bg-gray-100 border border-gray-100 flex items-center justify-center text-gray-400">
                  <FiImage size={22} aria-hidden="true" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-gray-800 break-words">{a.nom}</p>
                <p className="text-xs text-gray-500">
                  {a.quantite} × {formatPrice(a.prix_unitaire)}
                  {a.prix_normal != null && <span className="ml-2 text-gray-400 line-through">{formatPrice(a.prix_normal)}</span>}
                </p>
              </div>
              <p className="font-bold text-gray-800">{formatPrice(a.sous_total)}</p>
            </li>
          ))}
        </ul>
        {commande.promotion && (
          <p className="text-sm font-semibold text-red-600 mt-2">Promo : {commande.promotion.titre} (-{commande.promotion.pourcentage} %)</p>
        )}
        <div className="flex justify-between items-center border-t border-gray-100 pt-4 mt-2">
          <span className="font-bold text-gray-700">Total</span>
          <span className="text-2xl font-black text-primary">{formatPrice(commande.montant_total)}</span>
        </div>
      </section>
    </div>
  );
};

export default CommandeDetail;
