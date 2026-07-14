import fs from 'node:fs';
import {fileURLToPath, URL} from 'node:url';
import {defineConfig} from 'vite';
import vue from '@vitejs/plugin-vue';

function permissionMockPlugin() {
  return {
    name: 'emis-permission-mock',
    configureServer(server: {middlewares: {use: (path: string, handler: (req: {method?: string}, res: {setHeader: (name: string, value: string) => void; end: (body: string) => void}, next: () => void) => void) => void}}) {
      if (process.env.VITE_ENABLE_MENU_MOCK === 'false') return;
      const fixturePath = fileURLToPath(new URL('../../packages/config/fixtures/emis-system-permission.json', import.meta.url));
      const fixture = fs.readFileSync(fixturePath, 'utf8');
      server.middlewares.use('/emis/sso/getSsoSystemByEmpidAndSystemidDtoWbXt.json', (request, response, next) => {
        if (request.method !== 'POST') return next();
        response.setHeader('Content-Type', 'application/json');
        response.end(fixture);
      });
    }
  };
}

export default defineConfig({
  plugins: [permissionMockPlugin(), vue({
    template: {
      compilerOptions: {
        isCustomElement: (tag) => tag.startsWith('emis-')
      }
    }
  })]
});
