import React from 'react';

// Pagination « Précédent / Suivant » ; masquée s'il n'y a qu'une page.
const Pagination = ({ page, total, parPage, onChange }) => {
  const nbPages = Math.max(1, Math.ceil(total / parPage));
  if (nbPages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-4 mt-8">
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} className="px-4 py-2 rounded-xl bg-white border border-gray-200 text-sm font-semibold disabled:opacity-40">Précédent</button>
      <span className="text-sm text-gray-500">Page {page} sur {nbPages}</span>
      <button type="button" disabled={page >= nbPages} onClick={() => onChange(page + 1)} className="px-4 py-2 rounded-xl bg-white border border-gray-200 text-sm font-semibold disabled:opacity-40">Suivant</button>
    </nav>
  );
};

export default Pagination;
