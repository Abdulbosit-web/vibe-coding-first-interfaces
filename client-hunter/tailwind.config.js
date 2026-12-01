/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["Manrope", "system-ui", "sans-serif"] },
      colors: {
        ink: "#0e1013",
        graphite: "#16191e",
        slate2: "#1d2128",
        navy: "#0b1626",
        tiffany: "#81d8d0",
        tiffanyDeep: "#0abab5",
      },
    },
  },
  plugins: [],
};
