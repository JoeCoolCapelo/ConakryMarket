// Injection des balises Open Graph dans index.html (entre <!--og:debut--> et <!--og:fin-->).
const BLOC = /<!--og:debut-->[\s\S]*?<!--og:fin-->/;

const ECHAPPEMENTS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const echapper = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ECHAPPEMENTS[c]);

function injecterOpenGraph(html, { titre, description, image, url }) {
  if (!BLOC.test(html)) return html;
  const t = echapper(titre);
  const d = echapper(description);
  const lignes = [
    '<!--og:debut-->',
    `<title>${t}</title>`,
    `<meta name="description" content="${d}" />`,
    '<meta property="og:type" content="website" />',
    `<meta property="og:title" content="${t}" />`,
    `<meta property="og:description" content="${d}" />`,
  ];
  if (image && /^https?:\/\//i.test(image)) {
    lignes.push(`<meta property="og:image" content="${echapper(image)}" />`);
  }
  lignes.push(
    `<meta property="og:url" content="${echapper(url)}" />`,
    `<meta name="twitter:card" content="${image && /^https?:\/\//i.test(image) ? 'summary_large_image' : 'summary'}" />`,
    '<!--og:fin-->',
  );
  // Fonction de remplacement : « $ » dans le contenu ne doit pas être interprété.
  return html.replace(BLOC, () => lignes.join('\n    '));
}

module.exports = { injecterOpenGraph };
