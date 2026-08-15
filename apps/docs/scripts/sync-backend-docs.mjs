import {access, cp, mkdir, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const frontendRoot = path.resolve(appRoot, '../..');
const backendRoot = path.resolve(
  process.env.EMIS_BACKEND_ROOT || path.resolve(frontendRoot, '../emis-Unified-go')
);
const backendDocsRoot = path.join(backendRoot, 'docs');
const backendOutputRoot = path.join(appRoot, 'src/content/docs/backend/reference');
const frontendOutputRoot = path.join(appRoot, 'src/content/docs/frontend/reference');

function yamlString(value) {
  return JSON.stringify(value.replace(/\s+/g, ' ').trim());
}

function stripLeadingMetadata(source) {
  return source
    .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '')
    .replace(/^\s*<!--[\s\S]*?-->\s*/, '');
}

async function embedLinkedMermaidDiagrams(source, sourceRoot, relativeFile) {
  const diagramBlockPattern =
    /(?:[^\r\n]*源文件和渲染图片位于：\r?\n\r?\n)?-\s+\[[^\]\r\n]+\]\(([^)\r\n]+\.mmd)\)\r?\n-\s+\[[^\]\r\n]+\]\([^)\r\n]+\.png\)\r?\n\r?\n!\[([^\]\r\n]*)\]\([^)\r\n]+\.png\)/g;
  const matches = [...source.matchAll(diagramBlockPattern)];
  if (matches.length === 0) return source;

  const sourcePath = path.join(sourceRoot, relativeFile);
  let output = '';
  let cursor = 0;

  for (const match of matches) {
    const diagramPath = path.resolve(path.dirname(sourcePath), match[1]);
    const isInsideSource = diagramPath.startsWith(`${path.resolve(sourceRoot)}${path.sep}`);
    if (!isInsideSource || !(await exists(diagramPath))) continue;

    const diagramSource = (await readFile(diagramPath, 'utf8')).trim();
    const label = match[2]?.trim() || '流程图';
    output += source.slice(cursor, match.index);
    output += `\`\`\`mermaid title="${label.replaceAll('"', '\\"')}"\n${diagramSource}\n\`\`\``;
    cursor = match.index + match[0].length;
  }

  return cursor === 0 ? source : `${output}${source.slice(cursor)}`;
}

function rewriteBackendLinks(source, relativeFile) {
  const sourceDirectory = path.posix.dirname(relativeFile.split(path.sep).join('/'));

  return source.replace(/\]\(([^)]+)\)/g, (match, target) => {
    if (/^(?:https?:|mailto:|#|\/)/.test(target)) return match;

    const [rawPath, fragment] = target.split('#', 2);
    const suffix = fragment ? `#${fragment}` : '';
    const normalized = rawPath.replace(/^\.\//, '');

    const resolved = path.posix.normalize(path.posix.join(sourceDirectory, normalized));
    if (resolved === '../README.md') {
      return `](/backend/overview/${suffix})`;
    }
    if (resolved.startsWith('assets/')) {
      return `](/backend-assets/${resolved.slice('assets/'.length)}${suffix})`;
    }
    if (resolved.endsWith('.md') && !resolved.startsWith('../')) {
      const slug = resolved.slice(0, -3).replace(/^docs\//, '');
      return `](/backend/reference/${slug}/${suffix})`;
    }
    return match;
  });
}

async function syncMarkdownDirectory(sourceRoot, targetRoot, description) {
  const files = [];

  async function collectMarkdownFiles(currentRoot, relativeRoot = '') {
    const entries = (await readdir(currentRoot, {withFileTypes: true})).sort((left, right) =>
      left.name.localeCompare(right.name)
    );
    for (const entry of entries) {
      const relativePath = path.join(relativeRoot, entry.name);
      if (entry.isDirectory()) {
        await collectMarkdownFiles(path.join(currentRoot, entry.name), relativePath);
      } else if (entry.isFile() && entry.name.endsWith('.md')) {
        files.push(relativePath);
      }
    }
  }

  await collectMarkdownFiles(sourceRoot);

  await rm(targetRoot, {recursive: true, force: true});
  await mkdir(targetRoot, {recursive: true});

  for (const file of files) {
    const sourcePath = path.join(sourceRoot, file);
    const targetPath = path.join(targetRoot, file);
    await mkdir(path.dirname(targetPath), {recursive: true});
    let raw = stripLeadingMetadata(await readFile(sourcePath, 'utf8'));
    if (sourceRoot === backendDocsRoot) {
      raw = await embedLinkedMermaidDiagrams(raw, sourceRoot, file);
    }
    const title = raw.match(/^#\s+(.+)$/m)?.[1]?.trim() || path.basename(file, '.md');
    const body = sourceRoot === backendDocsRoot ? rewriteBackendLinks(raw, file) : raw;
    const frontmatter = [
      '---',
      `title: ${yamlString(title)}`,
      `description: ${yamlString(description)}`,
      '---',
      '',
      '<!-- 此文件由 scripts/sync-backend-docs.mjs 同步，请修改原始文档。 -->',
      ''
    ].join('\n');
    await writeFile(targetPath, `${frontmatter}${body.trimStart()}\n`);
  }
}

async function exists(target) {
  try {
    await access(target);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  await syncMarkdownDirectory(
    path.join(frontendRoot, 'docs'),
    frontendOutputRoot,
    '从 modern-monorepo 根目录同步的前端专题文档。'
  );

  if (!(await exists(backendDocsRoot))) {
    console.warn(`[docs] 未找到后端文档目录 ${backendDocsRoot}，继续使用仓库内快照。`);
    return;
  }

  await syncMarkdownDirectory(
    backendDocsRoot,
    backendOutputRoot,
    '从 emis-Unified-go 同步的后端专题文档。'
  );
  await mkdir(path.join(appRoot, 'specs'), {recursive: true});
  await cp(path.join(backendDocsRoot, 'openapi.yaml'), path.join(appRoot, 'specs/emis-openapi.yaml'));

  const backendAssets = path.join(backendDocsRoot, 'assets');
  if (await exists(backendAssets)) {
    await rm(path.join(appRoot, 'public/backend-assets'), {recursive: true, force: true});
    await cp(backendAssets, path.join(appRoot, 'public/backend-assets'), {recursive: true});
  }

  const faviconSource = path.join(backendRoot, 'frontend/static/favicon-192.png');
  if (await exists(faviconSource)) {
    await mkdir(path.join(appRoot, 'public'), {recursive: true});
    await mkdir(path.join(appRoot, 'src/assets'), {recursive: true});
    await cp(faviconSource, path.join(appRoot, 'public/favicon.png'));
    await cp(faviconSource, path.join(appRoot, 'src/assets/emis-logo.png'));
  }

  console.info(`[docs] 已从 ${backendRoot} 同步后端 Markdown、OpenAPI 与品牌资源。`);
}

await main();
