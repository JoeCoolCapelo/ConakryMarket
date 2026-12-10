// Vrai si le navigateur peut créer un contexte WebGL matériel (webgl2, sinon webgl).
// Le contexte d'essai est libéré aussitôt : les navigateurs limitent le nombre de contextes ouverts.
export function webglDisponible() {
  try {
    if (typeof document === 'undefined' || typeof window === 'undefined') return false;
    // Sans ces interfaces (jsdom, navigateurs très anciens), inutile de tenter getContext.
    if (typeof window.WebGLRenderingContext === 'undefined' && typeof window.WebGL2RenderingContext === 'undefined') {
      return false;
    }
    const canvas = document.createElement('canvas');
    // Sans « majorPerformanceCaveat », WebGL rendu par logiciel passerait : trop lent, on préfère le dessin.
    const options = { failIfMajorPerformanceCaveat: true };
    const contexte = canvas.getContext('webgl2', options) || canvas.getContext('webgl', options);
    if (!contexte) return false;
    contexte.getExtension?.('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export default webglDisponible;
