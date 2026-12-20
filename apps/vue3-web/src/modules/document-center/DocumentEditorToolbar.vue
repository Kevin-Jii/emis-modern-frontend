<script setup lang="ts">
import {computed, ref} from 'vue';
import type {Editor} from '@tiptap/core';
import {ElButton, ElCheckbox, ElInputNumber, ElOption, ElPopover, ElSelect} from 'element-plus';
import {
  Back, Calendar, Check, CircleCheck, DataAnalysis, Delete, EditPen, Files, FullScreen, Grid, Plus,
  RefreshLeft, RefreshRight, Search, Tickets
} from '@element-plus/icons-vue';
import DocumentBarcodeDialog, {type DocumentBarcodeInsertPayload} from './DocumentBarcodeDialog.vue';
import DocumentDateInsertControl from './DocumentDateInsertControl.vue';
import DocumentQrCodeDialog, {type DocumentQrCodeInsertPayload} from './DocumentQrCodeDialog.vue';
import DocumentSignatureDialog, {type DocumentSignatureInsertPayload} from './DocumentSignatureDialog.vue';
import {documentFontSizes, documentLineHeights} from './document-editor-extensions';

const props = defineProps<{
  editor: Editor | null;
  revision: number;
  isDirty: boolean;
  isSaving: boolean;
  isRendering: boolean;
  canSave: boolean;
  canRender: boolean;
  canMutate?: boolean;
  saveLabel?: string;
  renderLabel?: string;
  showActions?: boolean;
}>();

const emit = defineEmits<{
  save: [];
  render: [];
  'insert-table': [options: {rows: number; cols: number; withHeaderRow: boolean}];
  'insert-periodontal': [];
  'insert-permanent-dentition': [];
  'open-menstrual-history': [];
  'insert-date': [text: string];
  'insert-qrcode': [payload: DocumentQrCodeInsertPayload];
  'insert-barcode': [payload: DocumentBarcodeInsertPayload];
  'insert-signature': [payload: DocumentSignatureInsertPayload];
  'insert-textbox': [];
  'insert-checkbox': [];
  'insert-radio': [];
  'open-knowledge': [];
  'open-score': [];
}>();

const insertMenuVisible = ref(false);
const insertPanel = ref<'menu' | 'table'>('menu');
const tableRows = ref(3);
const tableColumns = ref(3);
const tableWithHeaderRow = ref(true);
const dateDialogVisible = ref(false);
const qrCodeDialogVisible = ref(false);
const barcodeDialogVisible = ref(false);
const signatureDialogVisible = ref(false);

const headingValue = computed(() => {
  void props.revision;
  const instance = props.editor;
  if (!instance) return 'paragraph';
  for (const level of [1, 2, 3, 4] as const) {
    if (instance.isActive('heading', {level})) return `h${level}`;
  }
  return 'paragraph';
});

const fontSizeValue = computed(() => {
  void props.revision;
  return String(props.editor?.getAttributes('textStyle').fontSize || '');
});

const lineHeightValue = computed(() => {
  void props.revision;
  return String(props.editor?.getAttributes('textStyle').lineHeight || '');
});

const textColor = computed(() => {
  void props.revision;
  return String(props.editor?.getAttributes('textStyle').color || '#1f2933');
});

const highlightColor = computed(() => {
  void props.revision;
  return String(props.editor?.getAttributes('highlight').color || '#fff59d');
});

const canUndo = computed(() => {
  void props.revision;
  return Boolean(props.editor?.can().chain().undo().run());
});

const canRedo = computed(() => {
  void props.revision;
  return Boolean(props.editor?.can().chain().redo().run());
});
const mutationsDisabled = computed(() => !props.editor || props.canMutate === false);

function isActive(name: string, attributes?: Record<string, unknown>) {
  void props.revision;
  return Boolean(props.editor?.isActive(name, attributes));
}

function isAligned(alignment: 'left' | 'center' | 'right') {
  void props.revision;
  return Boolean(props.editor?.isActive({textAlign: alignment}));
}

function applyHeading(value: string) {
  const instance = props.editor;
  if (!instance) return;
  if (value === 'paragraph') {
    instance.chain().focus().setParagraph().run();
    return;
  }
  const level = Number(value.slice(1)) as 1 | 2 | 3 | 4;
  instance.chain().focus().setHeading({level}).run();
}

