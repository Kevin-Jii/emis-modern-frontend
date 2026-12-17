import {ref, type ComputedRef, type ShallowRef} from 'vue';
import {ElMessage} from 'element-plus';
import type {Editor} from '@tiptap/vue-3';
import {getKnowledgeBaseNodes, listKnowledgeBaseLibraries, type DocumentCenterContext, type KnowledgeBaseLibrary, type KnowledgeBaseNode} from '../document-center-api';
import type {DocumentKnowledgeItem, DocumentKnowledgeKind, DocumentKnowledgeSearchPayload} from '../DocumentKnowledgeImportDialog.vue';
import {createProtectedImportHtml, type DocumentProtectedSourceKind} from '../document-protected-content';
import {DISEASE_KNOWLEDGE_PATTERN, KNOWLEDGE_CATEGORY_RESULT_LIMIT, KNOWLEDGE_SEARCH_OPTION_LIMIT, SURGERY_KNOWLEDGE_PATTERN, errorText, escapeHtml, type EditorInsertTarget, type Props} from './document-platform-shared';

type Deps = {
  context: ComputedRef<DocumentCenterContext>; props: Props;
  editor: ShallowRef<Editor | null>; templateEditor: ShallowRef<Editor | null>;
  closeContextMenu: () => void; finishEditorInsertion: (message: string) => void; finishTemplateInsertion: (message: string) => void;
};

