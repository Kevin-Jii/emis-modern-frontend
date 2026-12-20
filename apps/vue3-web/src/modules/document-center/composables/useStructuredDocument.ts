import {computed, onBeforeUnmount, ref, watch, type ComputedRef, type Ref, type ShallowRef} from 'vue';
import type {Editor} from '@tiptap/vue-3';
import {ElMessage, ElMessageBox} from 'element-plus';
import {
  DocumentCenterApiError, getEditorBootstrap, getKnowledgeBaseNodes, isEndpointUnavailable,
  listKnowledgeBaseLibraries, reviseDocument, saveDocument, saveDocumentDraft, signDocument,
  type DocumentCenterContext, type DocumentFieldOption, type DocumentRecord, type DocumentTemplate
} from '../document-center-api';
import {
  defaultFieldValues, fieldDisplayValue, structuredFieldsOf, validateFieldValues,
  type DocumentFieldDef, type FieldValues
} from '../document-schema';
import {DOCUMENT_FIELD_NODE, FIELD_PLACEHOLDER_PATTERN} from '../document-field-node';
import {documentSelectionIsClinicalEditable} from '../document-editor-extensions';
import {errorText, type DocumentDraft} from './document-platform-shared';

type Deps = {
  context: ComputedRef<DocumentCenterContext>;
  documentDraft: DocumentDraft;
  selectedDocumentTemplate: ComputedRef<DocumentTemplate | undefined>;
  selectedDocumentId: Ref<number | undefined>;
  isDirty: Ref<boolean>;
  isSaving: Ref<boolean>;
  editor: ShallowRef<Editor | null>;
  persistCurrentDocument: () => Promise<DocumentRecord | undefined>;
  loadDocuments: () => Promise<void>;
  serviceError: Ref<string>;
  onDocumentReplaced?: () => void;
};

const AUTOSAVE_DEBOUNCE_MS = 3000;

/**
 * Structured fields + inline field-node sync + autosave + QC + sign/revise.
 * Definitions from editor/bootstrap, falling back to template protectedFields.
 * Two-way sync: fieldValues <-> inline documentField nodes; saved
 * contentHtml carries data-field-key nodes.
 */
