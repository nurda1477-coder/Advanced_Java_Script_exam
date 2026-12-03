import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' нужен, чтобы сайт работал на GitHub Pages (https://user.github.io/repo/)
export default defineConfig({
  base: './',
  plugins: [react()]
});
