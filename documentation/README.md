# Documentation ConakryMarket

| Fichier | Contenu |
|---|---|
| `Documentation_Technique_Conakry_Market.docx` / `.pdf` | Architecture, API REST, sécurité, exploitation, audit de la branche `refonte/multi-boutiques` |
| `Guide_Utilisateur_Conakry_Market.docx` / `.pdf` | Guide client (acheteur), marchand et administrateur |
| `diagrammes/*.svg` | Sources modifiables des diagrammes |
| `images/captures/*.jpg` | Captures réelles de l'environnement local de démonstration (données fictives) |
| `images/diagrammes/*.png` | Diagrammes rendus pour les documents |
| `sources/` | Générateurs : contenu, mise en page Word, captures, diagrammes |

Les DOCX sont entièrement modifiables dans Word. Pour régénérer les documents (Windows, Node 20+, Microsoft Word installé) :

```powershell
cd documentation/sources
npm install
node diagrammes.cjs        # SVG + PNG des diagrammes
node build.cjs             # les deux DOCX (contenu : contenu-technique.cjs, contenu/*.cjs, contenu-guide.cjs)
powershell -ExecutionPolicy Bypass -File pdf.ps1   # met à jour la table des matières et exporte les PDF
```

`captures.cjs` reprend les captures d'écran : il exige le backend local lancé sur le port 5000 avec la base de développement et les boutiques de démonstration, et passe une commande fictive dans `mode-fanta`. Ne jamais le lancer contre la production.

Aucun secret ne figure dans ces documents ni dans leurs sources.
