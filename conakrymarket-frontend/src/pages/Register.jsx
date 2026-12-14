import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { erreursParChamp } from '../utils/erreursChamps';
import { slugifier } from '../utils/slug';
import { FiUser, FiMail, FiPhone, FiLock, FiMapPin, FiArrowRight, FiShoppingBag, FiLink, FiCheckCircle, FiUserPlus, FiEye, FiEyeOff } from 'react-icons/fi';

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
    <div className="min-h-screen flex flex-col lg:flex-row bg-white">

      {/* ══════ MOBILE HEADER ══════ */}
      <div className="lg:hidden relative overflow-hidden" style={{ minHeight: '240px' }}>
        {/* Gradient background */}
        <div className="absolute inset-0 bg-gradient-to-br from-secondary via-green-700 to-primary"></div>
        
        {/* Decorative circles */}
        <div className="absolute -top-10 -right-10 w-40 h-40 rounded-full bg-white/10 blur-sm"></div>
        <div className="absolute -bottom-12 -left-12 w-48 h-48 rounded-full bg-white/5 blur-sm"></div>
        <div className="absolute top-1/2 right-1/4 w-20 h-20 rounded-full bg-white/10"></div>
        
        {/* Floating mini images */}
        <img 
          src="https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&q=60&w=120"
          alt="" 
          className="absolute top-4 right-4 w-14 h-14 object-cover rounded-xl shadow-lg border-2 border-white/40 rotate-6 opacity-70"
        />
        <img 
          src="https://images.unsplash.com/photo-1605810230434-7631ac76ec81?auto=format&fit=crop&q=60&w=120"
          alt="" 
          className="absolute bottom-8 left-4 w-12 h-12 object-cover rounded-lg shadow-lg border-2 border-white/40 -rotate-6 opacity-60"
        />
        <img 
          src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=60&w=120"
          alt="" 
          className="absolute top-6 left-1/4 w-10 h-10 object-cover rounded-full shadow-lg border-2 border-white/30 opacity-50"
        />

        {/* Logo + text */}
        <div className="relative z-10 flex flex-col items-center justify-center h-full py-8 px-6 text-center">
          <div className="w-14 h-14 rounded-2xl overflow-hidden shadow-xl mb-3 border-2 border-white/30 bg-white">
            <img src="/logo.jpg" alt="Logo" className="w-full h-full object-cover" />
          </div>
          <h1 className="text-xl font-black text-white mb-1">
            Conakry<span className="text-yellow-300">Market</span>
          </h1>
          <p className="text-white/80 text-xs font-medium max-w-xs">
            Lancez votre boutique en ligne et recevez vos commandes sur WhatsApp.
          </p>
          <div className="flex gap-3 mt-3">
            {['14 jours d\'essai', 'Lien à partager', 'Orange Money'].map(txt => (
              <div key={txt} className="flex items-center gap-1 text-[10px] font-bold text-white/90 bg-white/15 backdrop-blur-sm px-2.5 py-1 rounded-full">
                <FiCheckCircle size={10} />
                {txt}
              </div>
            ))}
          </div>
        </div>

        {/* Curved bottom */}
        <div className="absolute bottom-0 left-0 right-0">
          <svg viewBox="0 0 1440 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full">
            <path d="M0,0 C480,60 960,60 1440,0 L1440,60 L0,60 Z" fill="white"/>
          </svg>
        </div>
      </div>

      {/* ══════ DESKTOP LEFT COLUMN — Photos (hidden on mobile) ══════ */}
      <div className="hidden lg:flex lg:w-[45%] relative bg-gray-50 overflow-hidden items-center justify-center">
        <div className="absolute inset-0 bg-gradient-to-br from-secondary/5 to-primary/10"></div>

        {/* Grille photos asymétrique */}
        <div className="relative w-full h-full">
          {/* Grande photo haut-gauche */}
          <img
            src="https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&q=80&w=500"
            className="absolute top-[6%] left-[8%] w-52 h-72 object-cover rounded-3xl shadow-2xl -rotate-3 border-4 border-white hover:rotate-0 hover:scale-105 transition-all duration-500"
            alt="Mode Afrique"
          />
          {/* Photo haut-droit */}
          <img
            src="https://images.unsplash.com/photo-1605810230434-7631ac76ec81?auto=format&fit=crop&q=80&w=400"
            className="absolute top-[8%] right-[10%] w-44 h-44 object-cover rounded-2xl shadow-xl rotate-6 border-4 border-white hover:rotate-0 hover:scale-105 transition-all duration-500"
            alt="Électronique"
          />
          {/* Photo centre-gauche */}
          <img
            src="https://images.unsplash.com/photo-1488459716781-31db52582fe9?auto=format&fit=crop&q=80&w=500"
            className="absolute top-[40%] left-[5%] w-48 h-56 object-cover rounded-3xl shadow-2xl rotate-2 border-4 border-white hover:rotate-0 hover:scale-105 transition-all duration-500"
            alt="Alimentation"
          />
          {/* Photo bas-droit arrondie */}
          <img
            src="https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&q=80&w=400"
            className="absolute bottom-[18%] right-[8%] w-52 h-40 object-cover rounded-2xl shadow-xl -rotate-4 border-4 border-white hover:rotate-0 hover:scale-105 transition-all duration-500"
            alt="Commerce"
          />
          {/* Photo bas-gauche ronde */}
          <img
            src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=300"
            className="absolute bottom-[8%] left-[15%] w-36 h-36 object-cover rounded-full shadow-lg border-4 border-white hover:scale-105 transition-all duration-500"
            alt="Marché"
          />

          {/* Badge central flottant */}
          <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
            <div className="bg-white/90 backdrop-blur-md p-7 rounded-3xl shadow-2xl text-center max-w-xs border border-gray-100 mx-8">
              <div className="w-14 h-14 mx-auto mb-3 rounded-xl overflow-hidden shadow-sm">
                <img src="/logo.jpg" alt="Logo" className="w-full h-full object-cover" />
              </div>
              <h3 className="text-xl font-black text-gray-900 mb-2">Conakry<span className="text-primary">Market</span></h3>
              <p className="text-xs font-medium text-gray-500 leading-relaxed">Votre boutique en ligne prête en 5 minutes, avec un lien à partager à vos clients.</p>
              <div className="mt-4 space-y-2 text-left">
                {['14 jours d\'essai', 'Commandes par WhatsApp', 'Paiement Orange Money'].map(txt => (
                  <div key={txt} className="flex items-center gap-2 text-xs font-bold text-gray-700">
                    <FiCheckCircle className="text-secondary shrink-0" size={14} />
                    {txt}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ══════ FORM COLUMN ══════ */}
      <div className="w-full lg:w-[55%] flex items-center justify-center px-5 pt-14 pb-6 sm:p-10 sm:pt-16 overflow-y-auto relative">
        <Link to="/" className="absolute top-4 right-5 sm:top-6 sm:right-8 text-sm font-bold text-gray-400 hover:text-primary transition-colors">
          Retour à l'accueil
        </Link>

        <div className="max-w-lg w-full">
          <div className="mb-6 lg:mb-8">
            <div className="flex items-center gap-3 sm:gap-4 mb-4">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
                <FiUserPlus className="text-primary" size={24} />
              </div>
              <div>
                <h2 className="text-2xl sm:text-3xl font-black text-gray-900">Créez votre boutique</h2>
                <p className="text-gray-500 font-medium text-xs sm:text-sm mt-0.5">Un seul formulaire : votre compte et votre boutique, prêts en 5 minutes.</p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6" noValidate>
            {erreurGenerale && (
              <p role="alert" className="text-sm font-semibold text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">{erreurGenerale}</p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField id="nom" label="Nom complet" erreur={erreurs.nom} icon={<FiUser size={16} className="text-gray-400 group-focus-within:text-primary transition-colors" />}>
                <input
                  id="nom" type="text" name="nom" required
                  value={formData.nom} onChange={handleChange}
                  aria-invalid={!!erreurs.nom}
                  className={classeChamp(erreurs.nom, 'pr-4')}
                  placeholder="Mamadou Diallo"
                />
              </FormField>

              <FormField id="telephone" label="Téléphone" erreur={erreurs.telephone} icon={<FiPhone size={16} className="text-gray-400 group-focus-within:text-primary transition-colors" />}>
                <input
                  id="telephone" type="tel" name="telephone" required
                  value={formData.telephone} onChange={handleChange}
                  aria-invalid={!!erreurs.telephone}
                  className={classeChamp(erreurs.telephone, 'pr-4')}
                  placeholder="+224 620 00 00 00"
                />
              </FormField>

              <FormField id="email" label="Email" erreur={erreurs.email} icon={<FiMail size={16} className="text-gray-400 group-focus-within:text-primary transition-colors" />}>
                <input
                  id="email" type="email" name="email" required
                  value={formData.email} onChange={handleChange}
                  aria-invalid={!!erreurs.email}
                  className={classeChamp(erreurs.email, 'pr-4')}
                  placeholder="mamadou@email.com"
                />
              </FormField>

              <FormField id="mot_de_passe" label="Mot de passe" erreur={erreurs.mot_de_passe} icon={<FiLock size={16} className="text-gray-400 group-focus-within:text-primary transition-colors" />}>
                <input
                  id="mot_de_passe" type={showPassword ? 'text' : 'password'} name="mot_de_passe" required minLength={8}
                  value={formData.mot_de_passe} onChange={handleChange}
                  aria-invalid={!!erreurs.mot_de_passe}
                  className={classeChamp(erreurs.mot_de_passe, 'pr-12')}
                  placeholder="Min. 8 caractères"
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-primary transition-colors">
                  {showPassword ? <FiEyeOff size={16}/> : <FiEye size={16}/>}
                </button>
              </FormField>
            </div>

            <div className="pt-2 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField id="boutique_nom" label="Nom de la boutique" erreur={erreurs.boutique_nom} icon={<FiShoppingBag size={16} className="text-gray-400 group-focus-within:text-primary transition-colors" />}>
                <input
                  id="boutique_nom" type="text" name="boutique_nom" required
                  value={formData.boutique_nom} onChange={handleNomBoutique}
                  aria-invalid={!!erreurs.boutique_nom}
                  className={classeChamp(erreurs.boutique_nom, 'pr-4')}
                  placeholder="Chez Fanta"
                />
              </FormField>

              <FormField id="ville" label="Ville" erreur={erreurs.ville} icon={<FiMapPin size={16} className="text-gray-400 group-focus-within:text-primary transition-colors" />}>
                <select
                  id="ville" name="ville" required
                  value={formData.ville} onChange={handleChange}
                  className={`${classeChamp(erreurs.ville, 'pr-4')} appearance-none cursor-pointer`}
                >
                  {VILLES.map(v => <option key={v} value={v}>{v}</option>)}
                </select>
              </FormField>

              <div className="sm:col-span-2">
                <FormField id="slug" label="Adresse de la boutique" erreur={erreurs.slug} icon={<FiLink size={16} className="text-gray-400 group-focus-within:text-primary transition-colors" />}>
                  <input
                    id="slug" type="text" name="slug" required
                    value={formData.slug} onChange={handleSlug}
                    aria-invalid={!!erreurs.slug}
                    className={classeChamp(erreurs.slug, 'pr-4')}
                    placeholder="chez-fanta"
                    autoCapitalize="none" autoCorrect="off" spellCheck={false}
                  />
                </FormField>
                <p className="mt-2 text-xs font-medium text-gray-500">
                  Votre lien à partager :{' '}
                  <span className="font-bold text-primary break-all">{`${window.location.origin}/b/${formData.slug || 'votre-boutique'}`}</span>
                </p>
              </div>
            </div>

            {/* Bouton de soumission */}
            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center items-center gap-2 py-4 px-4 rounded-xl shadow-lg text-base font-black text-white transition-all disabled:opacity-70 disabled:cursor-not-allowed transform hover:-translate-y-0.5 bg-primary hover:bg-primary-dark shadow-primary/30"
            >
              {loading ? (
                <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <>Créer ma boutique <FiArrowRight size={20} /></>
              )}
            </button>
          </form>

          <div className="text-center mt-6 pt-6 border-t border-gray-100">
            <p className="text-sm font-medium text-gray-600">
              Déjà inscrit ?{' '}
              <Link to="/connexion" className="font-black text-primary hover:text-primary-dark transition-colors">
                Se connecter
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

const classeChamp = (erreur, droite) =>
  `w-full pl-10 ${droite} py-3 bg-gray-50 border-2 ${erreur ? 'border-red-400' : 'border-gray-200'} rounded-2xl focus:outline-none focus:border-primary focus:bg-white transition-all text-sm font-semibold placeholder:font-normal placeholder:text-gray-400`;

/* Composant utilitaire pour les champs : libellé, icône et message d'erreur sous le champ */
const FormField = ({ id, label, icon, erreur, children }) => (
  <div>
    <label htmlFor={id} className="block text-xs font-black text-gray-700 mb-2 uppercase tracking-widest">{label}</label>
    <div className="relative group">
      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none z-10">
        {icon}
      </div>
      {children}
    </div>
    {erreur && <p role="alert" className="mt-1.5 text-xs font-semibold text-red-600">{erreur}</p>}
  </div>
);

export default Register;
