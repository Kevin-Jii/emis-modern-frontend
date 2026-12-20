import {computed, onBeforeUnmount, ref, watch, type ComputedRef, type Ref, type ShallowRef} from 'vue';
import type {Editor} from '@tiptap/vue-3';
import {ElMessage, ElMessageBox} from 'element-plus';
import {
  DocumentCenterApiError, getEditorBootstrap, saveDocument, saveDocumentDraft, signDocument,
  type DocumentCenterContext, type DocumentFieldOption, type DocumentRecord, type DocumentTemplate
} from '../document-center-api';
import {
  defaultFieldValues, structuredFieldsOf, validateFieldValues,
  type DocumentFieldDef, type FieldValues
} from '../document-schema';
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
};

/**
 * Structured fields + autosave + QC + sign/void/copy for the document editor.
 * Field definitions come from editor/bootstrap, falling back to the template's
 * protectedFields when the bootstrap endpoint is unavailable.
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
  const versionDrawerVisible = ref(false);
  let bootstrapSequence = 0;
  let autosaveTimer = 0;
  let autosaving = false;

  const locked = computed(() => !bootstrapEditable.value
    || documentDraft.status === 'FINAL' || documentDraft.status === 'VOID' || Boolean(documentDraft.signedAt));
  const qc = computed(() => validateFieldValues(fields.value, fieldValues.value));
  const emptyPlaceholders = computed(() => (documentDraft.contentHtml.match(/_{3,}|＿＿+/g) || []).length);
  const canSign = computed(() => Boolean(documentDraft.templateId) && !locked.value
    && qc.value.missing.length === 0 && qc.value.invalid.length === 0);

  function syncDraftFieldValues() {
    documentDraft.fieldValues = {...fieldValues.value};
  }
  function applyLock() {
    editor.value?.setEditable(!locked.value);
  }

  async function loadBootstrap() {
    const templateId = documentDraft.templateId;
    if (!templateId) { fields.value = []; fieldValues.value = {}; return; }
    const sequence = ++bootstrapSequence;
    // Local fallback first so the panel renders even if bootstrap is slow/down.
    const localFields = structuredFieldsOf(selectedDocumentTemplate.value?.protectedFields);
    fields.value = localFields;
    fieldValues.value = defaultFieldValues(localFields, documentDraft.fieldValues);
    syncDraftFieldValues();
    try {
      const boot = await getEditorBootstrap(context.value, {
        templateId,
        documentId: selectedDocumentId.value
      });
      if (sequence !== bootstrapSequence) return;
      if (boot.fields.length) fields.value = boot.fields;
      sections.value = boot.sections;
      optionSources.value = boot.optionSources;
      bootstrapEditable.value = boot.editable;
      const serverValues = boot.document?.fieldValues;
      fieldValues.value = defaultFieldValues(fields.value, {...(serverValues || {}), ...fieldValues.value});
      syncDraftFieldValues();
      applyLock();
    } catch {
      // Bootstrap unavailable (older backend): keep template-local fields.
      bootstrapEditable.value = true;
    }
  }

  watch(() => [documentDraft.templateId, selectedDocumentId.value], () => { void loadBootstrap(); }, {immediate: true});
  watch(locked, applyLock);
  watch(editor, applyLock);

  function onFieldValuesChange(value: FieldValues) {
    fieldValues.value = value;
    syncDraftFieldValues();
    if (!locked.value) isDirty.value = true;
  }
  function focusField(key: string) {
    document.querySelector<HTMLElement>(`[data-field-key="${CSS.escape(key)}"] input, [data-field-key="${CSS.escape(key)}"] textarea`)
      ?.focus();
  }
  function insertPhrase(text: string) {
    if (locked.value) return;
    editor.value?.chain().focus().insertContent(text).run();
  }

  async function autosave() {
    if (autosaving || isSaving.value || locked.value || !isDirty.value || !documentDraft.templateId) return;
    autosaving = true;
    autosaveText.value = '正在自动保存...';
    try {
      syncDraftFieldValues();
      if (documentDraft.id && documentDraft.version) {
        const result = await saveDocumentDraft(context.value, documentDraft.id, {
          version: documentDraft.version,
          title: documentDraft.title,
          contentHtml: documentDraft.contentHtml,
          fieldValues: fieldValues.value
        });
        Object.assign(documentDraft, result);
        isDirty.value = false;
      } else {
        const saved = await deps.persistCurrentDocument();
        if (!saved) { autosaveText.value = '自动保存失败，请手动保存'; return; }
      }
      autosaveText.value = `已自动保存 ${new Date().toLocaleTimeString('zh-CN', {hour12: false})}`;
    } catch (error) {
      autosaveText.value = error instanceof DocumentCenterApiError && error.status === 409
        ? '文书已被他人修改，自动保存已暂停，请刷新后核对'
        : '自动保存失败，请手动保存';
    } finally { autosaving = false; }
  }
  watch(isDirty, dirty => {
    window.clearTimeout(autosaveTimer);
    if (!dirty || locked.value) return;
    autosaveTimer = window.setTimeout(() => void autosave(), 3000);
  });
  onBeforeUnmount(() => window.clearTimeout(autosaveTimer));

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
        deps.serviceError.value = error instanceof DocumentCenterApiError && error.code === 'DOCUMENT_SIGNED'
          ? '文书已签名定稿，不能重复签名。'
          : errorText(error, '定稿签名失败');
      }
    } finally { signing.value = false; }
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
      applyLock();
      await deps.loadDocuments();
      ElMessage.success('已复制为新文书，可继续编辑');
    } catch (error) {
      if (!showFieldIncomplete(error)) deps.serviceError.value = errorText(error, '复制文书失败');
    }
  }

  return {
    fields, sections, optionSources, fieldValues, locked, qc, emptyPlaceholders, canSign,
    autosaveText, signing, versionDrawerVisible,
    onFieldValuesChange, focusField, insertPhrase,
    signCurrentDocument, voidCurrentDocument, copyAsNewDocument, loadBootstrap
  };
}
