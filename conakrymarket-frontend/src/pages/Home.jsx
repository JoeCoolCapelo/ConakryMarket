import React, { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { FiShoppingBag, FiArrowRight, FiCreditCard, FiPackage, FiCheckCircle, FiBriefcase, FiLink, FiMessageCircle, FiUserX, FiMapPin, FiChevronDown } from 'react-icons/fi';
import { motion } from 'framer-motion';
import { formatPrice } from '../utils/formatPrice';
import { imageOptimisee } from '../utils/imageCloudinary';
import * as plateforme from '../services/plateforme';

// Hook d'animation de compteur
const useCounter = (target, duration = 1500, started = false) => {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!started || !target) return;
    let start = 0;
    const step = target / (duration / 16);
    const timer = setInterval(() => {
      start += step;
      if (start >= target) { setCount(target); clearInterval(timer); }
      else setCount(Math.floor(start));
    }, 16);
    return () => clearInterval(timer);
  }, [target, started]);
  return count;
};

// Séparateur de milliers : espace ordinaire (comme formatPrice).
const formatNombre = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

const AVANTAGES = [
  { icon: <FiLink size={24} />, title: 'Un lien à partager', desc: 'Votre boutique a sa propre adresse : envoyez-la sur WhatsApp, Facebook ou Instagram.', color: 'text-blue-500', bg: 'bg-blue-50' },
  { icon: <FiMessageCircle size={24} />, title: 'Commandes sur WhatsApp', desc: 'Chaque commande vous arrive directement sur WhatsApp, prête à être confirmée.', color: 'text-green-500', bg: 'bg-green-50' },
  { icon: <FiCreditCard size={24} />, title: 'Orange Money', desc: 'Vos clients paient comme ils en ont l\'habitude : Orange Money ou à la livraison.', color: 'text-orange-500', bg: 'bg-orange-50' },
  { icon: <FiUserX size={24} />, title: 'Pas de compte client', desc: 'Vos clients commandent en quelques secondes, sans créer de compte ni de mot de passe.', color: 'text-purple-500', bg: 'bg-purple-50' },
];

const ETAPES = [
  { numero: 1, titre: 'Créez votre boutique', desc: 'Remplissez un seul formulaire : votre compte et le nom de votre boutique.' },
  { numero: 2, titre: 'Ajoutez vos produits', desc: 'Photos, prix et descriptions : votre catalogue est en ligne en quelques minutes.' },
  { numero: 3, titre: 'Partagez votre lien', desc: 'Envoyez l\'adresse de votre boutique à vos clients et recevez vos commandes.' },
];

const FAQ = [
  { q: 'Comment mes clients paient-ils ?', r: 'Ils paient par Orange Money ou à la livraison, selon ce que vous proposez. La plateforme ne prélève aucune commission sur vos ventes.' },
  { q: 'L\'essai de 14 jours est-il vraiment gratuit ?', r: 'Oui. Pendant 14 jours, vous utilisez votre boutique sans rien payer et sans carte bancaire. Vous choisissez ensuite une formule si elle vous convient.' },
  { q: 'Où trouver le lien de ma boutique ?', r: 'Il est créé à l\'inscription, à partir du nom de votre boutique, sous la forme /b/votre-boutique. Vous le retrouvez dans votre espace et pouvez le partager partout.' },
  { q: 'Comment je reçois mes commandes ?', r: 'Chaque commande vous est envoyée sur WhatsApp et apparaît dans votre espace, où vous suivez son avancement.' },
  { q: 'Que se passe-t-il si mon abonnement n\'est pas renouvelé ?', r: 'Votre boutique est suspendue : elle n\'est plus visible de vos clients, mais vos produits et vos commandes sont conservés. Elle repart dès le paiement validé.' },
];

