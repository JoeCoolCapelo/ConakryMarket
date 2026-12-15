import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { FiChevronDown } from 'react-icons/fi';

// Avec une souris, la réponse s'ouvre au survol et se referme quand le curseur part.
// Un clic la garde ouverte ; un second clic la ferme. Sur écran tactile (sans survol), le toucher l'ouvre et la ferme.
const survolPossible = () => typeof window !== 'undefined' && window.matchMedia?.('(hover: hover)').matches;

const QuestionFaq = ({ question, reponse, variants }) => {
  const [ouvert, setOuvert] = useState(false);
  const [epingle, setEpingle] = useState(false);

  const entrer = () => { if (survolPossible()) setOuvert(true); };
  const sortir = () => { if (survolPossible() && !epingle) setOuvert(false); };
  const cliquer = (e) => {
    e.preventDefault();
    if (ouvert && !epingle) {
      setEpingle(true);
      return;
    }
    setEpingle(!ouvert);
    setOuvert(!ouvert);
  };

  return (
    <motion.details
      variants={variants} open={ouvert} onMouseEnter={entrer} onMouseLeave={sortir}
      className="group bg-white rounded-2xl border border-gray-100 shadow-sm p-5"
    >
      <summary onClick={cliquer} className="flex items-center justify-between gap-4 cursor-pointer list-none">
        <h3 className="text-base font-bold text-gray-900">{question}</h3>
        <FiChevronDown aria-hidden="true" className="shrink-0 text-gray-400 transition-transform group-open:rotate-180" size={18} />
      </summary>
      <p className="mt-3 text-sm text-gray-500 font-medium leading-relaxed">{reponse}</p>
    </motion.details>
  );
};

export default QuestionFaq;
