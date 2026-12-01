import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const base = process.env.VITE_BASE_PATH ?? '/';
if (!/^\/(?:[a-zA-Z0-9._-]+\/)*$/.test(base)) {
  throw new Error('VITE_BASE_PATH must be a slash-delimited public path.');
}

export default defineConfig({
  base,
  plugins: [react(), tailwindcss()],
});
