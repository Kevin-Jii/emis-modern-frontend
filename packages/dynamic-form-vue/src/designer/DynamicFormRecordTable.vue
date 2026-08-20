<script setup lang="ts">
import {computed} from 'vue';
import {ElEmpty, ElTable, ElTableColumn, ElTag} from 'element-plus';
import {
  isLayoutField,
  type DynamicFormDefinition,
  type DynamicFormField,
  type DynamicFormTableRow,
  type DynamicFormValue,
  type DynamicFormValues
} from './dynamic-form-types';

const props = withDefaults(defineProps<{
  form: DynamicFormDefinition;
  values: DynamicFormValues;
  compact?: boolean;
}>(), {
  compact: false
});

type DetailRow = {id: string; field: DynamicFormField; value: DynamicFormValue | undefined};
type DetailSection = {id: string; title: string; description: string; rows: DetailRow[]};

const sections = computed(() => {
  const result: DetailSection[] = [];
  let current: DetailSection = {id: 'basic', title: '表单数据', description: '', rows: []};
  result.push(current);

  function visit(fields: readonly DynamicFormField[]) {
    for (const field of fields) {
      if (field.type === 'section') {
        current = {id: field.id, title: field.label, description: field.description, rows: []};
        result.push(current);
        continue;
      }
      if (isLayoutField(field)) {
        for (const column of field.layout!.columns) visit(column.children);
        continue;
      }
      if (field.type === 'divider' || !isVisible(field)) continue;
      current.rows.push({id: field.id, field, value: props.values[field.key]});
    }
  }

  visit(props.form.fields);
  return result.filter(section => section.rows.length);
});

function isVisible(field: DynamicFormField) {
  const condition = field.visibility;
  if (!condition.enabled || !condition.fieldKey) return true;
  const source = props.values[condition.fieldKey];
  const text = Array.isArray(source) ? source.map(String).join(',') : String(source ?? '');
  if (condition.operator === 'equals') return text === condition.value;
  if (condition.operator === 'not-equals') return text !== condition.value;
  if (condition.operator === 'contains') return text.includes(condition.value);
  if (condition.operator === 'not-empty') return Boolean(text);
  return !text;
}

function tableRows(value: DynamicFormValue | undefined): DynamicFormTableRow[] {
  if (!Array.isArray(value)) return [];
  return value.filter(item => item && typeof item === 'object' && !Array.isArray(item)) as DynamicFormTableRow[];
}

function imageValues(value: DynamicFormValue | undefined) {
  return Array.isArray(value) ? value.filter(item => typeof item === 'string') as string[] : [];
}

function signatureValue(value: DynamicFormValue | undefined) {
  return typeof value === 'string' ? value.trim() : '';
}

function displayValue(field: DynamicFormField, value: DynamicFormValue | undefined) {
  if (value === undefined || value === null || value === '') return '未填写';
  if (Array.isArray(value)) {
    if (!value.length) return '未填写';
    if (field.type === 'checkbox') return value.map(item => optionLabel(field, String(item))).join('、');
    return value.map(String).join('、');
  }
  if (field.type === 'switch') {
    const option = field.options.find(item => item.value === String(value));
    return option?.label || (value ? '是' : '否');
  }
  if (['select', 'radio'].includes(field.type)) return optionLabel(field, String(value));
  if (field.type === 'score' || field.type === 'face-score') return `${value} 分`;
  return String(value);
}

function optionLabel(field: DynamicFormField, value: string) {
  return field.options.find(option => option.value === value)?.label || value;
}

function tableCellLabel(field: DynamicFormField, columnKey: string, value: unknown) {
  const column = field.table?.columns.find(item => item.key === columnKey);
  if (!column || value === undefined || value === null || value === '') return '未填写';
  if (column.type === 'select') return column.options.find(option => option.value === String(value))?.label || String(value);
  return String(value);
}

function isWideRow(row: DetailRow) {
  if (['textarea', 'table', 'image', 'signature'].includes(row.field.type)) return true;
  return displayValue(row.field, row.value).length > 32;
}
</script>