export function useKnowledgeImport(deps: Deps) {
  const {context, props, editor, templateEditor, closeContextMenu, finishEditorInsertion, finishTemplateInsertion} = deps;

const knowledgeDialogVisible = ref(false);
const knowledgeInsertTarget = ref<EditorInsertTarget>('document');
const surgeryKnowledgeLoading = ref(false);
const diseaseKnowledgeLoading = ref(false);
const surgeryKnowledgeError = ref('');
const diseaseKnowledgeError = ref('');
const surgeryKnowledgeItems = ref<DocumentKnowledgeItem[]>([]);
const diseaseKnowledgeItems = ref<DocumentKnowledgeItem[]>([]);
let knowledgeSession = 0;
let surgeryKnowledgeRequestSequence = 0;
let diseaseKnowledgeRequestSequence = 0;
let knowledgeLibrariesCache: KnowledgeBaseLibrary[] | undefined;
let surgeryKnowledgeAbortController: AbortController | undefined;
let diseaseKnowledgeAbortController: AbortController | undefined;
}
function activeKnowledgeStatus(status?: string) {
  const normalized = String(status || '').trim().toUpperCase();
  return !normalized || normalized === '0' || normalized === 'ACTIVE' || normalized === 'ENABLED' || normalized === 'PUBLISHED';
}
function knowledgeCategories(library: KnowledgeBaseLibrary, node: KnowledgeBaseNode) {
  const nodeText = [node.name, node.code, node.identifier, node.businessDomain, node.dictionaryType].filter(Boolean).join(' ');
  const libraryText = [library.name, library.code, library.description].filter(Boolean).join(' ');
  const categoriesFor = (source: string) => {
    const categories: DocumentKnowledgeKind[] = [];
    if (SURGERY_KNOWLEDGE_PATTERN.test(source)) categories.push('surgery');
    if (DISEASE_KNOWLEDGE_PATTERN.test(source)) categories.push('disease');
    return categories;
  };
  const libraryCategories = categoriesFor(libraryText);
  return libraryCategories.length ? libraryCategories : categoriesFor(nodeText);
}
function knowledgeNodePath(node: KnowledgeBaseNode, nodes: readonly KnowledgeBaseNode[]) {
  const nodesById = new Map(nodes.map(item => [item.nodeId, item]));
  const names: string[] = [];
  const visited = new Set<number>();
  let current: KnowledgeBaseNode | undefined = node;
  while (current && !visited.has(current.nodeId)) {
    visited.add(current.nodeId);
    if (current.name.trim()) names.unshift(current.name.trim());
    current = current.parentId > 0 ? nodesById.get(current.parentId) : undefined;
  }
  return names.join(' / ');
}
function knowledgeImportItems(library: KnowledgeBaseLibrary, nodes: readonly KnowledgeBaseNode[]) {
  const surgery: DocumentKnowledgeItem[] = [];
  const disease: DocumentKnowledgeItem[] = [];
  const surgeryKeys = new Set<string>();
  const diseaseKeys = new Set<string>();
  for (const node of nodes.filter(item => activeKnowledgeStatus(item.status))) {
    const categories = knowledgeCategories(library, node);
    if (!categories.length) continue;
    const path = knowledgeNodePath(node, nodes);
    const options = (node.options || []).filter(option => activeKnowledgeStatus(option.status));
    const sources = options.map(option => ({
      id: `${library.knowledgeBaseId}:${node.nodeId}:${option.optionId}`,
      optionId: option.optionId,
      title: String(option.text || option.value || node.name).trim(),
      value: String(option.value || '').trim(),
      comment: String(option.comment || '').trim(),
      pinyinCode: String(option.pinyinCode || '').trim(),
      wubiCode: String(option.wubiCode || '').trim()
    }));
    for (const source of sources) {
      if (!source.title) continue;
      const detail = [
        library.name,
        path,
        source.value && source.value !== source.title ? `编码 ${source.value}` : '',
        source.pinyinCode ? `拼音 ${source.pinyinCode}` : '',
        source.wubiCode ? `五笔 ${source.wubiCode}` : '',
        source.comment
      ].filter(Boolean).join(' · ');
      const content = `<p data-knowledge-base-id="${library.knowledgeBaseId}" data-knowledge-node-id="${node.nodeId}" data-knowledge-option-id="${escapeHtml(String(source.optionId))}" data-knowledge-option-value="${escapeHtml(source.value)}">${escapeHtml(source.title)}${source.comment ? `<br>${escapeHtml(source.comment)}` : ''}</p>`;
      const item: DocumentKnowledgeItem = {
        id: source.id,
        optionId: source.optionId,
        value: source.value,
        title: source.title,
        detail,
        content
      };
      const dedupeKey = source.optionId > 0
        ? `option:${source.optionId}`
        : `value:${source.value.toLocaleLowerCase()}`;
      for (const category of categories) {
        const target = category === 'surgery' ? surgery : disease;
        const keys = category === 'surgery' ? surgeryKeys : diseaseKeys;
        if (keys.has(dedupeKey)) continue;
        keys.add(dedupeKey);
        target.push(item);
      }
    }
  }
  return {surgery, disease};
}
function dedupeKnowledgeItems(items: readonly DocumentKnowledgeItem[]) {
  const seen = new Set<string>();
  return items.filter(item => {
    const optionId = String(item.optionId).trim();
    const key = optionId ? `option:${optionId}` : `value:${item.value.trim().toLocaleLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, KNOWLEDGE_CATEGORY_RESULT_LIMIT);
}
function setKnowledgeLoading(kind: DocumentKnowledgeKind, value: boolean) {
  if (kind === 'surgery') surgeryKnowledgeLoading.value = value;
  else diseaseKnowledgeLoading.value = value;
}
function setKnowledgeError(kind: DocumentKnowledgeKind, value: string) {
  if (kind === 'surgery') surgeryKnowledgeError.value = value;
  else diseaseKnowledgeError.value = value;
}
function setKnowledgeItems(kind: DocumentKnowledgeKind, value: DocumentKnowledgeItem[]) {
  if (kind === 'surgery') surgeryKnowledgeItems.value = value;
  else diseaseKnowledgeItems.value = value;
}
function nextKnowledgeRequestSequence(kind: DocumentKnowledgeKind) {
  if (kind === 'surgery') return ++surgeryKnowledgeRequestSequence;
  return ++diseaseKnowledgeRequestSequence;
}
function currentKnowledgeRequestSequence(kind: DocumentKnowledgeKind) {
  return kind === 'surgery' ? surgeryKnowledgeRequestSequence : diseaseKnowledgeRequestSequence;
}
function currentKnowledgeAbortController(kind: DocumentKnowledgeKind) {
  return kind === 'surgery' ? surgeryKnowledgeAbortController : diseaseKnowledgeAbortController;
}
function setKnowledgeAbortController(kind: DocumentKnowledgeKind, controller?: AbortController) {
  if (kind === 'surgery') surgeryKnowledgeAbortController = controller;
  else diseaseKnowledgeAbortController = controller;
}
function isRequestContextCurrent(requestContext: DocumentCenterContext) {
  return requestContext.projectId === props.projectId
    && requestContext.apiBaseUrl === props.apiBaseUrl
    && requestContext.accessToken === props.accessToken;
}
function cancelKnowledgeSearch(kind: DocumentKnowledgeKind, clear = false) {
  nextKnowledgeRequestSequence(kind);
  currentKnowledgeAbortController(kind)?.abort();
  setKnowledgeAbortController(kind);
  setKnowledgeLoading(kind, false);
  if (clear) {
    setKnowledgeItems(kind, []);
    setKnowledgeError(kind, '');
  }
}
function invalidateKnowledgeImport() {
  knowledgeSession += 1;
  cancelKnowledgeSearch('surgery', true);
  cancelKnowledgeSearch('disease', true);
  knowledgeLibrariesCache = undefined;
  knowledgeDialogVisible.value = false;
}
async function searchKnowledgeContents(payload: DocumentKnowledgeSearchPayload) {
  const query = payload.query.trim();
  const session = knowledgeSession;
  const sequence = nextKnowledgeRequestSequence(payload.kind);
  const requestContext = context.value;
  currentKnowledgeAbortController(payload.kind)?.abort();
  setKnowledgeAbortController(payload.kind);
  if (!query) {
    setKnowledgeLoading(payload.kind, false);
    setKnowledgeError(payload.kind, '');
    setKnowledgeItems(payload.kind, []);
    return;
  }
  const controller = new AbortController();
  setKnowledgeAbortController(payload.kind, controller);
  setKnowledgeLoading(payload.kind, true);
  setKnowledgeError(payload.kind, '');
  try {
    let libraries = knowledgeLibrariesCache;
    if (!libraries) {
      const rows = await listKnowledgeBaseLibraries(requestContext, {signal: controller.signal});
      if (
        controller.signal.aborted
        || session !== knowledgeSession
        || sequence !== currentKnowledgeRequestSequence(payload.kind)
        || !isRequestContextCurrent(requestContext)
        || !knowledgeDialogVisible.value
      ) return;
      libraries = rows.filter(library => activeKnowledgeStatus(library.status));
      knowledgeLibrariesCache = libraries;
    }
    const results = await Promise.allSettled(libraries.map(library => getKnowledgeBaseNodes(
      requestContext,
      library.knowledgeBaseId,
      {keyword: query, optionLimit: KNOWLEDGE_SEARCH_OPTION_LIMIT, signal: controller.signal}
    )));
    if (
      controller.signal.aborted
      || session !== knowledgeSession
      || sequence !== currentKnowledgeRequestSequence(payload.kind)
      || !isRequestContextCurrent(requestContext)
      || !knowledgeDialogVisible.value
    ) return;
    const items: DocumentKnowledgeItem[] = [];
    let failedCount = 0;
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        failedCount += 1;
        return;
      }
      const library = result.value.knowledgeBase || libraries[index];
      if (!library) return;
      const categorized = knowledgeImportItems(
        library,
        Array.isArray(result.value.nodes) ? result.value.nodes : []
      );
      items.push(...categorized[payload.kind]);
    });
    const availableItems = dedupeKnowledgeItems(items);
    setKnowledgeItems(payload.kind, availableItems);
    if (failedCount) {
      const message = availableItems.length
        ? `${failedCount} 个知识库检索失败，已显示其他可用内容。`
        : failedCount === results.length
          ? '知识库检索全部失败，请稍后重试。'
          : `${failedCount} 个知识库检索失败，其他知识库未找到匹配内容。`;
      setKnowledgeError(payload.kind, message);
    }
  } catch (error) {
    if (
      controller.signal.aborted
      || session !== knowledgeSession
      || sequence !== currentKnowledgeRequestSequence(payload.kind)
      || !isRequestContextCurrent(requestContext)
    ) return;
    setKnowledgeItems(payload.kind, []);
    setKnowledgeError(payload.kind, errorText(error, '知识库内容检索失败'));
  } finally {
    if (
      session === knowledgeSession
      && sequence === currentKnowledgeRequestSequence(payload.kind)
      && currentKnowledgeAbortController(payload.kind) === controller
    ) {
      setKnowledgeAbortController(payload.kind);
      setKnowledgeLoading(payload.kind, false);
    }
  }
}
function openKnowledgeImport(target: EditorInsertTarget = 'document') {
  closeContextMenu();
  const targetEditor = target === 'template' ? templateEditor.value : editor.value;
  if (!targetEditor) {
    ElMessage.warning('请先选择模板并打开文书编辑器。');
    return;
  }
  knowledgeInsertTarget.value = target;
  knowledgeSession += 1;
  cancelKnowledgeSearch('surgery', true);
  cancelKnowledgeSearch('disease', true);
  knowledgeLibrariesCache = undefined;
  knowledgeDialogVisible.value = true;
}
function insertHtmlFragments(contents: readonly string[], successMessage: string, kind: DocumentProtectedSourceKind, target: EditorInsertTarget) {
  const instance = target === 'template' ? templateEditor.value : editor.value;
  const fragments = contents.map(content => content.trim()).filter(Boolean);
  const html = (target === 'template'
    ? fragments
    : fragments.map((content, index) => createProtectedImportHtml(content, {
        id: `${kind}-${Date.now()}-${index + 1}`,
        kind,
        label: kind === 'knowledge' ? '知识库内容' : kind === 'score' ? '评分记录' : undefined
      }))).join('<p></p>');
  if (!instance || !html) return;
  if (!instance.chain().focus().insertContent(html).run()) {
    ElMessage.error('当前插入位置不可用，请将光标放在正文段落中。');
    return;
  }
  if (target === 'template') finishTemplateInsertion(successMessage);
  else finishEditorInsertion(`${successMessage}，导入主体只读，可在备注区补充说明`);
}
function insertKnowledgeContents(contents: string[]) {
  insertHtmlFragments(contents, `已插入 ${contents.length} 条知识库内容`, 'knowledge', knowledgeInsertTarget.value);
  function closeKnowledgeDialog() {
    knowledgeSession += 1;
    cancelKnowledgeSearch('surgery', true);
    cancelKnowledgeSearch('disease', true);
    knowledgeLibrariesCache = undefined;
  }
  function abortKnowledgeSearches() {
    surgeryKnowledgeAbortController?.abort();
    diseaseKnowledgeAbortController?.abort();
  }
  return {closeKnowledgeDialog, abortKnowledgeSearches, knowledgeDialogVisible, knowledgeInsertTarget, surgeryKnowledgeLoading, diseaseKnowledgeLoading, surgeryKnowledgeError, diseaseKnowledgeError, surgeryKnowledgeItems, diseaseKnowledgeItems, isRequestContextCurrent, cancelKnowledgeSearch, invalidateKnowledgeImport, searchKnowledgeContents, openKnowledgeImport, insertHtmlFragments, insertKnowledgeContents};
}
