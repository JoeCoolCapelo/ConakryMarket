import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiShoppingBag, FiPackage, FiShoppingCart, FiDollarSign, FiCreditCard, FiAlertTriangle } from 'react-icons/fi';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, PointElement, LineElement, ArcElement, Title, Tooltip, Legend, Filler,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import { stats as lireStats } from '../../services/admin';
import { formatPrice } from '../../utils/formatPrice';
import { formatDate } from '../../utils/formatDate';
import CarteChiffre, { AnimStyles } from '../../components/admin/CarteChiffre';
import { Chargement, StatutBoutique, STATUTS_BOUTIQUE } from '../../components/admin/commun';

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, ArcElement, Title, Tooltip, Legend, Filler);

const MOIS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
const COULEURS_STATUT = { essai: '#3B82F6', active: '#22C55E', alerte: '#EAB308', suspendue: '#F97316', bloquee: '#EF4444' };

// '2026-03' → 'Mar 26'
const libelleMois = (mois) => {
  const [annee, m] = mois.split('-');
  return `${MOIS[Number(m) - 1]} ${annee.slice(2)}`;
};

const options = {
  responsive: true,
  maintainAspectRatio: false,
  animation: { duration: 1000, easing: 'easeOutQuart' },
  plugins: { legend: { display: false }, tooltip: { backgroundColor: '#1C1917', padding: 12, cornerRadius: 12 } },
  scales: {
    x: { grid: { display: false }, ticks: { font: { size: 11, weight: 'bold' } } },
    y: { beginAtZero: true, suggestedMax: 1, grid: { color: '#f3f4f6' }, ticks: { precision: 0, font: { size: 11 } } },
  },
};
const optionsRevenus = {
  ...options,
  plugins: { ...options.plugins, tooltip: { ...options.plugins.tooltip, callbacks: { label: (c) => formatPrice(c.raw) } } },
  scales: { ...options.scales, y: { ...options.scales.y, ticks: { precision: 0, font: { size: 11 }, callback: (v) => formatPrice(v) } } },
};
const optionsStatuts = {
  responsive: true,
  maintainAspectRatio: false,
  animation: { animateRotate: true, duration: 1000, easing: 'easeOutQuart' },
  plugins: { legend: { position: 'bottom', labels: { font: { weight: 'bold', size: 12 }, padding: 16, usePointStyle: true, pointStyle: 'circle' } } },
  cutout: '65%',
};

const Carte = ({ titre, sousTitre, className = '', children }) => (
  <div className={`bg-white p-6 rounded-3xl shadow-sm border border-gray-100 anim-fade-up ${className}`}>
    <h2 className="font-black text-gray-900">{titre}</h2>
    <p className="text-xs text-gray-500 mb-4">{sousTitre}</p>
    <div className="h-64">{children}</div>
  </div>
);

