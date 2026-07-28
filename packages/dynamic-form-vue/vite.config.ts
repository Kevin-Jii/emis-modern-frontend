import {defineConfig} from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue({
    template: {
      compilerOptions: {
        isCustomElement: (tag) => tag.startsWith('emis-')
      }
    }
  })],
  build: {
    emptyOutDir: false,
    lib: {
      entry: {
        index: 'src/index.ts',
        core: 'src/core.ts'
      },
      formats: ['es'],
      fileName: (_, entryName) => `${entryName}.js`,
      cssFileName: 'index'
    },
    rollupOptions: {
      external: ['vue', 'element-plus', '@element-plus/icons-vue', '@emis/ui-vue', '@emis/plugin-contract']
    }
  }
});
