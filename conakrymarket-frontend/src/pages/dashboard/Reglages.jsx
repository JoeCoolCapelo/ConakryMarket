import React, { useEffect, useState } from 'react';
import { FiExternalLink } from 'react-icons/fi';
import { useOutletContext } from 'react-router-dom';
import toast from 'react-hot-toast';
import { modifierBoutique, changerSlug, remplacerMoyensPaiement } from '../../services/marchand';
import { erreursParChamp } from '../../utils/erreursChamps';
import { migrerLienPartage } from '../../utils/lienPartage';
import { libelleMoyen } from '../../components/vitrine/InstructionsPaiement';
import TeleverseurImage from '../../components/dashboard/TeleverseurImage';
import PartagerLien from '../../components/dashboard/PartagerLien';
import ChampTelephone from '../../components/formulaires/ChampTelephone';

const SILENCIEUX = { silencieux: true };
const MOYENS = ['especes_livraison', 'orange_money', 'mtn_momo'];
const CHAMPS_INFO = [
  { nom: 'nom', libelle: 'Nom de la boutique', requis: true },
  { nom: 'description', libelle: 'Description', multiligne: true },
  { nom: 'telephone', libelle: 'Téléphone' },
  { nom: 'whatsapp', libelle: 'WhatsApp' },
  { nom: 'adresse', libelle: 'Adresse' },
  { nom: 'ville', libelle: 'Ville' },
];
const CHAMPS_ACCUEIL = [
  { nom: 'titre_accueil', libelle: "Titre d'accroche", max: 120, aide: 'Le grand texte sur la photo. Vide : le nom de la boutique.' },
  { nom: 'sous_titre_accueil', libelle: 'Sous-titre', max: 300, multiligne: true },
  { nom: 'texte_bouton_accueil', libelle: 'Texte du bouton', max: 40, aide: 'Vide : « Voir la collection ».' },
];
const CHAMPS_RESEAUX = [
  { nom: 'facebook_url', libelle: 'Facebook', aide: 'Adresse de votre page ou votre pseudo.', exemple: 'facebook.com/ma-boutique' },
  { nom: 'instagram_url', libelle: 'Instagram', exemple: '@ma.boutique' },
  { nom: 'tiktok_url', libelle: 'TikTok', exemple: '@maboutique' },
  { nom: 'email_contact', libelle: 'Email de contact', type: 'email', exemple: 'contact@maboutique.gn' },
];
const CHAMPS_PRATIQUES = [
  { nom: 'horaires', libelle: "Horaires d'ouverture", max: 500, multiligne: true, exemple: 'Lundi au samedi, 9 h – 19 h' },
  { nom: 'infos_livraison', libelle: 'Livraison', max: 1000, multiligne: true, exemple: 'Conakry : livré en 24 h. Intérieur du pays : 2 à 4 jours.' },
];
const CADRAGES = [['haut', 'Haut'], ['centre', 'Centre'], ['bas', 'Bas']];
const ASSOMBRISSEMENTS = [['leger', 'Léger'], ['moyen', 'Moyen'], ['fort', 'Fort']];
const MAX_PHOTOS_ACCUEIL = 5;
const valeursDe = (boutique, champs) => Object.fromEntries(champs.map(({ nom }) => [nom, boutique[nom] ?? '']));
const HEX = /^#[0-9a-fA-F]{6}$/;
const CHAMP = 'w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary';
const BOUTON = 'bg-primary hover:bg-primary-dark text-white px-5 py-2.5 rounded-xl font-bold disabled:opacity-60';

const Bloc = ({ titre, description, children }) => (
  <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6">
    <h2 className="text-lg font-bold text-accent-dark">{titre}</h2>
    {description && <p className="text-sm text-gray-500 mb-4">{description}</p>}
    <div className={description ? '' : 'mt-4'}>{children}</div>
  </section>
);

