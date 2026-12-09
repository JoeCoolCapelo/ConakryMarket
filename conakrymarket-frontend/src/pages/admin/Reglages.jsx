import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FiSettings, FiSearch, FiArrowUp, FiArrowDown, FiX } from 'react-icons/fi';
import { lireReglages, modifierReglages, listerBoutiques, lireBoutique } from '../../services/admin';
import { erreursParChamp } from '../../utils/erreursChamps';
import { Alerte, BOUTON, CHAMP, Chargement, SILENCIEUX, texteErreur } from '../../components/admin/commun';

const MAX_VITRINES = 12;

const Bloc = ({ titre, description, children }) => (
  <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6">
    <h2 className="text-lg font-bold text-accent-dark">{titre}</h2>
    {description && <p className="text-sm text-gray-500 mb-4">{description}</p>}
    <div className={description ? '' : 'mt-4'}>{children}</div>
  </section>
);

// Les réglages ne renvoient que les identifiants des vitrines : les noms viennent de la fiche de chaque boutique.
const avecNoms = (ids) => Promise.all(ids.map((id) => lireBoutique(id)
  .then((d) => ({ id, nom: d.boutique.nom }))
  .catch(() => ({ id, nom: `Boutique ${id.slice(0, 8)}` }))));

const Reglages = () => {
  const [valeurs, setValeurs] = useState(null);
  const [vitrines, setVitrines] = useState([]); // [{ id, nom }] dans l'ordre d'affichage
  const [erreurChargement, setErreurChargement] = useState(false);
  const [recherche, setRecherche] = useState('');
  const [resultats, setResultats] = useState(null);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState('');
  const [champs, setChamps] = useState({});

  useEffect(() => {
    let annule = false;
    lireReglages()
      .then(async (d) => {
        const r = d.reglages;
        const noms = await avecNoms(r.boutiques_vitrines || []);
        if (annule) return;
        setValeurs({
          duree_essai_jours: String(r.duree_essai_jours), seuil_alerte_jours: String(r.seuil_alerte_jours),
          numero_orange_money_plateforme: r.numero_orange_money_plateforme || '',
        });
        setVitrines(noms);
      })
      .catch(() => !annule && setErreurChargement(true));
    return () => { annule = true; };
  }, []);

  const chercher = async (e) => {
    e.preventDefault();
    if (!recherche.trim()) { setResultats(null); return; }
    try {
      const d = await listerBoutiques({ q: recherche.trim() });
      setResultats(d.boutiques);
    } catch {
      setErreur('Recherche impossible.');
    }
  };

  const ajouter = (b) => setVitrines((v) => (v.length >= MAX_VITRINES || v.some((x) => x.id === b.id) ? v : [...v, { id: b.id, nom: b.nom }]));
  const retirer = (id) => setVitrines((v) => v.filter((x) => x.id !== id));
  const deplacer = (index, sens) => setVitrines((v) => {
    const cible = index + sens;
    if (cible < 0 || cible >= v.length) return v;
    const copie = [...v];
    [copie[index], copie[cible]] = [copie[cible], copie[index]];
    return copie;
  });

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
        boutiques_vitrines: vitrines.map((v) => v.id),
      }, SILENCIEUX);
      setValeurs((v) => ({ ...v, numero_orange_money_plateforme: d.reglages.numero_orange_money_plateforme || '' }));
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
  const complet = vitrines.length >= MAX_VITRINES;

  return (
    <form onSubmit={enregistrer} className="max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center text-primary"><FiSettings size={24} /></div>
        <div>
          <h1 className="text-3xl font-black text-accent-dark">Réglages de la plateforme</h1>
          <p className="text-gray-500 mt-0.5 text-sm">Essai, alertes, paiement et boutiques mises en avant.</p>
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

      <Bloc titre="Boutiques vitrines" description={`Boutiques mises en avant sur la page d'accueil (${vitrines.length} sur ${MAX_VITRINES}).`}>
        {vitrines.length === 0 ? (
          <p className="text-sm text-gray-500 mb-4">Aucune boutique vitrine.</p>
        ) : (
          <ol className="space-y-2 mb-4">
            {vitrines.map((v, i) => (
              <li key={v.id} className="flex items-center gap-2 bg-gray-50 rounded-xl px-3 py-2">
                <span className="text-xs font-bold text-gray-400 w-5">{i + 1}</span>
                <span className="flex-1 text-sm font-semibold text-gray-800 truncate">{v.nom}</span>
                <button type="button" aria-label={`Monter ${v.nom}`} disabled={i === 0} onClick={() => deplacer(i, -1)} className="p-1.5 text-gray-500 hover:text-primary disabled:opacity-30"><FiArrowUp size={16} /></button>
                <button type="button" aria-label={`Descendre ${v.nom}`} disabled={i === vitrines.length - 1} onClick={() => deplacer(i, 1)} className="p-1.5 text-gray-500 hover:text-primary disabled:opacity-30"><FiArrowDown size={16} /></button>
                <button type="button" aria-label={`Retirer ${v.nom}`} onClick={() => retirer(v.id)} className="p-1.5 text-gray-500 hover:text-red-600"><FiX size={16} /></button>
              </li>
            ))}
          </ol>
        )}
        {champs.boutiques_vitrines && <p className="text-sm text-red-600 mb-2">{champs.boutiques_vitrines}</p>}

        {complet && <p className="text-sm text-orange-700 mb-3">{MAX_VITRINES} boutiques vitrines au maximum : retirez-en une pour en ajouter une autre.</p>}
        <div role="search" className="relative flex gap-2">
          <div className="relative flex-1">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="search" aria-label="Rechercher une boutique à mettre en vitrine" value={recherche} onChange={(e) => setRecherche(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') chercher(e); }} placeholder="Nom, slug ou email du propriétaire..."
              className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
            />
          </div>
          <button type="button" onClick={chercher} className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:border-primary">Rechercher</button>
        </div>
        {resultats && (
          resultats.length === 0 ? <p className="text-sm text-gray-500 mt-3">Aucune boutique trouvée.</p> : (
            <ul className="mt-3 space-y-2">
              {resultats.map((b) => {
                const dejaLa = vitrines.some((v) => v.id === b.id);
                return (
                  <li key={b.id} className="flex items-center gap-2 border border-gray-100 rounded-xl px-3 py-2">
                    <span className="flex-1 text-sm text-gray-800 truncate">{b.nom} <span className="text-gray-400">/b/{b.slug}</span></span>
                    <button type="button" disabled={dejaLa || complet} onClick={() => ajouter(b)} className="text-sm font-bold text-primary disabled:text-gray-400">{dejaLa ? 'Déjà ajoutée' : 'Ajouter'}</button>
                  </li>
                );
              })}
            </ul>
          )
        )}
      </Bloc>

      <button type="submit" disabled={occupe} className={BOUTON}>Enregistrer</button>
    </form>
  );
};

export default Reglages;
