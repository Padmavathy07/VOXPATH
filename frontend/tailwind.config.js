/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        vox: {
          navy: '#132238',
          'navy-light': '#1E3354',
          'navy-dark': '#0B1524',
          ivory: '#FAF9F6',
          cream: '#F1EFE9',
          amber: '#F59E0B',
          'amber-bright': '#FBBF24',
          'amber-dark': '#B45309',
          teal: '#0D9488',
          'teal-dark': '#0F766E',
          red: '#DC2626',
          'red-dark': '#991B1B',
          slate: '#334155',
          charcoal: '#12161F',
          'surface-dark': '#1B2230',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'Noto Sans Tamil',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 4px 20px rgba(15, 23, 42, 0.06)',
        elevated: '0 10px 30px rgba(15, 23, 42, 0.12)',
      },
    },
  },
  plugins: [],
};
