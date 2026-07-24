import {fileURLToPath} from 'node:url';
import {build} from 'vite';

const entry = fileURLToPath(new URL('./index.test.ts', import.meta.url));
const result = await build({
  configFile: false,
  logLevel: 'silent',
  build: {
    write: false,
    target: 'node20',
    lib: {
      entry,
      formats: ['es'],
      fileName: 'loading-machine.test'
    },
    rollupOptions: {
      external: ['node:assert/strict', 'node:test'],
      output: {inlineDynamicImports: true}
    }
  }
});

const output = Array.isArray(result) ? result.flatMap(item => item.output) : result.output;
const testBundle = output.find(item => item.type === 'chunk');
if (!testBundle || testBundle.type !== 'chunk') throw new Error('Loading state machine test bundle was not generated');

const source = Buffer.from(testBundle.code).toString('base64');
await import(`data:text/javascript;base64,${source}`);
