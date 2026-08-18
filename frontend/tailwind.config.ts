import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        "brand-olive": "#6F7663",
        "brand-cream": "#F4F1EC",
        "brand-charcoal": "#2E2E2C",
        "brand-blue": "#33507D",
      },
      fontFamily: {
        sans: [
          "Inter",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.25rem",
      },
      boxShadow: {
        card: "0 2px 10px 0 rgba(46, 46, 44, 0.08)",
      },
    },
  },
  plugins: [],
} satisfies Config;
