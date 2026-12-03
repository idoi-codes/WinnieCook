/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cream: "#FBFAF7",
        canvas: "#EBE6DC",
        ink: "#1C1917",
        brand: {
          DEFAULT: "#1C1917",
          50: "#F5F5F4",
          100: "#E7E5E4",
          200: "#D6D3D1",
          300: "#A8A29E",
          400: "#78716C",
          500: "#44403C",
          600: "#292524",
          700: "#1C1917",
          800: "#12100F",
          900: "#0C0A09",
        },
        leaf: {
          DEFAULT: "#2E6F40",
          50: "#F0F7F2",
          100: "#DCEDE1",
          200: "#BBDCC4",
          300: "#8EC29D",
          400: "#5CA272",
          500: "#3B8654",
          600: "#2E6F40",
          700: "#265833",
          800: "#20472B",
          900: "#1B3B24",
        },
      },
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          '"Segoe UI"',
          "sans-serif",
        ],
      },
      borderRadius: {
        "4xl": "2rem",
        "5xl": "2.5rem",
      },
      boxShadow: {
        card: "0 18px 40px -24px rgba(28, 25, 23, 0.35)",
        soft: "0 10px 24px -16px rgba(28, 25, 23, 0.3)",
        nav: "0 -12px 36px -18px rgba(28, 25, 23, 0.28)",
        hero: "0 24px 50px -28px rgba(28, 25, 23, 0.5)",
      },
    },
  },
  plugins: [],
};
