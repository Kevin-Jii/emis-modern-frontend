function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function escapeAttribute(value) {
  return escapeHtml(value).replaceAll('"', '&quot;');
}

function plainText(node) {
  if (typeof node.value === 'string') return node.value;
  if (!Array.isArray(node.children)) return '';
  return node.children.map(plainText).join('');
}

function titleFromMeta(meta) {
  if (!meta) return '';
  const match = meta.match(/title=(?:"([^"]+)"|'([^']+)'|(\S+))/);
  return match?.slice(1).find(Boolean)?.trim() || '';
}

function transformChildren(parent, inheritedHeading = '') {
  if (!Array.isArray(parent.children)) return;

  let currentHeading = inheritedHeading;
  parent.children = parent.children.map((node) => {
    if (node.type === 'heading') {
      currentHeading = plainText(node).trim() || currentHeading;
      return node;
    }

    if (node.type === 'code' && node.lang?.toLowerCase() === 'mermaid') {
      const label = titleFromMeta(node.meta) || `${currentHeading || '项目'}流程图`;
      return {
        type: 'html',
        value: [
          `<flow-diagram data-label="${escapeAttribute(label)}">`,
          '<pre class="flow-diagram-source"><code>',
          escapeHtml(node.value),
          '</code></pre>',
          '</flow-diagram>'
        ].join('')
      };
    }

    transformChildren(node, currentHeading);
    return node;
  });
}

export default function remarkFlowDiagram() {
  return (tree) => transformChildren(tree);
}
