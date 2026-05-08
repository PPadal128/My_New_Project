export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ['Georgia', 'serif'],
        body: ['Verdana', 'sans-serif'],
      },
      colors: {
        ink: '#20130b',
        cream: '#fff3dc',
        ember: '#e75829',
        river: '#16697a',
        mint: '#33c79a',
        sun: '#ffbf47',
      },
      boxShadow: {
        chunky: '12px 12px 0 rgba(32, 19, 11, 0.16)',
        glow: '0 24px 80px rgba(32, 19, 11, 0.28)',
      },
    },
  },
  plugins: [],
};