function applyFontSize(value: string) {
  const chain = props.editor?.chain().focus();
  if (!chain) return;
  if (value) chain.setFontSize(value).run();
  else chain.unsetFontSize().removeEmptyTextStyle().run();
}

function applyLineHeight(value: string) {
  const chain = props.editor?.chain().focus();
  if (!chain) return;
  if (value) chain.setLineHeight(value).run();
  else chain.unsetLineHeight().run();
}

function colorFromEvent(event: Event) {
  return event.target instanceof HTMLInputElement ? event.target.value : '';
}

function setTextColor(event: Event) {
  const value = colorFromEvent(event);
  if (value) props.editor?.chain().focus().setColor(value).run();
}

function setHighlightColor(event: Event) {
  const value = colorFromEvent(event);
  if (value) props.editor?.chain().focus().setHighlight({color: value}).run();
}

function applyHighlight() {
  props.editor?.chain().focus().setHighlight({color: highlightColor.value}).run();
}

function insertFillableUnderline() {
  const instance = props.editor;
  if (!instance) return;
  const from = instance.state.selection.from;
  const placeholder = '填写内容';
  const inserted = instance.chain().focus().insertContent({
    type: 'text',
    text: placeholder,
    marks: [{type: 'fillableUnderline'}]
  }).run();
  if (inserted) instance.commands.setTextSelection({from, to: from + placeholder.length});
}

function insertTable() {
  emit('insert-table', {
    rows: Math.min(12, Math.max(1, Number(tableRows.value) || 3)),
    cols: Math.min(12, Math.max(1, Number(tableColumns.value) || 3)),
    withHeaderRow: tableWithHeaderRow.value
  });
  closeInsertMenu();
}

function closeInsertMenu() {
  insertMenuVisible.value = false;
  insertPanel.value = 'menu';
}

function emitInsert(command: 'insert-periodontal' | 'insert-permanent-dentition' | 'open-menstrual-history' | 'insert-textbox' | 'insert-checkbox' | 'insert-radio' | 'open-knowledge' | 'open-score') {
  closeInsertMenu();
  if (command === 'insert-periodontal') emit('insert-periodontal');
  else if (command === 'insert-permanent-dentition') emit('insert-permanent-dentition');
  else if (command === 'open-menstrual-history') emit('open-menstrual-history');
  else if (command === 'insert-textbox') emit('insert-textbox');
  else if (command === 'insert-checkbox') emit('insert-checkbox');
  else if (command === 'insert-radio') emit('insert-radio');
  else if (command === 'open-knowledge') emit('open-knowledge');
  else emit('open-score');
}

function openImageDialog(kind: 'qrcode' | 'barcode' | 'signature') {
  closeInsertMenu();
  if (kind === 'qrcode') qrCodeDialogVisible.value = true;
  else if (kind === 'barcode') barcodeDialogVisible.value = true;
  else signatureDialogVisible.value = true;
}

function openDateDialog() {
  closeInsertMenu();
  dateDialogVisible.value = true;
}
</script>

