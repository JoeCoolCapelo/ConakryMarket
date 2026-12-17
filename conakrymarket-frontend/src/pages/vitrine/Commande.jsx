import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useCart } from '../../hooks/useCart';
import { useBoutique } from '../../hooks/useBoutique';
import { passerCommande } from '../../services/vitrine';
import { erreursParChamp } from '../../utils/erreursChamps';
import { formatPrice } from '../../utils/formatPrice';
import { retenirCommande } from '../../utils/mesCommandes';
import { libelleMoyen } from '../../components/vitrine/InstructionsPaiement';
import ChampTelephone, { telephoneValide } from '../../components/formulaires/ChampTelephone';

const CHAMP = 'w-full bg-stone-50 border border-stone-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-stone-900/10 focus:border-stone-900 transition-all';

const Champ = ({ id, label, erreur, aide, children }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-semibold text-gray-700 mb-1">{label}</label>
    <div>
      {children}
      {aide && <p className="text-xs text-gray-500 mt-1">{aide}</p>}
      {erreur && <p className="text-sm text-red-600 mt-1">{erreur}</p>}
    </div>
  </div>
);

const Commande = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { moyens_paiement: moyens, recharger } = useBoutique();
  const { items, total, vider, retirer, changerQuantite, majPrix } = useCart(slug);
  const [form, setForm] = useState({ nom: '', telephone: '', email: '', ville: '', quartier: '', details: '' });
  const [mode, setMode] = useState(moyens[0]?.type || 'especes_livraison');
  // Un moyen retiré par le marchand (MODE_PAIEMENT_INDISPONIBLE, puis rechargement) ne doit pas rester sélectionné.
  useEffect(() => {
    if (moyens.length && !moyens.some((m) => m.type === mode)) setMode(moyens[0].type);
  }, [moyens, mode]);
  const [erreurs, setErreurs] = useState({});
  const [messages, setMessages] = useState([]);
  const [envoi, setEnvoi] = useState(false);

  const maj = (champ) => (e) => setForm((f) => ({ ...f, [champ]: e.target.value }));
  const nomLigne = (id) => items.find((l) => l.produit_id === id)?.nom;

  // Ajuste le panier de cette boutique d'après le 409 et décrit les articles concernés.
  const traiterStock = (details = []) => {
    const lignes = [];
    for (const { produit_id, nom, stock_disponible } of details) {
      const libelle = nomLigne(produit_id) || nom || 'Un article';
      const qte = items.find((l) => l.produit_id === produit_id)?.quantite ?? 0;
      if (!stock_disponible) {
        retirer(produit_id);
        lignes.push(`« ${libelle} » n'est plus en stock : il a été retiré de votre panier.`);
      } else {
        if (qte > stock_disponible) changerQuantite(produit_id, stock_disponible);
        lignes.push(`« ${libelle} » : seulement ${stock_disponible} disponible${stock_disponible > 1 ? 's' : ''}. Votre quantité a été ajustée.`);
      }
    }
    return lignes.length ? lignes : ['Le stock est insuffisant pour un ou plusieurs articles.'];
  };

  const traiterErreur = (e) => {
    const { status, data } = e?.response || {};
    const code = data?.code;
    if (status === 400 && code === 'VALIDATION') {
      const parChamp = erreursParChamp(e);
      setErreurs(parChamp);
      const hors = Object.entries(parChamp).filter(([c]) => !c.startsWith('client.'));
      setMessages(hors.length ? hors.map(([, m]) => m) : ['Vérifiez les champs signalés.']);
    } else if (status === 409 && code === 'STOCK_INSUFFISANT') {
      setMessages(traiterStock(data.details));
    } else if (status === 409 && code === 'PRIX_MODIFIE') {
      const prix = {};
      for (const { produit_id, prix_effectif } of data.details?.articles || []) prix[produit_id] = prix_effectif;
      majPrix(prix);
      setMessages([`Les prix de certains articles ont changé. Votre panier a été mis à jour : nouveau total ${formatPrice(data.details?.total)}. Vérifiez puis confirmez à nouveau.`]);
    } else if (code === 'PRODUIT_INDISPONIBLE') {
      for (const { produit_id } of data.details || []) retirer(produit_id);
      setMessages(['Un ou plusieurs produits ne sont plus disponibles : ils ont été retirés de votre panier.']);
    } else if (code === 'MODE_PAIEMENT_INDISPONIBLE') {
      recharger();
      setMessages(["Ce mode de paiement n'est plus proposé par la boutique. Choisissez-en un autre."]);
    } else if (code === 'BOUTIQUE_INDISPONIBLE') {
      recharger();
      setMessages(['Cette boutique est temporairement indisponible. Réessayez plus tard.']);
    } else if (status === 429) {
      setMessages(['Trop de tentatives. Patientez un instant avant de réessayer.']);
    } else {
      setMessages(["Impossible d'enregistrer la commande pour le moment. Veuillez réessayer."]);
    }
  };

  const soumettre = async (e) => {
    e.preventDefault();
    const locales = {};
    if (form.nom.trim().length < 2) locales['client.nom'] = 'Indiquez votre nom.';
    if (!form.telephone.trim()) locales['client.telephone'] = 'Indiquez votre numéro de téléphone.';
    else if (!telephoneValide(form.telephone)) locales['client.telephone'] = 'Le numéro doit avoir 9 chiffres et commencer par 6 (ex. 620 00 00 00).';
    if (form.quartier.trim().length < 2) locales['client.quartier'] = 'Indiquez votre quartier.';
    if (form.details.trim().length < 10) locales['client.details'] = 'Décrivez où livrer : un repère, une rue, la couleur du portail…';
    if (Object.keys(locales).length) {
      setErreurs(locales);
      setMessages([]);
      return;
    }
    const client = { nom: form.nom.trim(), telephone: form.telephone.trim() };
    for (const c of ['email', 'ville', 'quartier', 'details']) if (form[c].trim()) client[c] = form[c].trim();

    setEnvoi(true);
    setErreurs({});
    setMessages([]);
    const recap = items.map((l) => ({ ...l }));
    try {
      const reponse = await passerCommande(
        slug,
        { client, mode_paiement: mode, total_attendu: total, articles: items.map((l) => ({ produit_id: l.produit_id, quantite: l.quantite })) },
        { silencieux: true }
      );
      const c = reponse.commande || {};
      retenirCommande(slug, { jeton: c.jeton_suivi, reference: c.reference, montant_total: c.montant_total, cree_le: c.cree_le });
      navigate(`/b/${slug}/commande/confirmation`, { state: { ...reponse, articles: recap } });
      vider(); // seulement après le succès, et seulement le panier de cette boutique
    } catch (err) {
      traiterErreur(err);
      setEnvoi(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        {messages.length > 0 && (
          <div role="alert" className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm space-y-1 mb-6">
            {messages.map((m) => <p key={m}>{m}</p>)}
          </div>
        )}
        <h1 className="font-titre-vitrine text-2xl md:text-3xl font-semibold text-stone-900 mb-2">Votre panier est vide</h1>
        <Link to={`/b/${slug}/produits`} className="text-boutique font-semibold hover:underline">Voir les produits</Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <h1 className="font-titre-vitrine text-3xl md:text-4xl font-semibold text-stone-900 mb-6">Finaliser ma commande</h1>
      <form onSubmit={soumettre} noValidate className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-5 bg-white rounded-3xl border border-stone-100 shadow-sm p-6">
          {messages.length > 0 && (
            <div role="alert" className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm space-y-1">
              {messages.map((m) => <p key={m}>{m}</p>)}
            </div>
          )}
          <Champ id="nom" label="Nom complet *" erreur={erreurs['client.nom']}>
            <input id="nom" className={CHAMP} value={form.nom} onChange={maj('nom')} autoComplete="name" />
          </Champ>
          <Champ id="telephone" label="Téléphone *" erreur={erreurs['client.telephone']}>
            <ChampTelephone id="telephone" className={CHAMP} value={form.telephone} onChange={(v) => setForm((f) => ({ ...f, telephone: v }))} />
          </Champ>
          <div className="grid sm:grid-cols-2 gap-5">
            <Champ id="ville" label="Ville" erreur={erreurs['client.ville']}>
              <input id="ville" className={CHAMP} value={form.ville} onChange={maj('ville')} />
            </Champ>
            <Champ id="quartier" label="Quartier *" erreur={erreurs['client.quartier']}>
              <input id="quartier" className={CHAMP} value={form.quartier} onChange={maj('quartier')} placeholder="Ex. : Kaloum, Ratoma…" />
            </Champ>
          </div>
          <Champ id="details" label="Où livrer votre commande ? *" aide="Un repère, la rue, la couleur du portail… pour que le livreur vous trouve." erreur={erreurs['client.details']}>
            <textarea id="details" rows={3} className={CHAMP} value={form.details} onChange={maj('details')} placeholder="Ex. : près de la mosquée de Coronthie, maison au portail bleu" />
          </Champ>
          <Champ id="email" label="Email (facultatif)" aide="pour recevoir le suivi par email" erreur={erreurs['client.email']}>
            <input id="email" type="email" className={CHAMP} value={form.email} onChange={maj('email')} autoComplete="email" />
          </Champ>

          <fieldset>
            <legend className="text-sm font-semibold text-gray-700 mb-2">Mode de paiement</legend>
            <div className="space-y-2">
              {moyens.map(({ type, numero }) => (
                <label key={type} className="flex items-center gap-3 p-3 border border-stone-200 rounded-xl cursor-pointer has-[:checked]:border-boutique">
                  <input type="radio" name="mode_paiement" value={type} checked={mode === type} onChange={() => setMode(type)} />
                  <span className="text-sm text-gray-700">
                    {libelleMoyen(type)}{numero && type !== 'especes_livraison' ? ` — ${numero}` : ''}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <aside className="bg-white rounded-3xl border border-stone-100 shadow-sm p-6 sm:p-8 h-fit">
          <h2 className="font-titre-vitrine text-xl font-semibold text-stone-900 mb-4">Récapitulatif</h2>
          <ul className="space-y-2 text-sm text-gray-700 mb-4">
            {items.map((l) => (
              <li key={l.produit_id} className="flex justify-between gap-3">
                <span>{l.nom} × {l.quantite}</span>
                <span className="whitespace-nowrap">{formatPrice(l.prix * l.quantite)}</span>
              </li>
            ))}
          </ul>
          <div className="flex justify-between text-lg font-bold text-stone-900 border-t border-gray-100 pt-4 mb-6">
            <span>Total</span>
            <span className="text-boutique">{formatPrice(total)}</span>
          </div>
          <button type="submit" disabled={envoi} className="w-full bg-boutique text-sur-boutique font-semibold py-3.5 rounded-full hover:opacity-90 disabled:opacity-60 transition-opacity">
            {envoi ? 'Envoi…' : 'Confirmer la commande'}
          </button>
        </aside>
      </form>
    </div>
  );
};

export default Commande;
