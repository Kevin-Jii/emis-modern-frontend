import { fileURLToPath, URL } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

// identity-web 本地端口 8705（生产 nginx 18705）；/api 代理到 platform 后端 8921。
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 8705,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8921',
        changeOrigin: true,
      },
    },
  },
});
