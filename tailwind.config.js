/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // RedThread palette: red for urgency and primary actions, blue for routine info and accents.
        urgent: {
          DEFAULT: "#DC2626",
          bg: "#FEF2F2",
        },
        normal: {
          DEFAULT: "#1D4ED8",
          bg: "#EFF6FF",
        },
        brand: {
          50: "#FEF2F2",
          100: "#FEE2E2",
          500: "#DC2626",
          600: "#B91C1C",
          700: "#991B1B",
        },
      },
      fontFamily: {
        display: ["'Inter Tight'", "Inter", "sans-serif"],
        body: ["'Inter'", "sans-serif"],
      },
    },
  },
  plugins: [],
};
