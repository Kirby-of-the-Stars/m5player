/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'macos-red': '#FF5F57',
        'macos-yellow': '#FFBD2E',
        'macos-green': '#28CA41',
      },
      fontFamily: {
        'sans': ['-apple-system', 'SF Pro', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
}