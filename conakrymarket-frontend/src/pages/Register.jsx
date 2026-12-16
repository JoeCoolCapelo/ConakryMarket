import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { erreursParChamp } from '../utils/erreursChamps';
import { slugifier } from '../utils/slug';
import { FiChevronDown, FiEye, FiEyeOff } from 'react-icons/fi';
import ChampTelephone from '../components/formulaires/ChampTelephone';
import CadreAuth, { classeBoutonAuth, classeChampAuth, classeLibelleAuth } from '../components/auth/CadreAuth';

const VILLES = ['Conakry', 'Kindia', 'Labé', 'Kankan', 'Mamou', 'Nzérékoré', 'Boké', 'Faranah'];

// Codes 409 du backend → champ du formulaire.
const CHAMP_PAR_CODE = { EMAIL_UTILISE: 'email', SLUG_PRIS: 'slug', SLUG_INDISPONIBLE: 'slug' };
// 400 métier (hors VALIDATION) sur le slug.
const CODES_SLUG = ['SLUG_INVALIDE', 'SLUG_RESERVE'];

const Register = () => {
  const [formData, setFormData] = useState({
    nom: '',
    telephone: '',
    email: '',
    mot_de_passe: '',
    boutique_nom: '',
    slug: '',
    ville: 'Conakry',
  });
  const [slugModifie, setSlugModifie] = useState(false);
  const [erreurs, setErreurs] = useState({});
  const [erreurGenerale, setErreurGenerale] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { inscription } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((f) => ({ ...f, [name]: value }));
    setErreurs((er) => ({ ...er, [name]: undefined }));
  };

  // Tant que l'utilisateur n'a pas touché au slug, il suit le nom de la boutique.
  const handleNomBoutique = (e) => {
    const valeur = e.target.value;
    setFormData((f) => ({ ...f, boutique_nom: valeur, slug: slugModifie ? f.slug : slugifier(valeur) }));
    setErreurs((er) => ({ ...er, boutique_nom: undefined, ...(slugModifie ? {} : { slug: undefined }) }));
  };

  const handleSlug = (e) => {
    setSlugModifie(true);
    setFormData((f) => ({ ...f, slug: e.target.value }));
    setErreurs((er) => ({ ...er, slug: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErreurs({});
    setErreurGenerale('');
    try {
      await inscription({
        nom: formData.nom,
        email: formData.email,
        telephone: formData.telephone,
        mot_de_passe: formData.mot_de_passe,
        boutique: { nom: formData.boutique_nom, slug: formData.slug || undefined, ville: formData.ville },
      }, { silencieux: true });
      navigate('/dashboard');
    } catch (error) {
      const data = error?.response?.data;
      const champ = CHAMP_PAR_CODE[data?.code] || (CODES_SLUG.includes(data?.code) ? 'slug' : null);
      if (champ) {
        setErreurs({ [champ]: data.message });
      } else {
        const parChamp = erreursParChamp(error);
        // `boutique.nom` / `boutique.slug` / `boutique.ville` → champs à plat du formulaire.
        const aplati = {};
        for (const [cle, message] of Object.entries(parChamp)) aplati[cle.startsWith('boutique.') ? (cle === 'boutique.nom' ? 'boutique_nom' : cle.slice(9)) : cle] = message;
        setErreurs(aplati);
        if (Object.keys(aplati).length === 0) setErreurGenerale(data?.message || 'Impossible de créer la boutique pour le moment. Veuillez réessayer.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <CadreAuth large titre="Créez votre boutique" sousTitre="Votre compte et votre boutique, prêts en 5 minutes." lienPanneau={{ to: '/connexion', libelle: 'Se connecter' }}>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {erreurGenerale && (
          <p role="alert" className="text-sm font-semibold text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">{erreurGenerale}</p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField id="nom" label="Nom complet" erreur={erreurs.nom}>
            <input
              id="nom" type="text" name="nom" required autoComplete="name"
              value={formData.nom} onChange={handleChange}
              aria-invalid={!!erreurs.nom}
              className={classeChampAuth(!!erreurs.nom)}
              placeholder="Mamadou Diallo"
            />
          </FormField>

          <FormField id="telephone" label="Téléphone" erreur={erreurs.telephone}>
            <ChampTelephone
              id="telephone" name="telephone" required
              value={formData.telephone}
              onChange={(v) => handleChange({ target: { name: 'telephone', value: v } })}
              aria-invalid={!!erreurs.telephone}
              className={classeChampAuth(!!erreurs.telephone)}
            />
          </FormField>

          <FormField id="email" label="Email" erreur={erreurs.email}>
            <input
              id="email" type="email" name="email" required autoComplete="email"
              value={formData.email} onChange={handleChange}
              aria-invalid={!!erreurs.email}
              className={classeChampAuth(!!erreurs.email)}
              placeholder="mamadou@email.com"
            />
          </FormField>

          <FormField id="mot_de_passe" label="Mot de passe" erreur={erreurs.mot_de_passe}>
            <input
              id="mot_de_passe" type={showPassword ? 'text' : 'password'} name="mot_de_passe" required minLength={8} autoComplete="new-password"
              value={formData.mot_de_passe} onChange={handleChange}
              aria-invalid={!!erreurs.mot_de_passe}
              className={classeChampAuth(!!erreurs.mot_de_passe, 'pr-12')}
              placeholder="Min. 8 caractères"
            />
            <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              className="absolute inset-y-0 right-0 pr-4 flex items-center text-stone-400 hover:text-primary transition-colors">
              {showPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
            </button>
          </FormField>
        </div>

        <div className="pt-4 border-t border-stone-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField id="boutique_nom" label="Nom de la boutique" erreur={erreurs.boutique_nom}>
            <input
              id="boutique_nom" type="text" name="boutique_nom" required
              value={formData.boutique_nom} onChange={handleNomBoutique}
              aria-invalid={!!erreurs.boutique_nom}
              className={classeChampAuth(!!erreurs.boutique_nom)}
              placeholder="Chez Fanta"
            />
          </FormField>

          <FormField id="ville" label="Ville" erreur={erreurs.ville}>
            <select
              id="ville" name="ville" required
              value={formData.ville} onChange={handleChange}
              className={classeChampAuth(!!erreurs.ville, 'appearance-none cursor-pointer pr-10')}
            >
              {VILLES.map(v => <option key={v} value={v}>{v}</option>)}
            </select>
            <FiChevronDown size={16} aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-stone-400" />
          </FormField>

          <div className="sm:col-span-2">
            <FormField id="slug" label="Adresse de la boutique" erreur={erreurs.slug}>
              <input
                id="slug" type="text" name="slug" required
                value={formData.slug} onChange={handleSlug}
                aria-invalid={!!erreurs.slug}
                className={classeChampAuth(!!erreurs.slug)}
                placeholder="chez-fanta"
                autoCapitalize="none" autoCorrect="off" spellCheck={false}
              />
            </FormField>
            <p className="mt-2 text-xs font-medium text-stone-500">
              Votre lien à partager :{' '}
              <span className="font-bold text-primary break-all">{`${window.location.origin}/b/${formData.slug || 'votre-boutique'}`}</span>
            </p>
          </div>
        </div>

        <button type="submit" disabled={loading} className={classeBoutonAuth}>
          {loading ? (
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
          ) : (
            'Créer ma boutique'
          )}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-stone-500">
        Déjà inscrit ?{' '}
        <Link to="/connexion" className="font-bold text-primary hover:text-primary-dark">Se connecter</Link>
      </p>
    </CadreAuth>
  );
};

/* Champ : libellé, champ et message d'erreur sous le champ */
const FormField = ({ id, label, erreur, children }) => (
  <div>
    <label htmlFor={id} className={classeLibelleAuth}>{label}</label>
    <div className="relative">
      {children}
    </div>
    {erreur && <p role="alert" className="mt-1.5 text-xs font-semibold text-red-600">{erreur}</p>}
  </div>
);

export default Register;
