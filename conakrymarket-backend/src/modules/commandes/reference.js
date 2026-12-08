// Référence affichée d'une commande : CMD-0042, CMD-12345.
function formaterReference(numero) {
  return 'CMD-' + String(numero).padStart(4, '0');
}

module.exports = { formaterReference };
