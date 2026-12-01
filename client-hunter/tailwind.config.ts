import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        graphite: "#15181c",
        navy: "#0d1b2a",
        tiffany: "#81d8d0",
        tiffanyDeep: "#0abab5",
      },
      boxShadow: {
        glass: "0 8px 32px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.06)",
      },
    },
  },
  plugins: [],
} satisfies Config;
