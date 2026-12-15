import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FiSettings } from 'react-icons/fi';
import { lireReglages, modifierReglages } from '../../services/admin';
import { erreursParChamp } from '../../utils/erreursChamps';
import { Alerte, BOUTON, CHAMP, Chargement, SILENCIEUX, texteErreur } from '../../components/admin/commun';

// Contact affiché dans le pied de page du site ConakryMarket (vide = ligne masquée).
const CHAMPS_CONTACT = [
  { nom: 'contact_adresse', libelle: 'Adresse', type: 'text', exemple: 'Kaloum, Conakry, République de Guinée', max: 200 },
  { nom: 'contact_telephone', libelle: 'Téléphone', type: 'tel', exemple: '+224 620 00 00 00' },
  { nom: 'contact_email', libelle: 'Email', type: 'email', exemple: 'contact@conakrymarket.com', max: 200 },
];
const NOMS_CONTACT = CHAMPS_CONTACT.map((c) => c.nom);

// Pages légales du pied de page : texte simple, mis en forme par TexteLegal.
const CHAMPS_LEGAUX = [
  { nom: 'texte_conditions', libelle: 'Conditions générales', lien: '/conditions-generales' },
  { nom: 'texte_confidentialite', libelle: 'Politique de confidentialité', lien: '/confidentialite' },
];
const NOMS_LEGAUX = CHAMPS_LEGAUX.map((c) => c.nom);
const NOMS_TEXTES = [...NOMS_CONTACT, ...NOMS_LEGAUX];

const Bloc = ({ titre, description, children }) => (
  <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6">
    <h2 className="text-lg font-bold text-accent-dark">{titre}</h2>
    {description && <p className="text-sm text-gray-500 mb-4">{description}</p>}
    <div className={description ? '' : 'mt-4'}>{children}</div>
  </section>
);

