import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/zijian/',
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5179,
  },
  preview: {
    host: '127.0.0.1',
    port: 4179,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          editor: [
            '@tiptap/react',
            '@tiptap/starter-kit',
            '@tiptap/extension-image',
            '@tiptap/extension-link',
            '@tiptap/extension-placeholder',
          ],
          importers: ['mammoth', 'unified', 'remark-parse', 'remark-gfm', 'dompurify'],
          export: ['jszip', 'html-to-image'],
          storage: ['dexie'],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/__tests__/**/*.test.ts'],
  },
});
