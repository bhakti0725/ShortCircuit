/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        void: "#08090c",
        panel: "#0e1015",
        line: "#1c2028",
        phosphor: "#39ff88",
        signal: "#39d0ff",
        amber: "#ffb454",
        crimson: "#ff5c6c",
        mist: "#8b93a1",
      },
      fontFamily: {
        mono: ["JetBrains Mono", "Fira Code", "ui-monospace", "SFMono-Regular", "monospace"],
        sans: ["Inter", "ui-sans-serif", "system-ui"],
      },
      boxShadow: {
        glow: "0 0 20px rgba(57, 255, 136, 0.15)",
        glowSignal: "0 0 20px rgba(57, 208, 255, 0.15)",
      },
      keyframes: {
        blink: { "0%, 49%": { opacity: 1 }, "50%, 100%": { opacity: 0 } },
        scan: { "0%": { transform: "translateY(-100%)" }, "100%": { transform: "translateY(100%)" } },
      },
      animation: {
        blink: "blink 1s step-start infinite",
        scan: "scan 3s linear infinite",
      },
    },
  },
  plugins: [],
};
