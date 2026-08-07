/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // Signature palette: deep clinical red for urgency, calm blue for routine.
        urgent: {
          DEFAULT: "#DC2626",
          bg: "#FEF2F2",
        },
        normal: {
          DEFAULT: "#2563EB",
          bg: "#EFF6FF",
        },
        brand: {
          50: "#FEF2F2",
          100: "#FEE2E2",
          500: "#B91C1C",
          600: "#991B1B",
          700: "#7F1D1D",
        },
      },
      fontFamily: {
        display: ["'Sora'", "sans-serif"],
        body: ["'Inter'", "sans-serif"],
      },
    },
  },
  plugins: [],
};
