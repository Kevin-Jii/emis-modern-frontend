import {cp, mkdir} from 'node:fs/promises';

await mkdir('dist/assets', {recursive: true});
await cp('src/assets/bed-card', 'dist/assets/bed-card', {recursive: true});
await cp('src/assets/nrs', 'dist/assets/nrs', {recursive: true});
await cp('src/assets/vital-signs', 'dist/assets/vital-signs', {recursive: true});
await cp('src/assets/emis-project-icon.svg', 'dist/assets/emis-project-icon.svg');
