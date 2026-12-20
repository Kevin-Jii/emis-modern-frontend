<script setup lang="ts">
import {computed} from 'vue';
import {ElButton, ElCheckbox, ElInput, ElOption, ElSelect} from 'element-plus';
import {Delete, Plus} from '@element-plus/icons-vue';
import {
  FIELD_TYPES, fieldPlaceholder, mergeProtectedFields, structuredFieldsOf,
  type DocumentFieldDef, type DocumentFieldType
} from './document-schema';

const props = defineProps<{modelValue: Array<Record<string, unknown>>}>();
const emit = defineEmits<{
  'update:modelValue': [value: Array<Record<string, unknown>>];
  'insert-placeholder': [placeholder: string];
}>();

const fields = computed(() => structuredFieldsOf(props.modelValue));

function commit(next: DocumentFieldDef[]) {
  emit('update:modelValue', mergeProtectedFields(props.modelValue, next));
}
function patch(index: number, changes: Partial<DocumentFieldDef>) {
  commit(fields.value.map((field, i) => i === index ? {...field, ...changes} : field));
}
function addField() {
  let n = fields.value.length + 1;
  while (fields.value.some(field => field.key === `field${n}`)) n += 1;
  commit([...fields.value, {key: `field${n}`, label: `字段${n}`, type: 'text', section: '基本信息'}]);
}
function removeField(index: number) {
  commit(fields.value.filter((_, i) => i !== index));
}
function optionsText(field: DocumentFieldDef) {
  return (field.options || []).map(option => option.label === option.value ? option.value : `${option.label}=${option.value}`).join('\n');
}
function setOptions(index: number, text: string) {
  const options = text.split('\n').map(line => line.trim()).filter(Boolean).map(line => {
    const at = line.indexOf('=');
    return at > 0 ? {label: line.slice(0, at).trim(), value: line.slice(at + 1).trim()} : {label: line, value: line};
  });
  patch(index, {options: options.length ? options : undefined});
}
function knowledgeText(field: DocumentFieldDef, part: 'libraryCode' | 'nodeCode') {
  return field.knowledge?.[part] || '';
}
function setKnowledge(index: number, part: 'libraryCode' | 'nodeCode', value: string) {
  const field = fields.value[index];
  const knowledge = {...field.knowledge, [part]: value.trim() || undefined};
  patch(index, {knowledge: knowledge.libraryCode || knowledge.nodeCode ? knowledge : undefined});
}
const needsOptions = (type: DocumentFieldType) => type === 'select' || type === 'radio' || type === 'checkbox';
</script>

<template>
  <section class="field-designer">
    <header>
      <div><strong>结构化字段</strong><span>临床填写后双写 fieldValues，正文用 {{ '{{field.字段编码}}' }} 占位</span></div>
      <ElButton size="small" :icon="Plus" @click="addField">新增字段</ElButton>
    </header>
    <p v-if="!fields.length" class="field-designer-empty">暂无结构化字段。新增后可在正文中插入占位，打印时由服务端按字段值组合。</p>
    <article v-for="(field, index) in fields" :key="index" class="field-designer-row">
      <div class="field-designer-grid">
        <label>编码<ElInput :model-value="field.key" placeholder="如 chiefComplaint" @update:model-value="patch(index, {key: $event.trim()})" /></label>
        <label>名称<ElInput :model-value="field.label" @update:model-value="patch(index, {label: $event})" /></label>
        <label>类型
          <ElSelect :model-value="field.type" @update:model-value="patch(index, {type: $event as DocumentFieldType})">
            <ElOption v-for="item in FIELD_TYPES" :key="item.value" :label="item.label" :value="item.value" />
          </ElSelect>
        </label>
        <label>分组<ElInput :model-value="field.section || ''" placeholder="基本信息" @update:model-value="patch(index, {section: $event.trim() || undefined})" /></label>
        <label>字典类型<ElInput :model-value="field.dictionaryType || ''" placeholder="可选，选项来自字典" @update:model-value="patch(index, {dictionaryType: $event.trim() || undefined})" /></label>
        <label>知识库编码<ElInput :model-value="knowledgeText(field, 'libraryCode')" placeholder="libraryCode" @update:model-value="setKnowledge(index, 'libraryCode', $event)" /></label>
        <label>知识节点编码<ElInput :model-value="knowledgeText(field, 'nodeCode')" placeholder="nodeCode，选项来自知识库" @update:model-value="setKnowledge(index, 'nodeCode', $event)" /></label>
        <label>占位提示<ElInput :model-value="field.placeholder || ''" @update:model-value="patch(index, {placeholder: $event || undefined})" /></label>
      </div>
      <label v-if="needsOptions(field.type)" class="field-designer-options">
        选项（每行一个，名称=值）
        <ElInput :model-value="optionsText(field)" type="textarea" :rows="3" @update:model-value="setOptions(index, $event)" />
      </label>
      <footer>
        <ElCheckbox :model-value="Boolean(field.required)" @update:model-value="patch(index, {required: Boolean($event)})">必填</ElCheckbox>
        <ElCheckbox :model-value="Boolean(field.readonly)" @update:model-value="patch(index, {readonly: Boolean($event)})">只读</ElCheckbox>
        <ElButton size="small" text type="primary" @click="emit('insert-placeholder', fieldPlaceholder(field))">插入正文占位</ElButton>
        <ElButton size="small" text type="danger" :icon="Delete" @click="removeField(index)">删除</ElButton>
      </footer>
    </article>
  </section>
</template>

<style scoped>
.field-designer { margin: 0 18px 14px; padding: 14px; border: 1px solid #dfe5ea; background: #fbfcfd; }
.field-designer header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.field-designer header strong, .field-designer header span { display: block; }
.field-designer header span { margin-top: 4px; color: #82919b; font-size: 11px; }
.field-designer-empty { color: #82919b; font-size: 12px; }
.field-designer-row { margin-top: 12px; padding: 12px; border: 1px solid #e5eaee; background: #fff; }
.field-designer-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.field-designer label { display: grid; gap: 6px; color: #566774; font-size: 12px; }
.field-designer-options { margin-top: 10px; }
.field-designer footer { display: flex; align-items: center; gap: 14px; margin-top: 10px; }
@media (max-width: 900px) { .field-designer-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