const Reglages = () => {
  const [valeurs, setValeurs] = useState(null);
  const [erreurChargement, setErreurChargement] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState('');
  const [champs, setChamps] = useState({});

  useEffect(() => {
    let annule = false;
    lireReglages()
      .then((d) => {
        const r = d.reglages;
        if (annule) return;
        setValeurs({
          duree_essai_jours: String(r.duree_essai_jours), seuil_alerte_jours: String(r.seuil_alerte_jours),
          numero_orange_money_plateforme: r.numero_orange_money_plateforme || '',
          ...Object.fromEntries(NOMS_TEXTES.map((n) => [n, r[n] || ''])),
        });
      })
      .catch(() => !annule && setErreurChargement(true));
    return () => { annule = true; };
  }, []);

  const enregistrer = async (e) => {
    e.preventDefault();
    setOccupe(true);
    setErreur('');
    setChamps({});
    try {
      const d = await modifierReglages({
        duree_essai_jours: Number(valeurs.duree_essai_jours),
        seuil_alerte_jours: Number(valeurs.seuil_alerte_jours),
        numero_orange_money_plateforme: valeurs.numero_orange_money_plateforme.trim(),
        ...Object.fromEntries(NOMS_TEXTES.map((n) => [n, valeurs[n].trim()])),
      }, SILENCIEUX);
      // Valeurs normalisées par le serveur (numéros en +224…, email en minuscules).
      setValeurs((v) => ({
        ...v,
        numero_orange_money_plateforme: d.reglages.numero_orange_money_plateforme || '',
        ...Object.fromEntries(NOMS_TEXTES.map((n) => [n, d.reglages[n] || ''])),
      }));
      toast.success('Réglages enregistrés');
    } catch (err) {
      setErreur(texteErreur(err, 'Enregistrement impossible.'));
      setChamps(erreursParChamp(err));
    } finally {
      setOccupe(false);
    }
  };

  if (erreurChargement) return <p role="alert" className="text-center text-red-600 py-16">Impossible de charger les réglages.</p>;
  if (!valeurs) return <Chargement />;

  const maj = (nom) => (e) => setValeurs((v) => ({ ...v, [nom]: e.target.value }));

  return (
    <form onSubmit={enregistrer} className="max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center text-primary"><FiSettings size={24} /></div>
        <div>
          <h1 className="text-3xl font-black text-accent-dark">Réglages de la plateforme</h1>
          <p className="text-gray-500 mt-0.5 text-sm">Essai, alertes, paiement, contact et pages légales du site.</p>
        </div>
      </div>

      <Alerte texte={erreur} />

      <Bloc titre="Abonnements">
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="reglage-essai" className="block text-sm font-bold text-gray-700 mb-1">Durée d'essai (jours)</label>
            <input id="reglage-essai" type="number" min={1} max={90} required value={valeurs.duree_essai_jours} onChange={maj('duree_essai_jours')} className={CHAMP} />
            {champs.duree_essai_jours && <p className="text-sm text-red-600 mt-1">{champs.duree_essai_jours}</p>}
          </div>
          <div>
            <label htmlFor="reglage-seuil" className="block text-sm font-bold text-gray-700 mb-1">Seuil d'alerte (jours avant l'échéance)</label>
            <input id="reglage-seuil" type="number" min={1} max={30} required value={valeurs.seuil_alerte_jours} onChange={maj('seuil_alerte_jours')} className={CHAMP} />
            {champs.seuil_alerte_jours && <p className="text-sm text-red-600 mt-1">{champs.seuil_alerte_jours}</p>}
          </div>
        </div>
      </Bloc>

      <Bloc titre="Paiement" description="Numéro Orange Money affiché aux marchands pour régler leur abonnement. Vide : paiement désactivé.">
        <label htmlFor="reglage-orange" className="block text-sm font-bold text-gray-700 mb-1">Numéro Orange Money de la plateforme</label>
        <input id="reglage-orange" type="tel" value={valeurs.numero_orange_money_plateforme} onChange={maj('numero_orange_money_plateforme')} className={CHAMP} />
        {champs.numero_orange_money_plateforme && <p className="text-sm text-red-600 mt-1">{champs.numero_orange_money_plateforme}</p>}
      </Bloc>

      <Bloc titre="Contact du site" description="Affiché dans le pied de page de ConakryMarket. Laissez un champ vide pour le masquer.">
        <div className="space-y-4">
          {CHAMPS_CONTACT.map((c) => (
            <div key={c.nom}>
              <label htmlFor={`reglage-${c.nom}`} className="block text-sm font-bold text-gray-700 mb-1">{c.libelle}</label>
              <input
                id={`reglage-${c.nom}`} type={c.type} maxLength={c.max} placeholder={c.exemple}
                value={valeurs[c.nom]} onChange={maj(c.nom)} className={CHAMP}
              />
              {champs[c.nom] && <p className="text-sm text-red-600 mt-1">{champs[c.nom]}</p>}
            </div>
          ))}
        </div>
      </Bloc>

      <Bloc
        titre="Pages légales"
        description="Textes des liens « Conditions générales » et « Confidentialité » du pied de page. Un modèle de départ est fourni : adaptez-le à votre activité. Laissez une ligne vide entre deux paragraphes ; « ## » en début de ligne crée un intertitre, « - » un élément de liste."
      >
        <div className="space-y-6">
          {CHAMPS_LEGAUX.map((c) => (
            <div key={c.nom}>
              <div className="flex items-baseline justify-between gap-3 mb-1">
                <label htmlFor={`reglage-${c.nom}`} className="block text-sm font-bold text-gray-700">{c.libelle}</label>
                <a href={c.lien} target="_blank" rel="noreferrer" className="text-sm font-semibold text-primary hover:underline">Voir la page</a>
              </div>
              <textarea
                id={`reglage-${c.nom}`} rows={12} maxLength={30000} required
                value={valeurs[c.nom]} onChange={maj(c.nom)} className={`${CHAMP} font-mono text-sm`}
              />
              {champs[c.nom] && <p className="text-sm text-red-600 mt-1">{champs[c.nom]}</p>}
            </div>
          ))}
        </div>
      </Bloc>

      <button type="submit" disabled={occupe} className={BOUTON}>Enregistrer</button>
    </form>
  );
};

export default Reglages;
