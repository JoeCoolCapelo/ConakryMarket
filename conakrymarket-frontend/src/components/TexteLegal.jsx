import React from 'react';

// Rend le texte simple des pages légales, sans jamais interpréter de HTML :
// paragraphes séparés par une ligne vide, « ## » = intertitre, « - » = élément de liste.
export function decouperTexte(texte) {
  const blocs = [];
  for (const ligne of String(texte || '').split(/\r?\n/)) {
    const l = ligne.trim();
    if (!l) { blocs.push({ type: 'vide' }); continue; }
    if (l.startsWith('## ')) { blocs.push({ type: 'titre', texte: l.slice(3).trim() }); continue; }
    if (l.startsWith('- ')) {
      const prec = blocs[blocs.length - 1];
      if (prec?.type === 'liste') prec.items.push(l.slice(2).trim());
      else blocs.push({ type: 'liste', items: [l.slice(2).trim()] });
      continue;
    }
    const prec = blocs[blocs.length - 1];
    if (prec?.type === 'paragraphe') prec.lignes.push(l);
    else blocs.push({ type: 'paragraphe', lignes: [l] });
  }
  return blocs.filter((b) => b.type !== 'vide');
}

export default function TexteLegal({ texte }) {
  return (
    <div className="space-y-4 text-gray-700 leading-relaxed">
      {decouperTexte(texte).map((b, i) => {
        if (b.type === 'titre') return <h2 key={i} className="pt-4 text-xl font-bold text-accent-dark">{b.texte}</h2>;
        if (b.type === 'liste') {
          return (
            <ul key={i} className="list-disc pl-6 space-y-1">
              {b.items.map((item, j) => <li key={j}>{item}</li>)}
            </ul>
          );
        }
        return <p key={i}>{b.lignes.join(' ')}</p>;
      })}
    </div>
  );
}
