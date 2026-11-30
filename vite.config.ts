import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

// porta do servidor do jogo (os testes usam outra, com banco separado: ver playwright.config.ts)
const API = process.env.PORTA_API ?? '8797';
const proxy = { '/mp': { target: `ws://localhost:${API}`, ws: true }, '/api': `http://localhost:${API}` };

// base relativa: a pasta dist/ funciona em qualquer servidor estático ou subpasta
export default defineConfig({
  base: './',
  plugins: [tailwindcss()],
  // multiplayer (WebSocket) e ranking local (HTTP) no servidor do jogo (servidor/index.mjs)
  server: { proxy },
  preview: { proxy },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
