import {fileURLToPath} from 'node:url';
import {readdir} from 'node:fs/promises';
import {build} from 'vite';

const testsDirectory = fileURLToPath(new URL('.', import.meta.url));
const testFiles = (await readdir(testsDirectory)).filter((file) => file.endsWith('.test.ts')).sort();

for (const testFile of testFiles) {
  const entry = fileURLToPath(new URL(testFile, import.meta.url));
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      target: 'node20',
      lib: {entry, formats: ['es'], fileName: testFile.replace(/\.test\.ts$/, '')},
      rollupOptions: {
        external: ['node:assert/strict', 'node:test'],
        output: {inlineDynamicImports: true}
      }
    }
  });

  const output = Array.isArray(result) ? result.flatMap((item) => item.output) : result.output;
  const testBundle = output.find((item) => item.type === 'chunk');
  if (!testBundle || testBundle.type !== 'chunk') {
    throw new Error(`Aesthetic web test bundle was not generated for ${testFile}`);
  }
  const source = Buffer.from(testBundle.code).toString('base64');
  await import(`data:text/javascript;base64,${source}`);
}
