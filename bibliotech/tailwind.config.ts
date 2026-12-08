import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        biblio: {
          navy: '#142B4A',
          'navy-light': '#1E3A63',
          primary: '#2563EB',
          'primary-hover': '#1D4ED8',
          sky: '#38BDF8',
          bg: '#F5F7FB',
          surface: '#FFFFFF',
          ink: '#172033',
          muted: '#5B677D',
          border: '#E2E8F0',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(20, 43, 74, 0.06), 0 1px 2px rgba(20, 43, 74, 0.04)',
        elevated: '0 10px 25px -5px rgba(20, 43, 74, 0.1), 0 8px 10px -6px rgba(20, 43, 74, 0.05)',
      },
    },
  },
  plugins: [],
};

export default config;
