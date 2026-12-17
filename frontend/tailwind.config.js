/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        atelier: {
          canvas: '#F8F6F2',
          surface: '#EEEAE3',
          card: '#FFFFFF',
          ink: '#171717',
          muted: '#77716B',
          border: '#E3DDD4',
          accent: '#B99A67',
          accentSoft: '#F5EFE6',
          burgundy: '#713D48',
          burgundySoft: '#F7EEF0',
        },
        noir: {
          canvas: '#121110',
          surface: '#1B1918',
          card: '#221F1E',
          ink: '#F8F6F2',
          muted: '#A59E96',
          border: '#2F2B28',
        },
      },
      fontFamily: {
        display: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['Manrope', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        editorial: '0 8px 28px -12px rgba(23, 23, 23, 0.06)',
        'editorial-hover': '0 22px 44px -18px rgba(23, 23, 23, 0.14)',
      },
    },
  },
  plugins: [],
};
