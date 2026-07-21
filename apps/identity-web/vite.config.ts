import {defineConfig, loadEnv} from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiTarget = env.VITE_EMIS_API_TARGET || 'http://127.0.0.1:8921';

  return {
    plugins: [vue()],
    server: {
      proxy: {
        '/api': {target: apiTarget, changeOrigin: true, secure: false},
        '/login': {target: apiTarget, changeOrigin: true, secure: false}
      }
    },
    preview: {
      proxy: {
        '/api': {target: apiTarget, changeOrigin: true, secure: false},
        '/login': {target: apiTarget, changeOrigin: true, secure: false}
      }
    }
  };
});
