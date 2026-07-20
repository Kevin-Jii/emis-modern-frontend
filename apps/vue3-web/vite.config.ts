import {defineConfig, loadEnv} from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiTarget = env.VITE_EMIS_API_TARGET || 'http://127.0.0.1:8921';
  const apiProxy = {
    '/api': {
      target: apiTarget,
      changeOrigin: true,
      secure: false
    },
    '/emis': {
      target: apiTarget,
      changeOrigin: true,
      secure: false
    },
    '/login': {
      target: apiTarget,
      changeOrigin: true,
      secure: false
    },
    '/static': {
      target: apiTarget,
      changeOrigin: true,
      secure: false
    }
  };

  return {
    server: {
      proxy: apiProxy
    },
    preview: {
      proxy: apiProxy
    },
    plugins: [vue({
      template: {
        compilerOptions: {
          isCustomElement: (tag) => tag.startsWith('emis-')
        }
      }
    })]
  };
});
