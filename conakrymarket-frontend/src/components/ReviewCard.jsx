import React from 'react';
import { FiStar } from 'react-icons/fi';
import { formatDate } from '../utils/formatDate';

// avis : { nom_client, note, commentaire, cree_le } (nom déjà abrégé par l'API : « Mariama D. »).
const ReviewCard = ({ avis }) => {
  return (
    <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
      <div className="flex justify-between items-start mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-light to-primary flex items-center justify-center text-white font-bold text-lg">
            {avis.nom_client?.charAt(0).toUpperCase() || 'U'}
          </div>
          <div>
            <p className="font-semibold text-accent-dark">{avis.nom_client || 'Client'}</p>
            <p className="text-xs text-gray-500">{formatDate(avis.cree_le)}</p>
          </div>
        </div>
        <div className="flex">
          {[...Array(5)].map((_, i) => (
            <FiStar 
              key={i} 
              className={i < avis.note ? "text-yellow-400 fill-current" : "text-gray-200"} 
              size={18}
            />
          ))}
        </div>
      </div>
      
      {avis.commentaire && (
        <p className="text-gray-700 mt-3 leading-relaxed">
          {avis.commentaire}
        </p>
      )}
    </div>
  );
};

export default ReviewCard;
