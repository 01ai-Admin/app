/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // КРЕМ palette — monochrome neutral scale
        // КРЕМ-1 #F2F2F2 · КРЕМ-2 #BFBFBF · КРЕМ-3 #8C8C8C · КРЕМ-4 #404040 · КРЕМ-5 #0D0D0D
        brand: {
          50:  "#F2F2F2",  // КРЕМ-1
          100: "#E5E5E5",
          200: "#D2D2D2",
          300: "#BFBFBF",  // КРЕМ-2
          400: "#A6A6A6",
          500: "#8C8C8C",  // КРЕМ-3
          600: "#737373",
          700: "#595959",
          800: "#404040",  // КРЕМ-4
          900: "#262626",
          950: "#0D0D0D",  // КРЕМ-5
        },
      },
      fontFamily: {
        mono: ["'JetBrains Mono'", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
