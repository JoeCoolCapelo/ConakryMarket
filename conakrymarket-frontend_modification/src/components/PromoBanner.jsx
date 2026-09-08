import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight } from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';

const SLIDES = [
  {
    title: 'Des produits de qualité',
    highlight: 'à prix avantageux',
    text: 'Soutenez les commerçants locaux et faites vos achats en toute confiance.',
    cta: 'Découvrir',
    to: '/catalogue',
    image: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=500&q=80',
  },
  {
    title: 'Livraison rapide',
    highlight: 'partout en Guinée',
    text: 'Recevez vos commandes à Conakry et en province, où que vous soyez.',
    cta: 'Commander',
    to: '/catalogue',
    image: 'https://images.unsplash.com/photo-1526367790999-0150786686a2?w=500&q=80',
  },
  {
    title: 'Devenez vendeur',
    highlight: 'sur ConakryMarket',
    text: 'Développez votre activité et touchez des milliers de clients.',
    cta: 'Commencer',
    to: '/inscription',
    image: 'https://images.unsplash.com/photo-1556740738-b6a63e27c4df?w=500&q=80',
  },
];

/**
 * Bannière promo avec carrousel automatique et dots, pensée pour mobile.
 */
const PromoBanner = () => {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const slide = SLIDES[index];

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-accent-dark to-accent-light shadow-sm">
      <AnimatePresence mode="wait">
        <motion.div
          key={index}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          className="relative flex items-center justify-between gap-3 p-5 min-h-[150px]"
        >
          <div className="flex-1 z-10">
            <h3 className="text-white font-black text-lg leading-tight">
              {slide.title}
              <br />
              <span className="text-primary-light">{slide.highlight}</span>
            </h3>
            <p className="text-gray-300 text-xs mt-2 leading-snug max-w-[180px]">{slide.text}</p>
            <Link
              to={slide.to}
              className="inline-flex items-center gap-1.5 mt-4 bg-primary text-white text-sm font-bold px-4 py-2 rounded-full active:scale-95 transition-transform"
            >
              {slide.cta} <FiArrowRight size={14} />
            </Link>
          </div>
          <img
            src={slide.image}
            alt=""
            className="w-24 h-24 object-cover rounded-xl opacity-90 shrink-0"
          />
        </motion.div>
      </AnimatePresence>

      {/* Dots */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
        {SLIDES.map((_, i) => (
          <button
            key={i}
            onClick={() => setIndex(i)}
            aria-label={`Aller à la diapositive ${i + 1}`}
            className={`h-1.5 rounded-full transition-all ${
              i === index ? 'w-5 bg-primary' : 'w-1.5 bg-white/40'
            }`}
          />
        ))}
      </div>
    </div>
  );
};

export default PromoBanner;