// Choix parmi quelques options, en pastilles (cadrage, assombrissement).
const Pastilles = ({ legende, options, valeur, onChange }) => (
  <fieldset>
    <legend className="block text-sm font-bold text-gray-700 mb-2">{legende}</legend>
    <div className="flex flex-wrap gap-2">
      {options.map(([v, libelle]) => (
        <label key={v} className={`cursor-pointer rounded-full border px-4 py-1.5 text-sm font-bold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/40 ${valeur === v ? 'bg-primary border-primary text-white' : 'bg-white border-gray-200 text-gray-700 hover:border-primary'}`}>
          <input type="radio" name={legende} value={v} checked={valeur === v} onChange={() => onChange(v)} className="sr-only" />
          {libelle}
        </label>
      ))}
    </div>
  </fieldset>
);

const Alerte = ({ texte }) => (texte ? <p role="alert" className="mb-3 bg-red-50 border border-red-100 text-red-700 text-sm rounded-xl px-4 py-3">{texte}</p> : null);

const texteErreur = (err, defaut) => {
  const data = err?.response?.data;
  return data?.code === 'VALIDATION' ? 'Certains champs sont invalides.' : data?.message || defaut;
};

// Ne se monte qu'une fois les données de la boutique reçues : les formulaires s'initialisent depuis elles ;
// `slugActuel` suit la boutique à jour (changement d'adresse).
const Formulaires = ({ donnees, slugActuel, fusionnerDonnees, aPartage }) => {
  const { boutique } = donnees;

  const [info, setInfo] = useState(() => Object.fromEntries(CHAMPS_INFO.map(({ nom }) => [nom, boutique[nom] ?? ''])));
  const [apparence, setApparence] = useState({ logo_url: boutique.logo_url || null, couleur_principale: boutique.couleur_principale || '#EA580C' });
  const [accueil, setAccueil] = useState(() => ({
    ...valeursDe(boutique, CHAMPS_ACCUEIL),
    // Boutiques d'avant le défilement : leur bannière est la première photo.
    photos_accueil: boutique.photos_accueil?.length ? boutique.photos_accueil : (boutique.banniere_url ? [boutique.banniere_url] : []),
    cadrage_accueil: boutique.cadrage_accueil || 'centre',
    assombrissement_accueil: boutique.assombrissement_accueil || 'moyen',
  }));
  const [reseaux, setReseaux] = useState(() => valeursDe(boutique, CHAMPS_RESEAUX));
  const [pratiques, setPratiques] = useState(() => valeursDe(boutique, CHAMPS_PRATIQUES));
  const [slug, setSlug] = useState(boutique.slug);
  const [moyens, setMoyens] = useState(() => Object.fromEntries(MOYENS.map((type) => {
    const m = (donnees.moyens_paiement || []).find((x) => x.type === type);
    return [type, { actif: !!m?.actif, numero: m?.numero || '' }];
  })));
  const [etat, setEtat] = useState({}); // { [bloc]: { erreur, champs } }
  const [occupe, setOccupe] = useState('');

  const executer = async (bloc, action, succes, echec) => {
    setOccupe(bloc);
    setEtat((e) => ({ ...e, [bloc]: {} }));
    try {
      await action();
      toast.success(succes);
    } catch (err) {
      setEtat((e) => ({ ...e, [bloc]: { erreur: texteErreur(err, echec), champs: erreursParChamp(err) } }));
    } finally {
      setOccupe('');
    }
  };

  const enregistrer = (bloc, corps, succes) => executer(bloc, async () => {
    const d = await modifierBoutique(corps, SILENCIEUX);
    fusionnerDonnees({ boutique: d.boutique });
  }, succes, 'Enregistrement impossible.');

  const enregistrerInfo = (e) => {
    e.preventDefault();
    return enregistrer('info', info, 'Informations enregistrées');
  };

  const enregistrerApparence = (e) => {
    e.preventDefault();
    return enregistrer('apparence', apparence, 'Apparence enregistrée');
  };

  // Les liens reviennent normalisés par le serveur (pseudo → adresse complète) : on les affiche tels quels.
  const enregistrerSimple = (bloc, valeurs, setter, champs, succes) => (e) => {
    e.preventDefault();
    return executer(bloc, async () => {
      const d = await modifierBoutique(valeurs, SILENCIEUX);
      fusionnerDonnees({ boutique: d.boutique });
      if (setter) setter((v) => ({ ...v, ...valeursDe(d.boutique, champs) }));
    }, succes, 'Enregistrement impossible.');
  };

  const changerAdresse = (e) => {
    e.preventDefault();
    const nouveau = slug.trim().toLowerCase();
    const ancien = slugActuel;
    if (!nouveau || nouveau === ancien) return undefined;
    if (!window.confirm(`L'ancien lien /b/${ancien} cessera de fonctionner. Les liens déjà partagés ne mèneront plus à votre boutique. Continuer ?`)) return undefined;
    return executer('lien', async () => {
      const d = await changerSlug({ slug: nouveau }, SILENCIEUX);
      migrerLienPartage(ancien, d.slug);
      fusionnerDonnees({ boutique: { slug: d.slug }, lien: d.lien });
      setSlug(d.slug);
    }, 'Adresse modifiée', "Changement d'adresse impossible.");
  };

  const enregistrerMoyens = (e) => {
    e.preventDefault();
    const corps = {
      moyens: MOYENS.map((type) => {
        const { actif, numero } = moyens[type];
        return { type, numero: type === 'especes_livraison' ? null : numero.trim() || null, actif };
      }),
    };
    return executer('moyens', async () => {
      const d = await remplacerMoyensPaiement(corps, SILENCIEUX);
      fusionnerDonnees({ moyens_paiement: d.moyens_paiement });
    }, 'Moyens de paiement enregistrés', 'Enregistrement impossible.');
  };

  const champsTexte = (bloc, champs, valeurs, setter) => champs.map(({ nom, libelle, multiligne, max, aide, exemple, type = 'text' }) => (
    <div key={nom}>
      <label htmlFor={`${bloc}-${nom}`} className="block text-sm font-bold text-gray-700 mb-1">{libelle}</label>
      {multiligne ? (
        <textarea id={`${bloc}-${nom}`} rows={3} maxLength={max} placeholder={exemple} value={valeurs[nom]} onChange={(e) => setter({ ...valeurs, [nom]: e.target.value })} className={CHAMP} />
      ) : (
        <input id={`${bloc}-${nom}`} type={type} maxLength={max} placeholder={exemple} value={valeurs[nom]} onChange={(e) => setter({ ...valeurs, [nom]: e.target.value })} className={CHAMP} />
      )}
      {aide && <p className="text-xs text-gray-500 mt-1">{aide}</p>}
      {erreurChamp(bloc, nom) && <p className="text-sm text-red-600 mt-1">{erreurChamp(bloc, nom)}</p>}
    </div>
  ));

  const majMoyen = (type, partiel) => setMoyens((m) => ({ ...m, [type]: { ...m[type], ...partiel } }));
  const erreurChamp = (bloc, champ) => etat[bloc]?.champs?.[champ];

  return (
    <>
      <Bloc titre="Informations" description="Ces informations s'affichent sur votre vitrine.">
        <form onSubmit={enregistrerInfo} className="space-y-4">
          <Alerte texte={etat.info?.erreur} />
          {CHAMPS_INFO.map(({ nom, libelle, requis, multiligne }) => (
            <div key={nom}>
              <label htmlFor={`info-${nom}`} className="block text-sm font-bold text-gray-700 mb-1">{libelle}</label>
              {multiligne ? (
                <textarea id={`info-${nom}`} rows={3} maxLength={1000} value={info[nom]} onChange={(e) => setInfo({ ...info, [nom]: e.target.value })} className={CHAMP} />
              ) : (
                <input id={`info-${nom}`} type="text" required={requis} value={info[nom]} onChange={(e) => setInfo({ ...info, [nom]: e.target.value })} className={CHAMP} />
              )}
              {erreurChamp('info', nom) && <p className="text-sm text-red-600 mt-1">{erreurChamp('info', nom)}</p>}
            </div>
          ))}
          <button type="submit" disabled={occupe === 'info'} className={BOUTON}>Enregistrer les informations</button>
        </form>
      </Bloc>

      <Bloc titre="Accueil de la vitrine" description="La première chose que voient vos clients en ouvrant votre lien.">
        <form onSubmit={enregistrerSimple('accueil', accueil, setAccueil, CHAMPS_ACCUEIL, "Accueil enregistré")} className="space-y-5">
          <Alerte texte={etat.accueil?.erreur} />
          <div>
            <p className="text-sm font-bold text-gray-700 mb-1">Photos de l'accueil</p>
            <p className="text-xs text-gray-500 mb-2">Jusqu'à {MAX_PHOTOS_ACCUEIL} photos. Avec plusieurs photos, elles défilent toutes seules ; la première s'affiche en premier.</p>
            <TeleverseurImage
              id="televerseur-accueil" max={MAX_PHOTOS_ACCUEIL} ordonnable images={accueil.photos_accueil}
              onChange={(l) => setAccueil({ ...accueil, photos_accueil: l })} erreur={erreurChamp('accueil', 'photos_accueil')}
            />
          </div>
          <Pastilles legende="Cadrage des photos" options={CADRAGES} valeur={accueil.cadrage_accueil} onChange={(v) => setAccueil({ ...accueil, cadrage_accueil: v })} />
          <Pastilles legende="Assombrissement sous le texte" options={ASSOMBRISSEMENTS} valeur={accueil.assombrissement_accueil} onChange={(v) => setAccueil({ ...accueil, assombrissement_accueil: v })} />
          {champsTexte('accueil', CHAMPS_ACCUEIL, accueil, setAccueil)}
          <button type="submit" disabled={occupe === 'accueil'} className={BOUTON}>Enregistrer l'accueil</button>
        </form>
      </Bloc>

      <Bloc titre="Réseaux sociaux et contact" description="Affichés en icônes au bas de votre vitrine.">
        <form onSubmit={enregistrerSimple('reseaux', reseaux, setReseaux, CHAMPS_RESEAUX, 'Réseaux enregistrés')} className="space-y-4">
          <Alerte texte={etat.reseaux?.erreur} />
          {champsTexte('reseaux', CHAMPS_RESEAUX, reseaux, setReseaux)}
          <button type="submit" disabled={occupe === 'reseaux'} className={BOUTON}>Enregistrer les réseaux</button>
        </form>
      </Bloc>

      <Bloc titre="Infos pratiques" description="Horaires et livraison, affichés sur l'accueil et au bas de votre vitrine.">
        <form onSubmit={enregistrerSimple('pratiques', pratiques, setPratiques, CHAMPS_PRATIQUES, 'Infos pratiques enregistrées')} className="space-y-4">
          <Alerte texte={etat.pratiques?.erreur} />
          {champsTexte('pratiques', CHAMPS_PRATIQUES, pratiques, setPratiques)}
          <button type="submit" disabled={occupe === 'pratiques'} className={BOUTON}>Enregistrer les infos pratiques</button>
        </form>
      </Bloc>

      <Bloc titre="Apparence" description="Logo et couleur de votre vitrine.">
        <form onSubmit={enregistrerApparence} className="space-y-5">
          <Alerte texte={etat.apparence?.erreur} />
          <div>
            <p className="text-sm font-bold text-gray-700 mb-2">Logo</p>
            <TeleverseurImage id="televerseur-logo" max={1} images={apparence.logo_url ? [apparence.logo_url] : []} onChange={(l) => setApparence({ ...apparence, logo_url: l[0] || null })} erreur={erreurChamp('apparence', 'logo_url')} />
          </div>
          <div>
            <label htmlFor="couleur-selecteur" className="block text-sm font-bold text-gray-700 mb-2">Couleur principale</label>
            <div className="flex items-center gap-3">
              <input
                id="couleur-selecteur" type="color" aria-label="Couleur principale"
                value={HEX.test(apparence.couleur_principale) ? apparence.couleur_principale : '#000000'}
                onChange={(e) => setApparence({ ...apparence, couleur_principale: e.target.value })}
                className="h-11 w-14 rounded-lg border border-gray-200 bg-white cursor-pointer"
              />
              <input
                type="text" aria-label="Code hexadécimal" maxLength={7} value={apparence.couleur_principale}
                onChange={(e) => setApparence({ ...apparence, couleur_principale: e.target.value })}
                className={`${CHAMP} max-w-[10rem] font-mono`}
              />
            </div>
            {erreurChamp('apparence', 'couleur_principale') && <p className="text-sm text-red-600 mt-1">{erreurChamp('apparence', 'couleur_principale')}</p>}
          </div>
          <button type="submit" disabled={occupe === 'apparence'} className={BOUTON}>Enregistrer l'apparence</button>
        </form>
      </Bloc>

      <Bloc titre="Lien de la boutique" description="L'adresse que vous partagez avec vos clients.">
        <form onSubmit={changerAdresse} className="space-y-3">
          <Alerte texte={etat.lien?.erreur} />
          <label htmlFor="slug" className="block text-sm font-bold text-gray-700">Adresse de la boutique</label>
          <div className="flex items-center gap-2">
            <span className="text-gray-500 text-sm">{window.location.origin}/b/</span>
            <input id="slug" type="text" value={slug} maxLength={40} onChange={(e) => setSlug(e.target.value)} className={CHAMP} />
          </div>
          <p className="text-xs text-gray-500">3 à 40 caractères : lettres minuscules, chiffres et tirets. L'ancien lien cessera de fonctionner.</p>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={occupe === 'lien' || !slug.trim() || slug.trim().toLowerCase() === slugActuel} className={BOUTON}>Changer l'adresse</button>
            <PartagerLien slug={slugActuel} nom={donnees?.boutique?.nom} onPartage={aPartage} />
          </div>
        </form>
      </Bloc>

      <Bloc titre="Moyens de paiement" description="Proposés à vos clients au moment de commander.">
        <form onSubmit={enregistrerMoyens} className="space-y-4">
          <Alerte texte={etat.moyens?.erreur} />
          {MOYENS.map((type, i) => {
            const libelle = libelleMoyen(type);
            return (
              <div key={type} className="border border-gray-100 rounded-xl p-4">
                <label className="flex items-center gap-3 font-bold text-gray-800">
                  <input type="checkbox" aria-label={`Activer ${libelle}`} checked={moyens[type].actif} onChange={(e) => majMoyen(type, { actif: e.target.checked })} className="h-4 w-4 accent-primary" />
                  {libelle}
                </label>
                {type !== 'especes_livraison' && (
                  <div className="mt-3">
                    <ChampTelephone
                      aria-label={`Numéro ${libelle}`} value={moyens[type].numero}
                      onChange={(v) => majMoyen(type, { numero: v })} className={CHAMP}
                    />
                    {erreurChamp('moyens', `moyens.${i}.numero`) && <p className="text-sm text-red-600 mt-1">{erreurChamp('moyens', `moyens.${i}.numero`)}</p>}
                  </div>
                )}
              </div>
            );
          })}
          <button type="submit" disabled={occupe === 'moyens'} className={BOUTON}>Enregistrer les moyens de paiement</button>
        </form>
      </Bloc>
    </>
  );
};

const Reglages = () => {
  const { donnees, fusionnerDonnees, aPartage } = useOutletContext() || {};

  // Les formulaires ne se réinitialisent pas quand le layout recharge la boutique : seul le premier chargement compte.
  const [pret, setPret] = useState(null);
  useEffect(() => {
    if (donnees && !pret) setPret(donnees);
  }, [donnees, pret]);

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-black text-accent-dark mb-2">Réglages</h1>
          <p className="text-gray-500">Personnalisez votre boutique.</p>
        </div>
        {donnees?.boutique?.slug && (
          <a href={`/b/${donnees.boutique.slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-bold text-gray-700 hover:border-primary hover:text-primary">
            Voir ma vitrine <FiExternalLink aria-hidden="true" />
          </a>
        )}
      </div>
      {pret ? <Formulaires donnees={pret} slugActuel={donnees?.boutique?.slug ?? pret.boutique.slug} fusionnerDonnees={fusionnerDonnees} aPartage={aPartage} /> : <div className="text-center text-gray-500 py-12">Chargement…</div>}
    </div>
  );
};

export default Reglages;
