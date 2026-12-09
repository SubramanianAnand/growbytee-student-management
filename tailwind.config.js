export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#4F46E5", dark: "#4338CA", soft: "#EEF2FF" },
        teal: { DEFAULT: "#0D9488" },
        ink: "#0F172A",
        muted: "#475569",
        canvas: "#F8FAFC",
      },
      fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
