/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
      },
    },
  },
  safelist: [
    ...Array.from({ length: 101 }, (_, value) => `w-[${value}%]`),
    ...Array.from({ length: 101 }, (_, value) => `h-[${value}%]`),
  ],
  plugins: [],
};
