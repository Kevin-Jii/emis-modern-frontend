import {defineConfig, loadEnv} from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiTarget = env.VITE_EMIS_API_TARGET || 'http://127.0.0.1:8921';
  const applicationOrigin = env.VITE_EMIS_AESTHETIC_ORIGIN || 'http://127.0.0.1:8713';

  return {
    base: '/aesthetic/',
    plugins: [
      vue({
        template: {
          compilerOptions: {
            isCustomElement: (tag) => tag.startsWith('emis-')
          }
        }
      })
    ],
    server: {
      origin: applicationOrigin,
      proxy: {
        '/api': {target: apiTarget, changeOrigin: true, secure: false}
      }
    },
    preview: {
      port: 8713,
      strictPort: true,
      proxy: {
        '/api': {target: apiTarget, changeOrigin: true, secure: false}
      }
    },
    build: {target: 'esnext'}
  };
});