const Home = () => {
  const [formules, setFormules] = useState(null); // null : chargement ; [] : échec ou aucune formule
  const [boutiques, setBoutiques] = useState([]);
  const [chiffres, setChiffres] = useState({ boutiques: 0, produits: 0, commandes: 0 });
  const [statsVisible, setStatsVisible] = useState(false);
  const statsRef = useRef(null);

  useEffect(() => {
    let actif = true;
    // Chaque bloc se charge seul : l'échec d'un appel ne vide pas les autres sections.
    plateforme.formules().then((d) => actif && setFormules(d.formules || [])).catch(() => actif && setFormules([]));
    plateforme.chiffres().then((d) => actif && setChiffres(d)).catch(() => {});
    plateforme.boutiquesVitrines().then((d) => actif && setBoutiques(d.boutiques || [])).catch(() => {});
    return () => { actif = false; };
  }, []);

  // Observer pour déclencher l'animation des compteurs
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      setStatsVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setStatsVisible(true); },
      { threshold: 0.3 }
    );
    if (statsRef.current) observer.observe(statsRef.current);
    return () => observer.disconnect();
  }, []);

  const categories = [
    { name: 'Mode', image: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=400&q=80', color: 'from-pink-400 to-pink-600', shadow: 'shadow-pink-500/20' },
    { name: 'Électronique', image: 'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=400&q=80', color: 'from-blue-400 to-blue-600', shadow: 'shadow-blue-500/20' },
    { name: 'Alimentation', image: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&q=80', color: 'from-orange-400 to-orange-600', shadow: 'shadow-orange-500/20' },
    { name: 'Agricole', image: 'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?w=400&q=80', color: 'from-green-400 to-green-600', shadow: 'shadow-green-500/20' },
  ];

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: { duration: 0.5 }
    }
  };

  return (
    <div className="min-h-screen bg-[#FDFDFD]">
      {/* Hero Section */}
      <section className="relative min-h-[90vh] flex items-center pt-20 pb-32 overflow-hidden bg-gray-900">
        {/* Background Image - Pure CSS to prevent any animation bugs */}
        <div className="absolute inset-0 z-0 overflow-hidden">
          <div 
            className="absolute -inset-4 bg-cover bg-center bg-no-repeat blur-[4px] transform scale-105"
            style={{ backgroundImage: "url('https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?w=1600&q=80')" }}
          ></div>
          <div className="absolute inset-0 bg-gray-900/40 z-10"></div>
        </div>
        
        {/* Animated Background Shapes for extra premium feel */}
        <motion.div 
          animate={{ rotate: 360, scale: [1, 1.1, 1] }}
          transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
          className="absolute top-0 right-0 -mr-20 -mt-20 w-96 h-96 rounded-full bg-primary/30 blur-[100px] opacity-60 z-10"
        ></motion.div>
        <motion.div 
          animate={{ rotate: -360, scale: [1, 1.2, 1] }}
          transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
          className="absolute bottom-0 left-0 -ml-20 w-72 h-72 rounded-full bg-secondary/30 blur-[100px] opacity-60 z-10"
        ></motion.div>
        
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-20 w-full text-center">
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 0.2, ease: "easeOut" }}
          >
            <span className="inline-block py-1.5 px-4 rounded-full bg-white/10 shadow-lg border border-white/20 text-white font-bold text-sm mb-6 uppercase tracking-wider backdrop-blur-md">
              Guinée 🇬🇳 • Commerçants & boutiques en ligne
            </span>
            <h1 className="text-4xl md:text-6xl font-black text-white tracking-tighter mb-4 leading-tight drop-shadow-2xl">
              Créez votre boutique en ligne <br className="hidden md:block"/>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-orange-400 to-secondary">en 5 minutes</span>
            </h1>
            <p className="text-lg md:text-xl text-gray-200 max-w-2xl mx-auto mb-8 leading-relaxed font-medium drop-shadow-md">
              Un lien à partager, des commandes directement sur WhatsApp et le paiement par Orange Money. 14 jours d'essai, sans engagement.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
              <Link to="/inscription">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="bg-primary text-white px-8 py-3 rounded-full font-bold text-base shadow-[0_10px_40px_rgba(234,88,12,0.4)] hover:shadow-[0_15px_50px_rgba(234,88,12,0.6)] flex items-center gap-2 transition-all border border-primary-light/30"
                >
                  Créer ma boutique <FiArrowRight />
                </motion.button>
              </Link>
              <a href="#comment-ca-marche">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="bg-white/10 backdrop-blur-md text-white px-8 py-3 rounded-full font-bold text-base border border-white/30 shadow-lg hover:bg-white/20 flex items-center gap-2 transition-all"
                >
                  Comment ça marche
                </motion.button>
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Avantages */}
      <section className="py-16 bg-[#FDFDFD] relative z-20 -mt-10 rounded-t-3xl shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8"
          >
            {AVANTAGES.map((feat) => (
              <motion.div key={feat.title} variants={itemVariants} className="flex flex-col items-center text-center p-6 rounded-2xl bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_20px_40px_rgb(0,0,0,0.08)] transition-all">
                <div className={`w-14 h-14 rounded-xl ${feat.bg} ${feat.color} flex items-center justify-center mb-4 transform -rotate-3`}>
                  {feat.icon}
                </div>
                <h3 className="text-lg font-bold mb-2 text-gray-900">{feat.title}</h3>
                <p className="text-sm text-gray-500 font-medium">{feat.desc}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Comment ça marche */}
      <section id="comment-ca-marche" className="py-16 bg-white scroll-mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-4xl font-black text-gray-900 tracking-tight">Comment ça marche</h2>
            <p className="text-xl text-gray-500 mt-2">Trois étapes, et vos clients peuvent commander</p>
          </motion.div>
          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            className="grid grid-cols-1 md:grid-cols-3 gap-8"
          >
            {ETAPES.map((etape) => (
              <motion.div key={etape.numero} variants={itemVariants} className="flex flex-col items-center text-center p-6 rounded-2xl bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
                <div className="w-14 h-14 rounded-full bg-primary text-white text-2xl font-black flex items-center justify-center mb-4 shadow-lg shadow-primary/30">
                  {etape.numero}
                </div>
                <h3 className="text-lg font-bold mb-2 text-gray-900">{etape.titre}</h3>
                <p className="text-sm text-gray-500 font-medium">{etape.desc}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Categories */}
      <section className="py-24 bg-gray-50/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-4xl font-black text-gray-900 mb-3 tracking-tight">Pour tous les commerces</h2>
            <p className="text-xl text-gray-500">Mode, électronique, alimentation, agricole : votre boutique a sa place ici</p>
          </motion.div>
          
          <motion.div 
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
          >
            {categories.map((cat) => (
              <motion.div key={cat.name} variants={itemVariants} className="flex justify-center">
                <Link to="/inscription" className="group relative w-36 h-36 md:w-40 md:h-40 rounded-full overflow-hidden block shadow-lg hover:shadow-xl transition-all duration-500 transform hover:-translate-y-1.5">
                  {/* Glowing background on hover */}
                  <div className={`absolute inset-0 bg-gradient-to-br ${cat.color} opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-full blur-md ${cat.shadow}`}></div>
                  
                  {/* Border Container */}
                  <div className={`absolute inset-0 rounded-full p-[3px] bg-gradient-to-br ${cat.color} z-10`}>
                    <div className="relative w-full h-full rounded-full overflow-hidden flex items-center justify-center">
                      {/* Image background */}
                      <img 
                        src={cat.image} 
                        alt={cat.name} 
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" 
                      />
                      {/* Dark overlay for readability */}
                      <div className="absolute inset-0 bg-gray-950/40 group-hover:bg-gray-950/50 transition-all duration-500 z-10"></div>
                      
                      {/* Text overlaid on top */}
                      <h3 className="relative z-20 text-white font-black text-base md:text-lg px-3 text-center leading-tight tracking-wide drop-shadow-lg">
                        {cat.name}
                      </h3>
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>



      {/* Boutiques vitrines : cachée tant que la liste est vide */}
      {boutiques.length > 0 && (
        <section className="py-24 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-center mb-12"
            >
              <h2 className="text-4xl font-black text-gray-900 mb-3 tracking-tight">Ils vendent déjà sur ConakryMarket</h2>
              <p className="text-xl text-gray-500">Découvrez quelques boutiques de commerçants guinéens</p>
            </motion.div>
            <motion.div
              variants={containerVariants}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
            >
              {boutiques.map((b) => (
                <motion.div key={b.slug} variants={itemVariants}>
                  <Link to={`/b/${b.slug}`} className="group block rounded-3xl overflow-hidden bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_20px_40px_rgb(0,0,0,0.08)] transition-all">
                    <div className="h-32 bg-gray-100 relative" style={{ backgroundColor: b.couleur_principale || undefined }}>
                      {b.banniere_url && <img src={imageOptimisee(b.banniere_url, 600)} alt="" className="absolute inset-0 w-full h-full object-cover" />}
                    </div>
                    <div className="p-5 flex items-start gap-4">
                      <div className="w-14 h-14 -mt-12 rounded-2xl overflow-hidden border-4 border-white shadow-md bg-white shrink-0 flex items-center justify-center text-primary">
                        {b.logo_url ? <img src={imageOptimisee(b.logo_url, 200)} alt="" className="w-full h-full object-cover" /> : <FiShoppingBag size={22} />}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-lg font-black text-gray-900 group-hover:text-primary transition-colors truncate">{b.nom}</h3>
                        {b.ville && <p className="text-xs font-bold text-gray-400 flex items-center gap-1 mt-0.5"><FiMapPin size={12} /> {b.ville}</p>}
                        {b.description && <p className="text-sm text-gray-500 mt-2 line-clamp-2">{b.description}</p>}
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </section>
      )}

      {/* Tarifs */}
      <section id="tarifs" className="py-24 bg-white scroll-mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-4xl font-black text-gray-900 mb-3 tracking-tight">Tarifs</h2>
            <p className="text-xl text-gray-500">14 jours d'essai, puis la formule qui vous convient</p>
          </motion.div>
          {formules && formules.length === 0 && (
            <p className="text-center text-gray-500 font-medium">Tarifs bientôt disponibles.</p>
          )}
          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-5xl mx-auto"
          >
            {(formules || []).map((f) => (
              <motion.div key={f.id} variants={itemVariants} className="flex flex-col p-8 rounded-3xl bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_20px_40px_rgb(0,0,0,0.08)] transition-all">
                <h3 className="text-2xl font-black text-gray-900 mb-4">{f.nom}</h3>
                <p className="text-sm text-gray-500 font-medium">Par mois</p>
                <p className="text-3xl font-black text-primary tracking-tight mb-3">{formatPrice(f.prix_mensuel)}</p>
                <p className="text-sm text-gray-500 font-medium">Par an</p>
                <p className="text-xl font-black text-gray-900 mb-6">{formatPrice(f.prix_annuel)}</p>
                <ul className="space-y-2 text-sm font-medium text-gray-600 mb-8">
                  <li className="flex items-center gap-2"><FiCheckCircle className="text-secondary shrink-0" size={16} />
                    {f.max_produits === null ? 'Produits illimités' : `Jusqu'à ${f.max_produits} produits`}
                  </li>
                  <li className="flex items-center gap-2"><FiCheckCircle className="text-secondary shrink-0" size={16} /> Commandes sur WhatsApp</li>
                  {f.retirer_mention && <li className="flex items-center gap-2"><FiCheckCircle className="text-secondary shrink-0" size={16} /> Sans mention ConakryMarket</li>}
                </ul>
                <Link to="/inscription" className="mt-auto block text-center py-3 rounded-full bg-primary text-white font-bold shadow-lg shadow-primary/30 hover:bg-primary-dark transition-colors">
                  Essayer 14 jours
                </Link>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Stats Section */}
      <section ref={statsRef} className="py-24 bg-gray-900 text-white relative overflow-hidden">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-white via-gray-900 to-gray-900"></div>
        {/* Décors animés */}
        <div className="absolute top-0 left-0 w-64 h-64 bg-primary/20 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2"></div>
        <div className="absolute bottom-0 right-0 w-64 h-64 bg-secondary/20 rounded-full blur-3xl translate-x-1/2 translate-y-1/2"></div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl font-black text-white tracking-tight mb-3">ConakryMarket en chiffres</h2>
            <p className="text-gray-400 text-lg">Des données réelles de la plateforme</p>
          </motion.div>
          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-8 text-center"
          >
            <StatCard icon={<FiBriefcase size={28}/>} value={chiffres.boutiques} label="Boutiques en ligne" color="text-primary" started={statsVisible} />
            <StatCard icon={<FiPackage size={28}/>} value={chiffres.produits} label="Produits en ligne" color="text-yellow-400" started={statsVisible} />
            <StatCard icon={<FiCheckCircle size={28}/>} value={chiffres.commandes} label="Commandes passées" color="text-blue-400" started={statsVisible} />
          </motion.div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-24 bg-gray-50/50 scroll-mt-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-4xl font-black text-gray-900 mb-3 tracking-tight">Questions fréquentes</h2>
            <p className="text-xl text-gray-500">Tout ce qu'il faut savoir avant de se lancer</p>
          </motion.div>
          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="space-y-3"
          >
            {FAQ.map((item) => (
              <motion.details key={item.q} variants={itemVariants} className="group bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <summary className="flex items-center justify-between gap-4 cursor-pointer list-none">
                  <h3 className="text-base font-bold text-gray-900">{item.q}</h3>
                  <FiChevronDown className="shrink-0 text-gray-400 transition-transform group-open:rotate-180" size={18} />
                </summary>
                <p className="mt-3 text-sm text-gray-500 font-medium leading-relaxed">{item.r}</p>
              </motion.details>
            ))}
          </motion.div>
        </div>
      </section>
    </div>
  );
};

// Composant StatCard avec compteur animé
const StatCard = ({ icon, value, label, color, started }) => {
  const count = useCounter(value, 1800, started);
  return (
    <motion.div variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.5 } } }}
      className="flex flex-col items-center gap-3"
    >
      <div className={`w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center ${color} mb-1`}>
        {icon}
      </div>
      <p className={`text-5xl font-black ${color} tracking-tighter`}>
        {formatNombre(count)}
      </p>
      <p className="text-gray-400 font-medium text-sm uppercase tracking-wide">{label}</p>
    </motion.div>
  );
};

export default Home;
