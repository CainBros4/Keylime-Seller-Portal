/** @type {import('tailwindcss').Config} */
export default {
  content: ["./client/index.html", "./client/src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: "#111110",
          soft: "#2a2a28",
          muted: "#6b6b66",
        },
        paper: {
          DEFAULT: "#f7f4ec",
          card: "#ffffff",
          warm: "#efe9da",
        },
        clay: {
          50: "#fbf5ee",
          100: "#f3e6d3",
          200: "#e7c89a",
          300: "#daa969",
          400: "#cc8d44",
          500: "#b27330",
          600: "#8e5825",
          700: "#6c4220",
          800: "#4d2f19",
          900: "#2f1d10",
        },
        olive: {
          500: "#6b7a3e",
          600: "#566331",
        },
        rust: {
          500: "#a85a3c",
          600: "#854330",
        },
      },
      fontFamily: {
        display: ['"Fraunces"', "ui-serif", "Georgia", "serif"],
        sans: ['"Geist"', "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "Menlo", "monospace"],
      },
      borderRadius: {
        lg: "0.75rem",
        md: "0.5rem",
        sm: "0.375rem",
      },
      boxShadow: {
        card: "0 1px 2px rgba(17,17,16,0.04), 0 4px 16px rgba(17,17,16,0.04)",
        pop: "0 1px 2px rgba(17,17,16,0.05), 0 12px 32px rgba(17,17,16,0.08)",
      },
      keyframes: {
        in: { from: { opacity: "0", transform: "translateY(4px)" }, to: { opacity: "1", transform: "translateY(0)" } },
      },
      animation: { in: "in .25s ease-out both" },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
