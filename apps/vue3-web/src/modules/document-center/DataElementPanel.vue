<script setup lang="ts">
import {computed, ref} from 'vue';
import {ElEmpty, ElInput} from 'element-plus';
import {Check, Plus, Search} from '@element-plus/icons-vue';
import {FIELD_TYPES, isFieldEmpty, sectionsOf, type DocumentFieldDef, type FieldValues} from './document-schema';

const props = withDefaults(defineProps<{
  fields: DocumentFieldDef[];
  sections?: Array<{key?: string; label?: string; title?: string}>;
  modelValue: FieldValues;
  readonly?: boolean;
  activeKey?: string;
}>(), {sections: () => [], readonly: false, activeKey: ''});
const emit = defineEmits<{
  insert: [field: DocumentFieldDef];
  focus: [key: string];
}>();

const keyword = ref('');
const typeLabel = new Map(FIELD_TYPES.map(item => [item.value, item.label]));
const grouped = computed(() => {
  const term = keyword.value.trim().toLowerCase();
  const visible = term
    ? props.fields.filter(field => field.label.toLowerCase().includes(term)
      || field.key.toLowerCase().includes(term))
    : props.fields;
  return sectionsOf(visible, props.sections);
});
const filled = computed(() => props.fields.filter(field => !isFieldEmpty(field, props.modelValue[field.key])).length);
</script>

<template>
  <div class="data-element-panel">
    <div class="panel-search">
      <ElInput v-model="keyword" clearable placeholder="搜索数据元（名称 / key）" :prefix-icon="Search" />
      <small v-if="fields.length">已填 {{ filled }} / {{ fields.length }} · 双击插入正文</small>
    </div>
    <ElEmpty v-if="!fields.length" description="当前模板未定义结构化数据元" :image-size="56" />
    <ElEmpty v-else-if="!grouped.length" description="无匹配数据元" :image-size="56" />
    <div v-else class="panel-scroll">
      <section v-for="section in grouped" :key="section.key" class="element-section">
        <h3>{{ section.label }}</h3>
        <div
          v-for="field in section.fields"
          :key="field.key"
          class="element-row"
          :class="{active: activeKey === field.key, filled: !isFieldEmpty(field, modelValue[field.key])}"
          :title="`${field.label}（${field.key}）双击插入到光标处`"
          @click="emit('focus', field.key)"
          @dblclick="emit('insert', field)"
        >
          <span class="element-state"><Check v-if="!isFieldEmpty(field, modelValue[field.key])" /></span>
          <span class="element-main">
            <strong>{{ field.label }}<em v-if="field.required">*</em></strong>
            <small>{{ field.key }}</small>
          </span>
          <span class="emr-chip">{{ typeLabel.get(field.type) || field.type }}</span>
          <button
            type="button"
            class="emr-icon-button"
            :disabled="readonly"
            :aria-label="`插入${field.label}`"
            :title="`插入「${field.label}」到光标处`"
            @click.stop="emit('insert', field)"
          ><Plus /></button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.data-element-panel { display: flex; flex-direction: column; min-height: 0; }
.panel-search { display: grid; gap: 6px; padding: 10px; }
.panel-search small { color: var(--emr-muted); font-size: 11px; }
.panel-scroll { overflow: auto; padding: 0 6px 10px; }
.element-section h3 { margin: 10px 6px 4px; color: var(--emr-muted); font-size: 11.5px; font-weight: 600; letter-spacing: .02em; }
.element-row {
  display: flex; align-items: center; gap: 7px;
  padding: 6px; border-radius: 6px; cursor: pointer; user-select: none;
}
.element-row:hover { background: var(--emr-surface-muted); }
.element-row.active { background: var(--emr-accent-soft); box-shadow: inset 2px 0 var(--emr-accent); }
.element-state { display: grid; place-items: center; width: 16px; height: 16px; flex: 0 0 auto; color: var(--emr-success); }
.element-state svg { width: 13px; height: 13px; }
.element-main { flex: 1; min-width: 0; }
.element-main strong, .element-main small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.element-main strong { font-size: 12.5px; font-weight: 550; }
.element-main strong em { color: var(--emr-danger); font-style: normal; margin-left: 2px; }
.element-main small { color: var(--emr-muted); font-size: 10.5px; font-family: ui-monospace, Menlo, monospace; }
.element-row .emr-icon-button:disabled { opacity: .4; cursor: not-allowed; }
</style>