<template>
  <div class="dynamic-record-table">
    <ElEmpty v-if="!sections.length" description="暂无已填写数据" />
    <section v-for="section in sections" v-else :key="section.id" class="record-section">
      <header><strong>{{ section.title }}</strong><span v-if="section.description">{{ section.description }}</span></header>
      <div v-if="compact" class="record-compact-grid">
        <div
          v-for="row in section.rows"
          :key="row.id"
          class="record-compact-item"
          :class="{'is-wide': isWideRow(row)}"
        >
          <div class="record-compact-label">{{ row.field.label }}</div>
          <div class="record-compact-value">
            <div v-if="row.field.type === 'table'" class="nested-record-table">
              <ElTable v-if="tableRows(row.value).length" :data="tableRows(row.value)" border size="small">
                <ElTableColumn v-if="row.field.table?.showIndex" type="index" label="序号" width="54" align="center" />
                <ElTableColumn
                  v-for="column in row.field.table?.columns || []"
                  :key="column.id"
                  :label="column.label"
                  :min-width="column.width"
                >
                  <template #default="scope">{{ tableCellLabel(row.field, column.key, scope.row[column.key]) }}</template>
                </ElTableColumn>
              </ElTable>
              <ElTag v-else type="info" effect="plain">未填写</ElTag>
            </div>
            <div v-else-if="row.field.type === 'image'" class="record-images">
              <img v-for="(url, index) in imageValues(row.value)" :key="`${row.id}:${index}`" :src="url" :alt="`${row.field.label} ${index + 1}`" />
              <span v-if="!imageValues(row.value).length">未填写</span>
            </div>
            <div v-else-if="row.field.type === 'signature'" class="record-signature">
              <img v-if="signatureValue(row.value)" :src="signatureValue(row.value)" :alt="row.field.label" />
              <span v-else>未填写</span>
            </div>
            <span v-else>{{ displayValue(row.field, row.value) }}</span>
          </div>
        </div>
      </div>
      <ElTable v-else :data="section.rows" border size="small" :show-header="false">
        <ElTableColumn prop="field.label" width="190" class-name="record-label-cell" />
        <ElTableColumn>
          <template #default="{row}">
            <div v-if="row.field.type === 'table'" class="nested-record-table">
              <ElTable v-if="tableRows(row.value).length" :data="tableRows(row.value)" border size="small">
                <ElTableColumn v-if="row.field.table?.showIndex" type="index" label="序号" width="54" align="center" />
                <ElTableColumn
                  v-for="column in row.field.table?.columns || []"
                  :key="column.id"
                  :label="column.label"
                  :min-width="column.width"
                >
                  <template #default="scope">{{ tableCellLabel(row.field, column.key, scope.row[column.key]) }}</template>
                </ElTableColumn>
              </ElTable>
              <ElTag v-else type="info" effect="plain">未填写</ElTag>
            </div>
            <div v-else-if="row.field.type === 'image'" class="record-images">
              <img v-for="(url, index) in imageValues(row.value)" :key="`${row.id}:${index}`" :src="url" :alt="`${row.field.label} ${index + 1}`" />
              <span v-if="!imageValues(row.value).length">未填写</span>
            </div>
            <div v-else-if="row.field.type === 'signature'" class="record-signature">
              <img v-if="signatureValue(row.value)" :src="signatureValue(row.value)" :alt="row.field.label" />
              <span v-else>未填写</span>
            </div>
            <span v-else>{{ displayValue(row.field, row.value) }}</span>
          </template>
        </ElTableColumn>
      </ElTable>
    </section>
  </div>
</template>

<style scoped>
.dynamic-record-table { display: grid; min-width: 0; gap: 18px; }
.record-section { min-width: 0; }
.record-section > header { display: flex; align-items: baseline; gap: 10px; padding: 0 0 8px; border-bottom: 1px solid #dbe4e8; }
.record-section > header strong { color: #233d49; font-size: 14px; }
.record-section > header span { color: #73858e; font-size: 11px; }
.record-section :deep(.record-label-cell) { color: #526873; background: #f7f9fa; font-weight: 600; }
.record-section :deep(.el-table__cell) { padding: 7px 0; }
.record-compact-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); border-top: 1px solid #b8c1c7; border-left: 1px solid #b8c1c7; }
.record-compact-item { display: grid; min-width: 0; min-height: 36px; grid-template-columns: minmax(124px, 34%) minmax(0, 1fr); border-right: 1px solid #b8c1c7; border-bottom: 1px solid #b8c1c7; }
.record-compact-item.is-wide { grid-column: 1 / -1; grid-template-columns: minmax(160px, 17%) minmax(0, 1fr); }
.record-compact-label, .record-compact-value { min-width: 0; padding: 7px 9px; overflow-wrap: anywhere; }
.record-compact-label { display: flex; align-items: center; border-right: 1px solid #c8cfd3; color: #303d43; background: #f3f5f6; font-weight: 600; }
.record-compact-value { color: #202b30; background: #fff; }
.nested-record-table { width: 100%; }
.record-images { display: flex; min-height: 28px; flex-wrap: wrap; gap: 8px; }
.record-images img { width: 72px; height: 72px; object-fit: cover; border: 1px solid #d7e0e5; border-radius: 4px; }
.record-signature { display: flex; min-height: 48px; align-items: center; }
.record-signature img { display: block; width: auto; max-width: 220px; height: 56px; object-fit: contain; }
@media (max-width: 800px) {
  .record-compact-grid { grid-template-columns: minmax(0, 1fr); }
  .record-compact-item.is-wide { grid-column: auto; grid-template-columns: minmax(124px, 34%) minmax(0, 1fr); }
  .record-section :deep(.record-label-cell) { width: 120px !important; }
}
</style>
