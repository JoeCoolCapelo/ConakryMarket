import React, { useEffect, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, PointElement, LineElement, Filler,
} from 'chart.js';
import { FiDollarSign, FiShoppingBag, FiUsers, FiPackage, FiAlertTriangle } from 'react-icons/fi';
import { motion } from 'framer-motion';
import { stats as lireStats, listerCategories } from '../../services/marchand';
import { formatPrice } from '../../utils/formatPrice';
import GuideDemarrage from '../../components/dashboard/GuideDemarrage';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, PointElement, LineElement, Filler);

const MOIS_CHOIX = [3, 6, 12, 24];
const MOIS_DEFAUT = 12;
const COULEURS = ['#EA580C', '#047857', '#FBBF24', '#3B82F6', '#8B5CF6', '#EC4899'];
const STATUTS = { nouvelle: 'Nouvelles', confirmee: 'Confirmées', payee: 'Payées', livree: 'Livrées', annulee: 'Annulées' };
const COULEURS_STATUT = ['#3B82F6', '#FBBF24', '#047857', '#10B981', '#EF4444'];
const SANS_LEGENDE = { maintainAspectRatio: false, plugins: { legend: { display: false } } };
// Série à zéro : sans borne basse, Chart.js choisit une échelle symétrique (« -1 »).
const AXE_VALEURS = { beginAtZero: true, suggestedMax: 1, ticks: { precision: 0 } };
const AVEC_ZERO = { ...SANS_LEGENDE, scales: { y: AXE_VALEURS } };

const libelleMois = (m) => {
  const [annee, mois] = m.split('-');
  return `${mois}/${annee}`;
};

const Carte = ({ titre, children, className = '' }) => (
  <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className={`bg-white rounded-3xl p-6 shadow-sm border border-gray-100 ${className}`}>
    <h3 className="text-lg font-bold text-accent-dark mb-6">{titre}</h3>
    {children}
  </motion.div>
);

