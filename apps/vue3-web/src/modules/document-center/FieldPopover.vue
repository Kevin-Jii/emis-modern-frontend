<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, ref, watch} from 'vue';
import {ElButton, ElCheckbox, ElEmpty, ElInput, ElSwitch} from 'element-plus';
import {Check, Close, Search} from '@element-plus/icons-vue';
import type {DocumentFieldDef} from './document-schema';
import type {DocumentFieldOption} from './document-center-api';

const props = defineProps<{
  field: DocumentFieldDef;
  value: unknown;
  options: DocumentFieldOption[];
  anchor: {left: number; top: number; bottom: number};
  readonly?: boolean;
  searching?: boolean;
}>();
const emit = defineEmits<{
  update: [value: unknown];
  close: [];
  search: [keyword: string];
}>();

const root = ref<HTMLElement>();
const keyword = ref('');
const draft = ref('');
const isChoice = computed(() => ['select', 'radio', 'checkbox'].includes(props.field.type));
const isDate = computed(() => props.field.type === 'date' || props.field.type === 'datetime');
const selectedValues = computed<string[]>(() => Array.isArray(props.value)
  ? props.value.map(String)
  : props.value === undefined || props.value === null || props.value === '' ? [] : [String(props.value)]);
const visibleOptions = computed(() => {
  const term = keyword.value.trim().toLowerCase();
  if (!term) return props.options;
  return props.options.filter(option => option.label.toLowerCase().includes(term)
    || option.value.toLowerCase().includes(term));
});
const style = computed(() => {
  const width = 300;
  const left = Math.min(Math.max(8, props.anchor.left), window.innerWidth - width - 8);
  const below = props.anchor.bottom + 6;
  const top = below + 340 > window.innerHeight
    ? Math.max(8, props.anchor.top - 346)
    : below;
  return {left: `${left}px`, top: `${top}px`, width: `${width}px`};
});

let searchTimer = 0;
watch(keyword, value => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => emit('search', value), 250);
});
watch(() => props.field.key, () => {
  keyword.value = '';
  draft.value = props.value === undefined || props.value === null ? '' : String(props.value);
}, {immediate: true});

function choose(option: DocumentFieldOption) {
  if (props.readonly) return;
  if (props.field.type === 'checkbox') {
    const next = selectedValues.value.includes(option.value)
      ? selectedValues.value.filter(value => value !== option.value)
      : [...selectedValues.value, option.value];
    emit('update', next);
    return;
  }
  emit('update', option.value);
  emit('close');
}
function commitDraft() {
  if (props.readonly) return;
  emit('update', props.field.type === 'number'
    ? (draft.value === '' ? '' : Number(draft.value))
    : draft.value);
  emit('close');
}
function setDate(value: string) {
  if (props.readonly) return;
  emit('update', value);
  if (value) emit('close');
}
function todayValue() {
  const now = new Date();
  const pad = (part: number) => String(part).padStart(2, '0');
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return props.field.type === 'datetime'
    ? `${date}T${pad(now.getHours())}:${pad(now.getMinutes())}`
    : date;
}
function onDocumentPointerDown(event: PointerEvent) {
  if (root.value && !root.value.contains(event.target as Node)) emit('close');
}
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close');
}
onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointerDown, true);
  document.addEventListener('keydown', onKeydown, true);
  void nextTick(() => root.value?.querySelector<HTMLElement>('input')?.focus());
});
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown, true);
  document.removeEventListener('keydown', onKeydown, true);
  window.clearTimeout(searchTimer);
});
</script>