export function useStructuredDocument(deps: Deps) {
  const {context, documentDraft, selectedDocumentTemplate, selectedDocumentId, isDirty, isSaving, editor} = deps;
  const fields = ref<DocumentFieldDef[]>([]);
  const sections = ref<Array<{key?: string; label?: string; title?: string}>>([]);
  const optionSources = ref<Record<string, DocumentFieldOption[]>>({});
  const fieldValues = ref<FieldValues>({});
  const bootstrapEditable = ref(true);
  const autosaveText = ref('');
  const signing = ref(false);
  const revising = ref(false);
  const versionDrawerVisible = ref(false);
  const activeFieldKey = ref('');
  let bootstrapSequence = 0;
  let autosaveTimer = 0;
  let autosaving = false;
  let autosavePaused = false;
  let syncingNodes = false;

  const locked = computed(() => !bootstrapEditable.value
    || documentDraft.status === 'FINAL' || documentDraft.status === 'VOID' || Boolean(documentDraft.signedAt));
  const qc = computed(() => validateFieldValues(fields.value, fieldValues.value));
  const emptyPlaceholders = computed(() => (documentDraft.contentHtml.match(/_{3,}|＿＿+/g) || []).length);
  const canSign = computed(() => Boolean(documentDraft.templateId) && !locked.value
    && qc.value.missing.length === 0 && qc.value.invalid.length === 0);
  const filledCount = computed(() => fields.value.filter(field => {
    const value = fieldValues.value[field.key];
    return value !== undefined && value !== null
      && String(Array.isArray(value) ? value.join('') : value).trim() !== '';
  }).length);

  function fieldByKey(key: string) { return fields.value.find(field => field.key === key); }
  function syncDraftFieldValues() { documentDraft.fieldValues = {...fieldValues.value}; }
  function applyLock() { editor.value?.setEditable(!locked.value); }

  /**
   * Convert leftover {{field.x}} text and refresh node label/type/display
   * from fieldValues, as a preventUpdate transaction so template protection
   * does not reject system backfill.
   */
  function syncFieldNodes() {
    const instance = editor.value;
    if (!instance || syncingNodes || !fields.value.length) return;
    syncingNodes = true;
    try {
      const {state} = instance;
      const tr = state.tr;
      let changed = false;
      const byKey = new Map(fields.value.map(field => [field.key, field]));
      const replacements: Array<{from: number; to: number; key: string}> = [];
      state.doc.descendants((node, position) => {
        if (!node.isText || !node.text?.includes('{{')) return true;
        FIELD_PLACEHOLDER_PATTERN.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = FIELD_PLACEHOLDER_PATTERN.exec(node.text))) {
          replacements.push({from: position + match.index, to: position + match.index + match[0].length, key: match[1]});
        }
        return false;
      });
      const fieldType = state.schema.nodes[DOCUMENT_FIELD_NODE];
      if (fieldType) {
        replacements.sort((a, b) => b.from - a.from).forEach(item => {
          const field = byKey.get(item.key);
          tr.replaceWith(item.from, item.to, fieldType.create({
            fieldKey: item.key,
            label: field?.label || item.key,
            fieldType: field?.type || 'text',
            display: field ? fieldDisplayValue(field, fieldValues.value[item.key]) : ''
          }));
          changed = true;
        });
      }
      const doc = changed ? tr.doc : state.doc;
      doc.descendants((node, position) => {
        if (node.type.name !== DOCUMENT_FIELD_NODE) return true;
        const field = byKey.get(String(node.attrs.fieldKey || ''));
        if (!field) return false;
        const display = fieldDisplayValue(field, fieldValues.value[field.key]);
        if (node.attrs.display !== display || node.attrs.label !== field.label
          || node.attrs.fieldType !== field.type) {
          tr.setNodeMarkup(position, undefined, {...node.attrs, label: field.label, fieldType: field.type, display});
          changed = true;
        }
        return false;
      });
      if (changed) {
        tr.setMeta('preventUpdate', true);
        instance.view.dispatch(tr);
        documentDraft.contentHtml = instance.getHTML();
      }
    } finally { syncingNodes = false; }
  }

  async function loadBootstrap() {
    const templateId = documentDraft.templateId;
    if (!templateId) { fields.value = []; fieldValues.value = {}; return; }
    const sequence = ++bootstrapSequence;
    autosavePaused = false;
    const localFields = structuredFieldsOf(selectedDocumentTemplate.value?.protectedFields);
    fields.value = localFields;
    fieldValues.value = defaultFieldValues(localFields, documentDraft.fieldValues);
    syncDraftFieldValues();
    syncFieldNodes();
    try {
      const boot = await getEditorBootstrap(context.value, {templateId, documentId: selectedDocumentId.value});
      if (sequence !== bootstrapSequence) return;
      if (boot.fields.length) fields.value = boot.fields;
      sections.value = boot.sections;
      optionSources.value = boot.optionSources;
      bootstrapEditable.value = boot.editable;
      const serverValues = boot.document?.fieldValues;
      fieldValues.value = defaultFieldValues(fields.value, {...(serverValues || {}), ...fieldValues.value});
      syncDraftFieldValues();
      applyLock();
      syncFieldNodes();
    } catch {
      bootstrapEditable.value = true;
    }
  }

  watch(() => [documentDraft.templateId, selectedDocumentId.value], () => { void loadBootstrap(); }, {immediate: true});
  watch(locked, applyLock);
  watch(editor, () => { applyLock(); syncFieldNodes(); });
  watch(fieldValues, () => syncFieldNodes(), {deep: true});

  function setFieldValue(key: string, value: unknown) {
    fieldValues.value = {...fieldValues.value, [key]: value};
    syncDraftFieldValues();
    if (!locked.value) isDirty.value = true;
  }
  function onFieldValuesChange(value: FieldValues) {
    fieldValues.value = value;
    syncDraftFieldValues();
    if (!locked.value) isDirty.value = true;
  }

  function focusField(key: string) {
    activeFieldKey.value = key;
    const instance = editor.value;
    if (instance) {
      let target = -1;
      instance.state.doc.descendants((node, position) => {
        if (target >= 0) return false;
        if (node.type.name === DOCUMENT_FIELD_NODE && node.attrs.fieldKey === key) { target = position; return false; }
        return true;
      });
      if (target >= 0) {
        instance.chain().focus().setNodeSelection(target).scrollIntoView().run();
        return;
      }
    }
    document.querySelector<HTMLElement>(`[data-field-key="${CSS.escape(key)}"] input, [data-field-key="${CSS.escape(key)}"] textarea`)?.focus();
  }

  function insertField(field: DocumentFieldDef): boolean {
    const instance = editor.value;
    if (!instance || locked.value) {
      if (locked.value) ElMessage.warning('文书已锁定，不能插入数据元。');
      return false;
    }
    const attributes = {
      fieldKey: field.key, label: field.label, fieldType: field.type,
      display: fieldDisplayValue(field, fieldValues.value[field.key])
    };
    const {from, to} = instance.state.selection;
    if (documentSelectionIsClinicalEditable(instance.state.doc, from, to)) {
      return instance.chain().focus().insertDocumentField(attributes).run();
    }
    let insertAt = -1;
    instance.state.doc.descendants((node, position) => {
      if (String(node.attrs.documentEditable || '') === 'true'
        || String(node.attrs.documentContentSlot || '') === 'true') {
        // End of the last text block inside the editable region.
        let end = position + 1;
        node.descendants((child, childPosition) => {
          if (child.isTextblock) end = position + 1 + childPosition + 1 + child.content.size;
          return true;
        });
        insertAt = end;
      }
      return true;
    });
    if (insertAt < 0) insertAt = instance.state.doc.content.size;
    const ok = instance.chain().focus()
      .insertContentAt(insertAt, {type: DOCUMENT_FIELD_NODE, attrs: attributes}).run();
    if (ok) ElMessage.success(`已将「${field.label}」插入正文可编辑区`);
    return ok;
  }

  function insertPhrase(text: string) {
    if (locked.value) return;
    editor.value?.chain().focus().insertContent(text).run();
  }

  function localOptions(field: DocumentFieldDef): DocumentFieldOption[] {
    if (field.options?.length) return field.options;
    return optionSources.value[field.key]
      || (field.dictionaryType ? optionSources.value[field.dictionaryType] : undefined)
      || (field.knowledge?.nodeCode ? optionSources.value[field.knowledge.nodeCode] : undefined)
      || [];
  }

  async function searchFieldOptions(field: DocumentFieldDef, keyword = ''): Promise<DocumentFieldOption[]> {
    const term = keyword.trim().toLowerCase();
    const local = localOptions(field)
      .filter(option => !term || option.label.toLowerCase().includes(term) || option.value.toLowerCase().includes(term));
    if (!field.knowledge?.libraryCode) return local;
    try {
      const libraries = await listKnowledgeBaseLibraries(context.value);
      const library = libraries.find(item => item.code === field.knowledge?.libraryCode);
      if (!library) return local;
      const {nodes} = await getKnowledgeBaseNodes(context.value, library.knowledgeBaseId, {
        keyword: keyword.trim() || undefined, optionLimit: 80
      });
      const remote: DocumentFieldOption[] = [];
      nodes.filter(node => !field.knowledge?.nodeCode || node.code === field.knowledge.nodeCode)
        .forEach(node => (node.options || []).forEach(option => {
          remote.push({label: option.text, value: option.value || option.text});
        }));
      const seen = new Set(local.map(option => option.value));
      return [...local, ...remote.filter(option => !seen.has(option.value))];
    } catch { return local; }
  }

  function exportFieldValuesJson() { return JSON.stringify(fieldValues.value, null, 2); }
  function importFieldValuesJson(text: string): {applied: number; unknownKeys: string[]} {
    let parsed: unknown;
    try { parsed = JSON.parse(text); } catch { throw new Error('JSON 格式不正确，请检查后重试。'); }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('数据须为 JSON 对象（字段 key -> 值）。');
    }
    const source = parsed as Record<string, unknown>;
    const known = new Set(fields.value.map(field => field.key));
    const unknownKeys = Object.keys(source).filter(key => known.size && !known.has(key));
    const next = {...fieldValues.value};
    let applied = 0;
    Object.entries(source).forEach(([key, value]) => {
      if (known.size && !known.has(key)) return;
      next[key] = value;
      applied += 1;
    });
    fieldValues.value = next;
    syncDraftFieldValues();
    if (!locked.value && applied) isDirty.value = true;
    syncFieldNodes();
    return {applied, unknownKeys};
  }

  // Autosave: true debounce (every change re-arms) + dirty protection.
  function scheduleAutosave() {
    window.clearTimeout(autosaveTimer);
    if (!isDirty.value || locked.value || autosavePaused || !documentDraft.templateId) return;
    autosaveTimer = window.setTimeout(() => void autosave(), AUTOSAVE_DEBOUNCE_MS);
  }
  watch(() => documentDraft.contentHtml, scheduleAutosave);
  watch(fieldValues, scheduleAutosave, {deep: true});
  watch(isDirty, scheduleAutosave);
  onBeforeUnmount(() => window.clearTimeout(autosaveTimer));

  async function autosave() {
    if (autosaving || isSaving.value || locked.value || autosavePaused
      || !isDirty.value || !documentDraft.templateId) return;
    autosaving = true;
    autosaveText.value = '正在自动保存...';
    const snapshotHtml = documentDraft.contentHtml;
    const snapshotValues = JSON.stringify(fieldValues.value);
    try {
      syncDraftFieldValues();
      if (documentDraft.id && documentDraft.version) {
        const result = await saveDocumentDraft(context.value, documentDraft.id, {
          version: documentDraft.version, title: documentDraft.title,
          contentHtml: snapshotHtml, fieldValues: {...fieldValues.value}
        });
        const editedDuringSave = documentDraft.contentHtml !== snapshotHtml
          || JSON.stringify(fieldValues.value) !== snapshotValues;
        const currentHtml = documentDraft.contentHtml;
        Object.assign(documentDraft, result);
        if (editedDuringSave) {
          documentDraft.contentHtml = currentHtml;
          documentDraft.fieldValues = {...fieldValues.value};
          isDirty.value = true;
          scheduleAutosave();
        } else isDirty.value = false;
      } else {
        const saved = await deps.persistCurrentDocument();
        if (!saved) { autosaveText.value = '自动保存失败，请手动保存'; return; }
        if (documentDraft.contentHtml !== snapshotHtml) { isDirty.value = true; scheduleAutosave(); }
      }
      autosaveText.value = `已自动保存 ${new Date().toLocaleTimeString('zh-CN', {hour12: false})}`;
    } catch (error) {
      if (error instanceof DocumentCenterApiError && error.status === 409) {
        autosavePaused = true;
        autosaveText.value = '文书已被他人修改，自动保存已暂停，请刷新后核对';
      } else autosaveText.value = '自动保存失败，请手动保存';
    } finally { autosaving = false; }
  }

  function showFieldIncomplete(error: unknown): boolean {
    if (!(error instanceof DocumentCenterApiError) || error.status !== 422) return false;
    const lines: string[] = [];
    const collect = (value: unknown, prefix: string) => {
      if (!Array.isArray(value)) return;
      value.forEach(item => {
        if (item && typeof item === 'object') {
          const row = item as Record<string, unknown>;
          lines.push(`${prefix}${String(row.label || row.key || '')}${row.reason ? `（${String(row.reason)}）` : ''}`);
        } else lines.push(`${prefix}${String(item)}`);
      });
    };
    collect(error.data.missing, '缺失：');
    collect(error.data.invalid, '无效：');
    void ElMessageBox.alert(lines.length ? `${error.message}\n\n${lines.join('\n')}` : error.message,
      '文书字段不完整', {type: 'warning', confirmButtonText: '知道了'}).catch(() => undefined);
    return true;
  }

  async function signCurrentDocument() {
    if (!canSign.value || signing.value) {
      if (qc.value.missing.length || qc.value.invalid.length) ElMessage.warning('质控未通过：请先补齐必填字段再定稿。');
      return;
    }
    try {
      await ElMessageBox.confirm('定稿签名后文书将锁定只读，不能再修改。确定定稿吗？', '定稿签名',
        {type: 'warning', confirmButtonText: '定稿签名', cancelButtonText: '取消'});
    } catch { return; }
    signing.value = true;
    try {
      syncDraftFieldValues();
      syncFieldNodes();
      if (isDirty.value || !documentDraft.id) {
        const saved = await deps.persistCurrentDocument();
        if (!saved) return;
      }
      const result = await signDocument(context.value, Number(documentDraft.id), {version: Number(documentDraft.version)});
      Object.assign(documentDraft, result);
      if (!documentDraft.status || documentDraft.status === 'DRAFT') documentDraft.status = 'FINAL';
      isDirty.value = false;
      applyLock();
      await deps.loadDocuments();
      ElMessage.success('文书已定稿签名并锁定');
    } catch (error) {
      if (!showFieldIncomplete(error)) {
        deps.serviceError.value = isEndpointUnavailable(error)
          ? '后端签名接口尚未就绪（sign），文书已保存为草稿，未定稿。'
          : error instanceof DocumentCenterApiError && error.code === 'DOCUMENT_SIGNED'
            ? '文书已签名定稿，不能重复签名。'
            : errorText(error, '定稿签名失败');
      }
    } finally { signing.value = false; }
  }

  async function reviseCurrentDocument() {
    if (!documentDraft.id || revising.value) { ElMessage.warning('文书保存后才能修订。'); return; }
    let reason = '';
    try {
      const input = await ElMessageBox.prompt('请输入修订原因（将记入修订痕迹）', '修订文书', {
        confirmButtonText: '创建修订稿', cancelButtonText: '取消', inputPlaceholder: '例如：补充查体结果'
      });
      reason = input.value?.trim() || '';
    } catch { return; }
    revising.value = true;
    try {
      const result = await reviseDocument(context.value, Number(documentDraft.id), {
        version: documentDraft.version, reason
      });
      Object.assign(documentDraft, result);
      selectedDocumentId.value = result.id;
      bootstrapEditable.value = true;
      fieldValues.value = defaultFieldValues(fields.value, result.fieldValues || fieldValues.value);
      syncDraftFieldValues();
      isDirty.value = false;
      deps.onDocumentReplaced?.();
      applyLock();
      syncFieldNodes();
      await deps.loadDocuments();
      ElMessage.success('已创建修订稿，原定稿文书保持锁定');
    } catch (error) {
      deps.serviceError.value = isEndpointUnavailable(error)
        ? '后端修订接口尚未就绪（revise），暂不能修订定稿文书；可先复制为新文书修改。'
        : errorText(error, '修订失败');
    } finally { revising.value = false; }
  }

  async function voidCurrentDocument() {
    if (locked.value || !documentDraft.id) { ElMessage.warning('请先保存文书再作废。'); return; }
    try {
      await ElMessageBox.confirm('作废后文书锁定只读。确定作废吗？', '作废文书',
        {type: 'warning', confirmButtonText: '作废', cancelButtonText: '取消'});
    } catch { return; }
    try {
      syncDraftFieldValues();
      const result = await saveDocument(context.value, {...documentDraft, status: 'VOID'});
      Object.assign(documentDraft, result);
      isDirty.value = false;
      applyLock();
      await deps.loadDocuments();
      ElMessage.success('文书已作废');
    } catch (error) { deps.serviceError.value = errorText(error, '作废失败'); }
  }

  async function copyAsNewDocument() {
    if (!documentDraft.templateId) return;
    try {
      syncDraftFieldValues();
      syncFieldNodes();
      const result = await saveDocument(context.value, {
        templateId: documentDraft.templateId,
        templateVersion: documentDraft.templateVersion,
        title: `${documentDraft.title || '文书'}（复制）`,
        patientId: documentDraft.patientId,
        patientName: documentDraft.patientName,
        visitNo: documentDraft.visitNo,
        contentHtml: documentDraft.contentHtml,
        fieldValues: {...fieldValues.value},
        status: 'DRAFT'
      });
      Object.assign(documentDraft, result);
      selectedDocumentId.value = result.id;
      bootstrapEditable.value = true;
      isDirty.value = false;
      deps.onDocumentReplaced?.();
      applyLock();
      await deps.loadDocuments();
      ElMessage.success('已复制为新文书，可继续编辑');
    } catch (error) {
      if (!showFieldIncomplete(error)) deps.serviceError.value = errorText(error, '复制文书失败');
    }
  }

  return {
    fields, sections, optionSources, fieldValues, locked, qc, emptyPlaceholders, canSign,
    filledCount, activeFieldKey, autosaveText, signing, revising, versionDrawerVisible,
    fieldByKey, localOptions, searchFieldOptions,
    onFieldValuesChange, setFieldValue, focusField, insertField, insertPhrase, syncFieldNodes,
    exportFieldValuesJson, importFieldValuesJson,
    signCurrentDocument, reviseCurrentDocument, voidCurrentDocument, copyAsNewDocument, loadBootstrap
  };
}