const Statistiques = () => {
  const [donnees, setDonnees] = useState(null);
  const [erreur, setErreur] = useState(false);

  useEffect(() => {
    let annule = false;
    lireStats().then((d) => !annule && setDonnees(d)).catch(() => !annule && setErreur(true));
    return () => { annule = true; };
  }, []);

  if (erreur) return <p role="alert" className="text-center text-red-600 py-16">Impossible de charger les statistiques.</p>;
  if (!donnees) return <Chargement />;

  const { boutiques, demandes_en_attente: enAttente, revenus_par_mois: revenus, inscriptions_par_mois: inscriptions, bientot_expirees: expirees, totaux } = donnees;
  const statuts = Object.keys(STATUTS_BOUTIQUE);

  return (
    <div className="max-w-7xl mx-auto">
      <AnimStyles />
      <div className="mb-8 anim-fade-up">
        <h1 className="text-3xl font-black text-gray-900">Statistiques</h1>
        <p className="text-gray-500 mt-1">Vue globale de l'activité sur ConakryMarket</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <CarteChiffre icone={<FiShoppingBag size={24} />} libelle="Boutiques" valeur={boutiques.total} couleur="purple" delai={0} />
        <CarteChiffre icone={<FiPackage size={24} />} libelle="Produits" valeur={totaux.produits} couleur="blue" delai={60} />
        <CarteChiffre icone={<FiShoppingCart size={24} />} libelle="Commandes" valeur={totaux.commandes} couleur="orange" delai={120} />
        <CarteChiffre icone={<FiDollarSign size={24} />} libelle="Chiffre d'affaires des boutiques" valeur={formatPrice(totaux.chiffre_affaires_boutiques)} couleur="green" delai={180} />
      </div>

      <Link to="/admin/abonnements" className="flex items-center gap-4 bg-white border border-gray-100 shadow-sm rounded-3xl p-5 mb-6 hover:shadow-md transition-all">
        <div className="w-12 h-12 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center"><FiCreditCard size={24} /></div>
        <div className="flex-1">
          <p className="text-xs text-gray-500 font-medium">Paiements en attente</p>
          <p className="text-xl font-black text-gray-900">{enAttente}</p>
        </div>
        <span className="text-sm font-semibold text-primary">{enAttente > 0 ? 'Traiter les demandes' : 'Voir les paiements'}</span>
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <Carte titre="Boutiques par statut" sousTitre={`${boutiques.total} boutique${boutiques.total > 1 ? 's' : ''}`}>
          {boutiques.total > 0 ? (
            <Doughnut
              data={{ labels: statuts.map((s) => STATUTS_BOUTIQUE[s].libelle), datasets: [{ data: statuts.map((s) => boutiques.par_statut[s] || 0), backgroundColor: statuts.map((s) => COULEURS_STATUT[s]), borderWidth: 0, hoverOffset: 8 }] }}
              options={optionsStatuts}
            />
          ) : <p className="h-full flex items-center justify-center text-sm text-gray-300 font-medium">Aucune donnée disponible</p>}
        </Carte>
        <Carte titre="Revenus des abonnements" sousTitre="12 derniers mois" className="lg:col-span-2">
          <Line
            data={{ labels: revenus.map((r) => libelleMois(r.mois)), datasets: [{ label: 'Revenus', data: revenus.map((r) => Number(r.montant)), borderColor: '#8B5CF6', backgroundColor: 'rgba(139, 92, 246, 0.1)', fill: true, tension: 0.4, pointRadius: 4, pointBackgroundColor: '#8B5CF6' }] }}
            options={optionsRevenus}
          />
        </Carte>
        <Carte titre="Inscriptions" sousTitre="Nouvelles boutiques sur 12 mois" className="lg:col-span-3">
          <Bar
            data={{ labels: inscriptions.map((r) => libelleMois(r.mois)), datasets: [{ label: 'Inscriptions', data: inscriptions.map((r) => r.nombre), backgroundColor: '#F97316', borderRadius: 8 }] }}
            options={options}
          />
        </Carte>
      </div>

      <section className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
        <h2 className="font-black text-gray-900 flex items-center gap-2 mb-1"><FiAlertTriangle className="text-orange-500" /> Boutiques bientôt expirées</h2>
        <p className="text-xs text-gray-500 mb-4">Essai ou abonnement arrivant à échéance.</p>
        {expirees.length === 0 ? (
          <p className="text-sm text-gray-500">Aucune boutique n'arrive à échéance prochainement.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {expirees.map((b) => (
              <li key={b.id} className="py-3 flex flex-wrap items-center gap-x-6 gap-y-1">
                <Link to={`/admin/boutiques/${b.id}`} className="font-bold text-accent-dark hover:text-primary">{b.nom}</Link>
                <StatutBoutique statut={b.statut} />
                <span className="text-sm text-gray-500">échéance le {formatDate(b.echeance)}</span>
                <span className="text-sm font-semibold text-gray-800">{b.jours_restants} jour{b.jours_restants > 1 ? 's' : ''} restant{b.jours_restants > 1 ? 's' : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default Statistiques;
