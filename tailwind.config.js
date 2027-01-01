/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        garba: {
          lightBg: '#FAF8F5',
          lightCard: '#FFFFFF',
          lightText: '#1E1612',
          lightGold: '#C89B3C',
          darkBg: '#12100E',
          darkCard: '#1C1815',
          darkText: '#F5EFE6',
          darkGold: '#D4AF37',
        },
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Ethiopic"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        luxury: '0 10px 30px -10px rgba(30, 22, 18, 0.08)',
        'luxury-dark': '0 12px 32px -10px rgba(0, 0, 0, 0.55)',
      },
    },
  },
  plugins: [],
};
