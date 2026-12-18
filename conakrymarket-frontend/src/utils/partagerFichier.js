// Envoie un fichier par le menu « Partager » du téléphone (WhatsApp, etc.) ; à défaut (ordinateur), le télécharge.
// Renvoie 'partage', 'annule' (le menu a été fermé) ou 'telecharge'. Une autre erreur du partage est relancée :
// NotAllowedError signale un geste expiré pendant le chargement, l'appelant propose alors un second appui.
export async function partagerOuTelecharger(blob, nomFichier, titre) {
  const fichier = new File([blob], nomFichier, { type: blob.type || 'application/pdf' });
  if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier], title: titre });
      return 'partage';
    } catch (err) {
      if (err?.name === 'AbortError') return 'annule';
      throw err;
    }
  }
  const url = URL.createObjectURL(blob);
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = nomFichier;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'telecharge';
}
