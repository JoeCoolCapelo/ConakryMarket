/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          light: '#F97316',
          DEFAULT: '#EA580C',
          dark: '#C2410C',
        },
        secondary: {
          light: '#059669',
          DEFAULT: '#047857',
          dark: '#065F46',
        },
        background: {
          DEFAULT: '#FFFBEB',
          alt: '#FEF3C7',
        },
        // Accueil : noir bordeaux, blanc cassé, bordeaux satiné et or discret (l'emballage).
        nuit: '#170A0E',
        kraft: '#F2EBE3',
        bordeaux: '#7A1426',
        or: '#C9A45C',
        accent: {
          dark: '#1C1917',
          light: '#292524',
        }
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        'titre-vitrine': ['"Bodoni Moda"', 'Georgia', 'serif'],
        vitrine: ['"Instrument Sans"', 'system-ui', 'sans-serif'],
        // Titres géants de l'accueil (condensé d'affiche).
        affiche: ['Anton', 'Impact', '"Arial Narrow"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
