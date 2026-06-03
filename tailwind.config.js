/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        dom: {
          purple: '#31103f',
          gold: '#ffb300',
        },
      },
    },
  },
  plugins: [],
}