<template>
  <div class="document-editor-toolbar">
    <div class="document-format-groups">
      <fieldset class="document-mutation-tools" :disabled="mutationsDisabled" :inert="mutationsDisabled" :aria-disabled="mutationsDisabled">
      <div class="document-format-group document-format-selects">
        <ElSelect :model-value="headingValue" size="small" aria-label="段落样式" @change="applyHeading">
          <ElOption label="正文" value="paragraph" />
          <ElOption label="标题 1" value="h1" />
          <ElOption label="标题 2" value="h2" />
          <ElOption label="标题 3" value="h3" />
          <ElOption label="标题 4" value="h4" />
        </ElSelect>
        <ElSelect :model-value="fontSizeValue" size="small" clearable placeholder="字号" aria-label="字号" popper-class="document-font-size-popper" @change="applyFontSize">
          <ElOption v-for="option in documentFontSizes" :key="option.value" :label="`${option.label} ${option.value}`" :value="option.value" />
        </ElSelect>
        <ElSelect :model-value="lineHeightValue" size="small" clearable placeholder="行距" aria-label="行间距" @change="applyLineHeight">
          <ElOption v-for="option in documentLineHeights" :key="option.value" :label="option.label" :value="option.value" />
        </ElSelect>
      </div>

      <div class="document-format-group" aria-label="文字格式">
        <ElButton text class="format-icon-button" :class="{pressed: isActive('bold')}" title="粗体" aria-label="粗体" @click="editor?.chain().focus().toggleBold().run()"><b>B</b></ElButton>
        <ElButton text class="format-icon-button" :class="{pressed: isActive('italic')}" title="斜体" aria-label="斜体" @click="editor?.chain().focus().toggleItalic().run()"><i>I</i></ElButton>
        <ElButton text class="format-icon-button" :class="{pressed: isActive('underline')}" title="下划线" aria-label="下划线" @click="editor?.chain().focus().toggleUnderline().run()"><u>U</u></ElButton>
        <ElButton text class="format-icon-button" :class="{pressed: isActive('strike')}" title="删除线" aria-label="删除线" @click="editor?.chain().focus().toggleStrike().run()"><s>S</s></ElButton>
        <ElButton text class="fillable-underline-button" title="插入可填写下划线" @click="insertFillableUnderline">填空线</ElButton>
      </div>

      <div class="document-format-group document-color-tools" aria-label="颜色">
        <label class="document-color-control" title="文字颜色">
          <span>A</span>
          <input type="color" :value="textColor" aria-label="文字颜色" @input="setTextColor">
        </label>
        <ElButton text class="format-reset-button" title="清除文字颜色" aria-label="清除文字颜色" @click="editor?.chain().focus().unsetColor().removeEmptyTextStyle().run()">×</ElButton>
        <ElButton text class="format-icon-button" :class="{pressed: isActive('highlight')}" title="高亮选中文字" aria-label="高亮选中文字" @click="applyHighlight"><b>H</b></ElButton>
        <label class="document-color-swatch" title="选择高亮颜色">
          <input type="color" :value="highlightColor" aria-label="选区高亮颜色" @input="setHighlightColor">
        </label>
        <ElButton text class="format-reset-button" title="清除选区高亮" aria-label="清除选区高亮" @click="editor?.chain().focus().unsetHighlight().run()">×</ElButton>
      </div>

      <div class="document-format-group" aria-label="文字对齐">
        <ElButton text class="format-text-button" :class="{pressed: isAligned('left')}" title="靠左" @click="editor?.chain().focus().setTextAlign('left').run()">左</ElButton>
        <ElButton text class="format-text-button" :class="{pressed: isAligned('center')}" title="居中" @click="editor?.chain().focus().setTextAlign('center').run()">中</ElButton>
        <ElButton text class="format-text-button" :class="{pressed: isAligned('right')}" title="靠右" @click="editor?.chain().focus().setTextAlign('right').run()">右</ElButton>
        <ElButton text class="format-text-button" :class="{pressed: isActive('bulletList')}" title="无序列表" @click="editor?.chain().focus().toggleBulletList().run()">列表</ElButton>
        <ElButton text class="format-text-button" :class="{pressed: isActive('orderedList')}" title="编号列表" @click="editor?.chain().focus().toggleOrderedList().run()">编号</ElButton>
      </div>

      <div class="document-format-group" aria-label="插入内容">
        <ElPopover v-model:visible="insertMenuVisible" placement="bottom-start" :width="230" trigger="click" @hide="insertPanel = 'menu'">
          <template #reference>
            <ElButton text class="document-command-button" :icon="Plus" :disabled="!editor" title="插入文书内容">插入</ElButton>
          </template>
          <div v-if="insertPanel === 'menu'" class="document-insert-menu" role="menu" aria-label="插入功能列表">
            <ElButton text class="document-insert-menu-item" :icon="Grid" role="menuitem" @click="insertPanel = 'table'">表格</ElButton>
            <ElButton text class="document-insert-menu-item" :icon="EditPen" role="menuitem" @click="emitInsert('insert-textbox')">文本框</ElButton>
            <ElButton text class="document-insert-menu-item" :icon="Calendar" role="menuitem" @click="openDateDialog">日期 / 时间</ElButton>
            <ElButton text class="document-insert-menu-item" :icon="Check" role="menuitem" @click="emitInsert('insert-checkbox')">复选框</ElButton>
            <ElButton text class="document-insert-menu-item" :icon="CircleCheck" role="menuitem" @click="emitInsert('insert-radio')">单选框</ElButton>
            <span class="document-insert-menu-divider" aria-hidden="true"></span>
            <ElButton text class="document-insert-menu-item" :icon="FullScreen" role="menuitem" @click="openImageDialog('qrcode')">二维码</ElButton>
            <ElButton text class="document-insert-menu-item" :icon="Tickets" role="menuitem" @click="openImageDialog('barcode')">条形码</ElButton>
            <ElButton text class="document-insert-menu-item" :icon="EditPen" role="menuitem" @click="openImageDialog('signature')">手写签名</ElButton>
            <ElButton text class="document-insert-menu-item" :icon="Files" role="menuitem" @click="emitInsert('insert-periodontal')">牙周图</ElButton>
            <ElButton text class="document-insert-menu-item" :icon="Files" role="menuitem" @click="emitInsert('insert-permanent-dentition')">恒牙牙位图</ElButton>
            <ElButton text class="document-insert-menu-item" :icon="Calendar" role="menuitem" @click="emitInsert('open-menstrual-history')">月经史</ElButton>
            <span class="document-insert-menu-divider" aria-hidden="true"></span>
            <ElButton text class="document-insert-menu-item" :icon="Search" role="menuitem" @click="emitInsert('open-knowledge')">手术 / 疾病字典</ElButton>
            <ElButton text class="document-insert-menu-item" :icon="DataAnalysis" role="menuitem" @click="emitInsert('open-score')">评分 / 脸谱</ElButton>
          </div>
          <div v-else class="table-insert-panel" aria-label="插入表格设置">
            <div class="table-insert-heading"><ElButton text :icon="Back" title="返回插入列表" aria-label="返回插入列表" @click="insertPanel = 'menu'" /><strong>插入表格</strong></div>
            <label><span>行数</span><ElInputNumber v-model="tableRows" :min="1" :max="12" controls-position="right" size="small" aria-label="表格行数" /></label>
            <label><span>列数</span><ElInputNumber v-model="tableColumns" :min="1" :max="12" controls-position="right" size="small" aria-label="表格列数" /></label>
            <ElCheckbox v-model="tableWithHeaderRow">首行作为表头</ElCheckbox>
            <div class="table-insert-actions"><ElButton size="small" @click="closeInsertMenu">取消</ElButton><ElButton type="primary" size="small" @click="insertTable">插入</ElButton></div>
          </div>
        </ElPopover>
        <ElButton v-if="isActive('table')" text class="document-command-button danger-command" :icon="Delete" title="删除当前表格" @click="editor?.chain().focus().deleteTable().run()">删除表格</ElButton>
      </div>
      </fieldset>

      <div class="document-format-group" aria-label="撤销与重做">
        <ElButton text class="format-icon-button" :icon="RefreshLeft" :disabled="!canUndo" title="撤销上一步" aria-label="撤销上一步" @click="editor?.chain().focus().undo().run()" />
        <ElButton text class="format-icon-button" :icon="RefreshRight" :disabled="!canRedo" title="重做下一步" aria-label="重做下一步" @click="editor?.chain().focus().redo().run()" />
      </div>
    </div>

    <div v-if="showActions !== false" class="document-save-actions">
      <span v-if="isDirty" class="dirty-indicator">未保存</span>
      <ElButton type="primary" :loading="isSaving" :disabled="!canSave || isRendering" @click="emit('save')">{{ saveLabel || '保存草稿' }}</ElButton>
      <ElButton :loading="isRendering" :disabled="!canRender || isSaving" @click="emit('render')">{{ renderLabel || '生成 PDF' }}</ElButton>
    </div>

    <DocumentDateInsertControl v-model="dateDialogVisible" @insert="emit('insert-date', $event)" />
    <DocumentQrCodeDialog v-model="qrCodeDialogVisible" @insert="emit('insert-qrcode', $event)" />
    <DocumentBarcodeDialog v-model="barcodeDialogVisible" @insert="emit('insert-barcode', $event)" />
    <DocumentSignatureDialog v-model="signatureDialogVisible" @insert="emit('insert-signature', $event)" />
  </div>
