import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: ['class'],
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-jakarta)', 'sans-serif'],
      },
      colors: {
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        card: {
          DEFAULT: 'var(--card)',
          foreground: 'var(--card-foreground)',
        },
        muted: {
          DEFAULT: 'var(--muted)',
          foreground: 'var(--muted-foreground)',
        },
        border: 'var(--border)',
        track: 'var(--track)',
        hero: 'var(--hero)',
        'hero-foreground': 'var(--hero-foreground)',
        lime: {
          DEFAULT: '#C6F432',
          foreground: '#0F1200',
        },
        'profit-green': 'var(--profit-green)',
        'refund-red': 'var(--refund-red)',
        accent: 'var(--accent)',
        store: {
          orvello: '#E8B84A',
          brumes: '#4C8DF6',
          averra: '#D04A63',
        },
      },
      borderRadius: {
        '2xl': '1.5rem',
        '3xl': '1.75rem',
      },
      spacing: {
        '18': '4.5rem',
        'safe-bottom': 'env(safe-area-inset-bottom)',
      },
    },
  },
  plugins: [],
}

export default config
