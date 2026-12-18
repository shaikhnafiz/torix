/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      transitionTimingFunction: {
        'organic': 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      colors: {
        canvas: '#FAF7F2',       // Warm Buttermilk Cream
        oatmeal: '#F2ECE1',      // Elevated Containers
        card: '#FFFFFF',         // Active Preview Cards
        terracotta: {
          DEFAULT: '#D96B43',    // Primary CTA Button
          hover: '#C45A33',
        },
        forest: {
          DEFAULT: '#2E5A44',    // Secondary / Success Accent
          hover: '#264B38',
        },
        espresso: '#1E1B18',     // Primary Text
        taupe: '#6E655D',        // Secondary Text
        cream: {
          50: '#FDFBF7',
          100: '#FAF7F2',
          200: '#F2ECE1',
          300: '#E7DEC9',
          400: '#D5C7AA',
          border: 'rgba(30, 27, 24, 0.08)',
          hover: 'rgba(30, 27, 24, 0.04)',
          active: 'rgba(30, 27, 24, 0.08)',
        }
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Outfit"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        'ambient': '0 12px 32px -8px rgba(30, 27, 24, 0.08)',
        'ambient-sm': '0 4px 16px -4px rgba(30, 27, 24, 0.06)',
        'ambient-lg': '0 20px 40px -12px rgba(30, 27, 24, 0.12)',
        'tactile': '0 2px 0 0 rgba(30, 27, 24, 0.08)',
      },
      borderRadius: {
        '3xl': '1.5rem',
        '2xl': '1rem',
      }
    },
  },
  plugins: [],
};
