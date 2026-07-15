/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        glass: { white: "rgba(255,255,255,0.08)", light: "rgba(255,255,255,0.12)", mid: "rgba(255,255,255,0.15)", strong: "rgba(255,255,255,0.2)" },
        frost: { DEFAULT: "rgba(255,255,255,0.75)", light: "rgba(255,255,255,0.85)" },
        brand: { DEFAULT: "#667eea", light: "#a78bfa", dark: "#764ba2" },
        purple: { DEFAULT: "#667eea", 50: "#eef2ff", 100: "#e0e7ff", 200: "#c7d2fe", 300: "#a5b4fc", 400: "#818cf8", 500: "#667eea", 600: "#764ba2", 700: "#5b21b6", 800: "#4c1d95", 900: "#1e1b4b" },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        heading: ["Inter", "system-ui", "sans-serif"],
      },
      boxShadow: {
        glass: "0 8px 32px 0 rgba(31, 38, 135, 0.25)",
        'glass-sm': "0 4px 16px 0 rgba(31, 38, 135, 0.15)",
        'glass-lg': "0 12px 48px 0 rgba(31, 38, 135, 0.35)",
        card: "0 4px 6px -1px rgba(0,0,0,0.06), 0 2px 4px -1px rgba(0,0,0,0.03)",
      },
      borderRadius: {
        card: "16px",
        btn: "10px",
        input: "10px",
        modal: "16px",
      },
      backdropBlur: {
        glass: "12px",
      },
    },
  },
  plugins: [],
}