</template>

<style scoped>
.document-editor-toolbar { display: flex; min-height: 42px; align-items: center; justify-content: space-between; gap: 10px; padding: 4px 10px; border-bottom: 1px solid var(--emr-border, #dfe5ea); background: var(--emr-surface, #fff); overflow-x: auto; scrollbar-width: thin; }
.document-format-groups, .document-format-group, .document-save-actions { display: flex; align-items: center; }
.document-format-groups { min-width: 0; flex: 1; flex-wrap: nowrap; gap: 5px; }
.document-mutation-tools { display: contents; margin: 0; padding: 0; border: 0; }
.document-mutation-tools:disabled > .document-format-group { opacity: .55; }
.document-format-group { gap: 2px; padding-right: 5px; border-right: 1px solid var(--emr-border, #e1e7ea); flex: 0 0 auto; }
.document-format-group:last-child { border-right: 0; }
.document-format-selects :deep(.el-select:nth-child(1)) { width: 92px; }
.document-format-selects :deep(.el-select:nth-child(2)) { width: 116px; }
.document-format-selects :deep(.el-select:nth-child(3)) { width: 92px; }
.format-icon-button, .format-reset-button { width: 30px; min-width: 30px; height: 30px; padding: 0; }
.format-text-button { min-width: 30px; height: 30px; padding: 0 7px; }
.document-command-button { height: 30px; padding: 0 7px; }
.document-insert-menu { display: grid; gap: 2px; }
.document-insert-menu :deep(.document-insert-menu-item) { width: 100%; height: 34px; justify-content: flex-start; margin: 0; padding: 0 10px; color: #354955; }
.document-insert-menu :deep(.document-insert-menu-item:hover) { color: #126a91; background: #edf5f8; }
.document-insert-menu-divider { height: 1px; margin: 4px 6px; background: #e3e9ed; }
.danger-command { color: #b13a3a; }
.fillable-underline-button { height: 30px; padding: 0 8px; }
.pressed { color: #126a91 !important; background: #eaf4f7 !important; }
.document-color-tools { gap: 0; }
.document-color-control { position: relative; display: grid; width: 31px; height: 30px; place-items: center; color: #334552; background: #fff; cursor: pointer; font-weight: 650; }
.document-color-control::after { position: absolute; right: 5px; bottom: 3px; left: 5px; height: 3px; background: v-bind(textColor); content: ''; }
.document-color-control input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.document-color-swatch { position: relative; display: block; width: 28px; height: 30px; cursor: pointer; }
.document-color-swatch::after { position: absolute; inset: 7px 3px; border: 1px solid #c8d2d8; background: v-bind(highlightColor); content: ''; pointer-events: none; }
.document-color-swatch input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.document-save-actions { flex: 0 0 auto; gap: 6px; }
.document-save-actions :deep(.el-button + .el-button) { margin-left: 0; }
.dirty-indicator { margin-right: 4px; color: #966b25; font-size: 11px; white-space: nowrap; }
.table-insert-panel { display: grid; gap: 10px; }
.table-insert-heading { display: grid; min-height: 30px; grid-template-columns: 30px minmax(0, 1fr); align-items: center; gap: 4px; }
.table-insert-heading :deep(.el-button) { width: 30px; height: 30px; margin: 0; padding: 0; }
.table-insert-heading strong { color: #2f414e; font-size: 13px; }
.table-insert-panel > label { display: flex; align-items: center; justify-content: space-between; gap: 12px; color: #526571; font-size: 12px; }
.table-insert-panel :deep(.el-input-number) { width: 132px; }
.table-insert-actions { display: flex; justify-content: flex-end; gap: 6px; }
.table-insert-actions :deep(.el-button + .el-button) { margin-left: 0; }
@media (max-width: 1100px) { .document-save-actions { justify-content: flex-end; } }
</style>

<style>
.document-font-size-popper .el-select-dropdown__wrap { max-height: 320px; }
</style>
