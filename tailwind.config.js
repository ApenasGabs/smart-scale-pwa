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
        'bg-app': 'rgb(var(--color-bg-app-rgb) / <alpha-value>)',
        surface: 'rgb(var(--color-surface-rgb) / <alpha-value>)',
        border: 'rgb(var(--color-border-rgb) / <alpha-value>)',
        'text-primary': 'rgb(var(--color-text-primary-rgb) / <alpha-value>)',
        'text-secondary': 'rgb(var(--color-text-secondary-rgb) / <alpha-value>)',
        'text-muted': 'rgb(var(--color-text-muted-rgb) / <alpha-value>)',
        'brand-tint': 'rgb(var(--color-brand-tint-rgb) / <alpha-value>)',
        'on-brand': 'rgb(var(--color-on-brand-rgb) / <alpha-value>)',
        success: 'rgb(var(--color-success-rgb) / <alpha-value>)',
        warning: 'rgb(var(--color-warning-rgb) / <alpha-value>)',
        'warning-tint': 'rgb(var(--color-warning-tint-rgb) / <alpha-value>)',
        danger: 'rgb(var(--color-danger-rgb) / <alpha-value>)',
        'danger-tint': 'rgb(var(--color-danger-tint-rgb) / <alpha-value>)',
        'range-low': 'rgb(var(--color-range-low-rgb) / <alpha-value>)',
        'range-healthy': 'rgb(var(--color-range-healthy-rgb) / <alpha-value>)',
        'range-over': 'rgb(var(--color-range-over-rgb) / <alpha-value>)',
        'range-obese': 'rgb(var(--color-range-obese-rgb) / <alpha-value>)',
        scrim: 'rgb(var(--color-scrim-rgb) / <alpha-value>)',
        brand: 'rgb(var(--color-brand-rgb) / <alpha-value>)',
      }
    },
  },
  plugins: [],
}
