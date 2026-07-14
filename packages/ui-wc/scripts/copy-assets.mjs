import {cp, mkdir} from 'node:fs/promises';

await mkdir('dist/assets', {recursive: true});
await cp('src/assets/bed-card', 'dist/assets/bed-card', {recursive: true});

