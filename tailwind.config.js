/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        navy: {
          950: '#061120',
          900: '#0A192F',
          850: '#0F223D',
          800: '#132A4A',
          700: '#1E3A5F',
          600: '#2A4F7C',
        },
        teal: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          200: '#99F6E4',
          400: '#2DD4BF',
          500: '#14B8A6',
          600: '#0D9488',
          700: '#0F766E',
          800: '#115E59',
        },
      },
      boxShadow: {
        vault: '0 1px 2px rgba(10,25,47,0.04), 0 4px 16px rgba(10,25,47,0.06)',
        'vault-lg': '0 4px 12px rgba(10,25,47,0.06), 0 18px 40px rgba(10,25,47,0.10)',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.22s ease-out',
      },
    },
  },
  plugins: [],
};