const Kpi = ({ icone: Icone, couleur, titre, valeur }) => (
  <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex items-center gap-4 hover:shadow-md transition-shadow">
    <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${couleur}`}><Icone size={28} /></div>
    <div>
      <p className="text-sm text-gray-500 font-semibold uppercase tracking-wider mb-1">{titre}</p>
      <p className="text-2xl font-black text-accent-dark">{valeur}</p>
    </div>
  </div>
);

const TableauDeBord = () => {
  const { donnees, lienPartage } = useOutletContext() || {};
  const [params, setParams] = useSearchParams();
  const [donneesStats, setDonneesStats] = useState(null);
  const [nbCategories, setNbCategories] = useState(null);
  const [erreur, setErreur] = useState(false);

  const demande = Number(params.get('mois'));
  const mois = MOIS_CHOIX.includes(demande) ? demande : MOIS_DEFAUT;

  useEffect(() => {
    listerCategories().then((d) => setNbCategories((d.categories || []).length)).catch(() => {});
  }, []);

  useEffect(() => {
    let annule = false;
    setErreur(false);
    lireStats({ mois })
      .then((d) => !annule && setDonneesStats(d))
      .catch(() => !annule && setErreur(true));
    return () => { annule = true; };
  }, [mois]);

  if (erreur) return <p role="alert" className="text-center text-red-600 py-16">Impossible de charger vos statistiques.</p>;
  if (!donneesStats) {
    return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-primary"></div></div>;
  }

  const { resume, evolution_mensuelle: evolution, ca_par_categorie: parCategorie, ca_par_ville: parVille, top_produits: top, stock_critique: critique } = donneesStats;
  const totalCommandes = Object.values(resume.commandes_par_statut).reduce((a, b) => a + b, 0);

  const evolutionData = {
    labels: evolution.map((e) => libelleMois(e.mois)),
    datasets: [{ label: 'CA mensuel (GNF)', data: evolution.map((e) => e.chiffre_affaires), borderColor: '#EA580C', backgroundColor: 'rgba(234, 88, 12, 0.1)', tension: 0.4, fill: true }],
  };
  const categorieData = {
    labels: parCategorie.map((c) => c.categorie),
    datasets: [{ label: "Chiffre d'affaires (GNF)", data: parCategorie.map((c) => c.chiffre_affaires), backgroundColor: '#EA580C', borderRadius: 6 }],
  };
  const topData = {
    labels: top.map((p) => p.nom),
    datasets: [{ label: "Chiffre d'affaires (GNF)", data: top.map((p) => p.chiffre_affaires), backgroundColor: '#047857', borderRadius: 6 }],
  };
  const villesData = {
    labels: parVille.map((v) => v.ville),
    datasets: [{ data: parVille.map((v) => v.chiffre_affaires), backgroundColor: COULEURS, borderWidth: 0 }],
  };
  const statutsData = {
    labels: Object.keys(STATUTS).map((s) => STATUTS[s]),
    datasets: [{ data: Object.keys(STATUTS).map((s) => resume.commandes_par_statut[s] ?? 0), backgroundColor: COULEURS_STATUT, borderWidth: 0 }],
  };

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <motion.h1 initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="text-3xl font-black text-accent-dark">Tableau de bord</motion.h1>
        <label className="flex items-center gap-2 text-sm text-gray-600">
          Évolution sur
          <select
            value={mois} onChange={(e) => setParams(e.target.value === String(MOIS_DEFAUT) ? {} : { mois: e.target.value })}
            className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm"
          >
            {MOIS_CHOIX.map((m) => <option key={m} value={m}>{m} mois</option>)}
          </select>
        </label>
      </div>

      {donnees && nbCategories !== null && (
        <GuideDemarrage logo={donnees.boutique?.logo_url} nbCategories={nbCategories} nbProduits={resume.nb_produits} lienPartage={lienPartage} />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <Kpi icone={FiDollarSign} couleur="bg-green-100 text-green-600" titre="Chiffre d'affaires" valeur={formatPrice(resume.chiffre_affaires)} />
        <Kpi icone={FiShoppingBag} couleur="bg-blue-100 text-blue-600" titre="Commandes" valeur={totalCommandes} />
        <Kpi icone={FiUsers} couleur="bg-orange-100 text-orange-600" titre="Clients" valeur={resume.nb_clients} />
        <Kpi icone={FiPackage} couleur="bg-purple-100 text-purple-600" titre="Produits" valeur={resume.nb_produits} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        <Carte titre={`Évolution sur ${mois} mois`} className="lg:col-span-2">
          <div className="h-72"><Line data={evolutionData} options={AVEC_ZERO} /></div>
        </Carte>
        <Carte titre="Commandes par statut">
          <div className="h-72 flex items-center justify-center"><div className="w-full max-w-[300px] h-full"><Doughnut data={statutsData} options={{ maintainAspectRatio: false }} /></div></div>
        </Carte>
        <Carte titre="CA par catégorie">
          <div className="h-72"><Bar data={categorieData} options={AVEC_ZERO} /></div>
        </Carte>
        <Carte titre="Mes meilleures ventes">
          <div className="h-72"><Bar data={topData} options={{ ...SANS_LEGENDE, indexAxis: 'y', scales: { x: AXE_VALEURS } }} /></div>
        </Carte>
        <Carte titre="Ventes par ville">
          <div className="h-72 flex items-center justify-center"><div className="w-full max-w-[300px] h-full"><Doughnut data={villesData} options={{ maintainAspectRatio: false }} /></div></div>
        </Carte>
      </div>

      {critique.length > 0 && (
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-6 border-b border-gray-100 bg-red-50/50">
            <h3 className="text-lg font-bold text-red-800 flex items-center gap-2"><FiAlertTriangle /> Stock critique</h3>
          </div>
          <ul className="divide-y divide-gray-100">
            {critique.map((p) => (
              <li key={p.id} className="p-4 flex items-center justify-between gap-4">
                <Link to={`/dashboard/produits/${p.id}`} className="font-medium text-gray-800 hover:text-primary">{p.nom}</Link>
                <span className="px-3 py-1 bg-red-100 text-red-700 rounded-full font-bold text-sm">{p.stock === 0 ? 'Rupture' : `${p.stock} en stock`}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default TableauDeBord;
