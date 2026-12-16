import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./features/**/*.{ts,tsx}",
    "./hooks/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    container: {
      center: true,
      padding: {
        DEFAULT: "1rem",
        sm: "1.25rem",
        lg: "1.75rem",
        xl: "2rem",
        "2xl": "2.5rem",
      },
      screens: {
        "2xl": "1280px",
      },
    },
    extend: {
      colors: {
        // Canonical Naje Health palette. Keep component colors in this token set.
        primary: {
          // Use the accessible action shade for unqualified `primary` utilities.
          // Keep the lighter 500 shade available as `primary-500` for accents.
          DEFAULT: "rgb(var(--color-primary-600-rgb) / <alpha-value>)",
          50: "rgb(var(--color-primary-50-rgb) / <alpha-value>)",
          100: "rgb(var(--color-primary-100-rgb) / <alpha-value>)",
          200: "rgb(var(--color-primary-200-rgb) / <alpha-value>)",
          300: "rgb(var(--color-primary-300-rgb) / <alpha-value>)",
          400: "rgb(var(--color-primary-400-rgb) / <alpha-value>)",
          500: "rgb(var(--color-primary-500-rgb) / <alpha-value>)",
          600: "rgb(var(--color-primary-600-rgb) / <alpha-value>)",
          700: "rgb(var(--color-primary-700-rgb) / <alpha-value>)",
          800: "rgb(var(--color-primary-800-rgb) / <alpha-value>)",
          900: "rgb(var(--color-primary-900-rgb) / <alpha-value>)",
        },
        secondary: "rgb(var(--color-secondary-rgb) / <alpha-value>)",
        accent: "rgb(var(--color-accent-rgb) / <alpha-value>)",
        success: "rgb(var(--color-success-rgb) / <alpha-value>)",
        warning: "rgb(var(--color-warning-rgb) / <alpha-value>)",
        danger: "rgb(var(--color-error-rgb) / <alpha-value>)",
        info: "rgb(var(--color-info-rgb) / <alpha-value>)",
        ink: "rgb(var(--color-ink-rgb) / <alpha-value>)",
        background: "rgb(var(--color-background-rgb) / <alpha-value>)",
        workspace: "var(--color-workspace)",
        surface: "rgb(var(--color-surface-rgb) / <alpha-value>)",
        text: "rgb(var(--color-text-primary-rgb) / <alpha-value>)",
        muted: "rgb(var(--color-text-muted-rgb) / <alpha-value>)",
        border: "rgb(var(--color-border-rgb) / <alpha-value>)",
        wellness: "var(--color-wellness)",
        "wellness-light": "var(--color-wellness-light)",
        "surface-secondary": "var(--color-surface-secondary)",
        "surface-selected": "var(--color-surface-selected)",
        "text-secondary": "var(--color-text-secondary)",
        "text-inverse": "var(--color-text-inverse)",
        "input-border": "var(--color-input-border)",
        disabled: "rgb(var(--color-disabled-rgb) / <alpha-value>)",
        "success-light": "var(--color-success-light)",
        "warning-light": "var(--color-warning-light)",
        "error-light": "var(--color-error-light)",
        "info-light": "var(--color-info-light)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: {
        xl: "0.875rem",
      },
      boxShadow: {
        // Flat/bordered by default (docs/03 §6, docs/06 "Shadows") — these two
        // remain only for true floating layers (dropdown/select/modal), never cards.
        subtle: "0 8px 24px rgba(17, 24, 39, 0.06)",
        soft: "0 4px 16px rgba(17, 24, 39, 0.04)",
      },
    },
  },
  plugins: [],
};

export default config;