<template>
  <div ref="root" class="field-popover emr-shell" :style="style" role="dialog" :aria-label="field.label">
    <header>
      <strong>{{ field.label }}<em v-if="field.required">*</em></strong>
      <span class="emr-chip">{{ field.key }}</span>
      <button type="button" class="emr-icon-button" aria-label="关闭" @click="emit('close')"><Close /></button>
    </header>

    <template v-if="isChoice">
      <ElInput v-model="keyword" clearable placeholder="搜索选项（字典 / 知识库）" :prefix-icon="Search" />
      <div class="option-list">
        <ElEmpty v-if="!visibleOptions.length" :description="searching ? '检索中...' : '无可选选项'" :image-size="44" />
        <button
          v-for="option in visibleOptions"
          :key="option.value"
          type="button"
          class="option-row"
          :class="{selected: selectedValues.includes(option.value)}"
          :disabled="readonly"
          @click="choose(option)"
        >
          <ElCheckbox v-if="field.type === 'checkbox'" :model-value="selectedValues.includes(option.value)" @click.stop @change="choose(option)" />
          <span>{{ option.label }}</span>
          <Check v-if="field.type !== 'checkbox' && selectedValues.includes(option.value)" class="option-check" />
        </button>
      </div>
      <footer>
        <ElButton size="small" text :disabled="readonly" @click="emit('update', field.type === 'checkbox' ? [] : ''); emit('close')">清空</ElButton>
        <ElButton v-if="field.type === 'checkbox'" size="small" type="primary" @click="emit('close')">完成</ElButton>
      </footer>
    </template>

    <template v-else-if="isDate">
      <input
        class="date-input"
        :type="field.type === 'datetime' ? 'datetime-local' : 'date'"
        :value="String(value || '').replace(' ', 'T').slice(0, field.type === 'datetime' ? 16 : 10)"
        :disabled="readonly"
        @change="setDate(($event.target as HTMLInputElement).value.replace('T', ' '))"
      >
      <footer>
        <ElButton size="small" text :disabled="readonly" @click="setDate(todayValue().replace('T', ' '))">今天</ElButton>
        <ElButton size="small" text :disabled="readonly" @click="setDate('')">清空</ElButton>
      </footer>
    </template>

    <template v-else-if="field.type === 'boolean'">
      <div class="boolean-row">
        <ElSwitch
          :model-value="Boolean(value)"
          :disabled="readonly"
          active-text="是"
          inactive-text="否"
          @update:model-value="emit('update', $event); emit('close')"
        />
      </div>
    </template>

    <template v-else>
      <ElInput
        v-model="draft"
        :type="field.type === 'textarea' ? 'textarea' : field.type === 'number' ? 'number' : 'text'"
        :rows="field.type === 'textarea' ? 4 : undefined"
        :placeholder="field.placeholder || `填写${field.label}`"
        :disabled="readonly"
        @keyup.enter="field.type !== 'textarea' && commitDraft()"
      />
      <footer>
        <ElButton size="small" text :disabled="readonly" @click="draft = ''; commitDraft()">清空</ElButton>
        <ElButton size="small" type="primary" :disabled="readonly" @click="commitDraft">确定</ElButton>
      </footer>
    </template>
  </div>
</template>

<style scoped>
.field-popover {
  position: fixed; z-index: 3000;
  display: grid; gap: 10px; padding: 12px;
  border: 1px solid var(--emr-border-strong); border-radius: var(--emr-radius);
  background: var(--emr-surface); box-shadow: var(--emr-shadow);
}
.field-popover header { display: flex; align-items: center; gap: 8px; }
.field-popover header strong { flex: 1; min-width: 0; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.field-popover header strong em { color: var(--emr-danger); font-style: normal; }
.field-popover footer { display: flex; justify-content: flex-end; gap: 8px; }
.option-list { display: grid; gap: 2px; max-height: 240px; overflow: auto; }
.option-row {
  display: flex; align-items: center; gap: 8px; width: 100%;
  padding: 7px 8px; border: 0; border-radius: 6px;
  color: var(--emr-text); background: transparent;
  font: inherit; font-size: 12.5px; text-align: left; cursor: pointer;
}
.option-row:hover { background: var(--emr-surface-muted); }
.option-row.selected { color: var(--emr-accent); background: var(--emr-accent-soft); font-weight: 550; }
.option-row span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.option-check { width: 14px; height: 14px; flex: 0 0 auto; }
.date-input {
  width: 100%; padding: 8px 10px;
  border: 1px solid var(--emr-border-strong); border-radius: 6px;
  color: var(--emr-text); background: var(--emr-surface); font: inherit; font-size: 13px;
}
.boolean-row { display: flex; justify-content: center; padding: 8px 0; }
</style>
