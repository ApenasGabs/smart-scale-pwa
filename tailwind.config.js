/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Schibsted Grotesk"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Big Shoulders Display"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        'bg-app': 'var(--color-bg-app)',
        surface: 'var(--color-surface)',
        border: 'var(--color-border)',
        'text-primary': 'var(--color-text-primary)',
        'text-secondary': 'var(--color-text-secondary)',
        'text-muted': 'var(--color-text-muted)',
        'brand-tint': 'var(--color-brand-tint)',
        'on-brand': 'var(--color-on-brand)',
        success: 'var(--color-success)',
        warning: 'var(--color-warning)',
        'warning-tint': 'var(--color-warning-tint)',
        danger: 'var(--color-danger)',
        'danger-tint': 'var(--color-danger-tint)',
        'range-low': 'var(--color-range-low)',
        'range-healthy': 'var(--color-range-healthy)',
        'range-over': 'var(--color-range-over)',
        'range-obese': 'var(--color-range-obese)',
        scrim: 'var(--color-scrim)',
        brand: 'var(--color-brand)',
      }
    },
  },
  plugins: [],
}
