module.exports = {
  content: ["./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#07080D",
        panel: "#0F111A",
        gold: "#D4AF37",
        goldlight: "#F5D061",
        crimson: "#E63946",
        cyan: "#00F2FE",
      },
      fontFamily: {
        display: ["Syne", "sans-serif"],
        body: ["Outfit", "sans-serif"],
        mono: ["'JetBrains Mono'", "monospace"],
      },
      boxShadow: {
        gold: "0 0 25px rgba(212,175,55,0.25)",
        crimson: "0 0 20px rgba(230,57,70,0.3)",
      },
    },
  },
  plugins: [],
};
