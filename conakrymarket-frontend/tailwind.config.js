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
        // Accueil : nuit indigo (pagnes teints) et kraft (le carton).
        nuit: '#161B33',
        kraft: '#E9DCC6',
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
