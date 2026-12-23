<script setup lang="ts">
import {computed} from 'vue';
import {ElEmpty} from 'element-plus';
import type {Editor} from '@tiptap/vue-3';
import {DOCUMENT_FIELD_NODE} from './document-field-node';

const props = defineProps<{editor: Editor | null; revision: number}>();
const emit = defineEmits<{locate: [position: number]}>();

type OutlineItem = {position: number; level: number; text: string; kind: 'heading' | 'field'};

const items = computed<OutlineItem[]>(() => {
  void props.revision;
  const instance = props.editor;
  if (!instance) return [];
  const result: OutlineItem[] = [];
  instance.state.doc.descendants((node, position) => {
    if (node.type.name === 'heading') {
      const text = node.textContent.trim();
      if (text) result.push({position, level: Number(node.attrs.level || 1), text, kind: 'heading'});
      return false;
    }
    if (node.type.name === DOCUMENT_FIELD_NODE) {
      result.push({
        position,
        level: 5,
        text: String(node.attrs.label || node.attrs.fieldKey || ''),
        kind: 'field'
      });
      return false;
    }
    return true;
  });
  return result;
});
</script>

<template>
  <div class="outline-panel">
    <ElEmpty v-if="!items.length" description="正文暂无标题或数据元" :image-size="56" />
    <button
      v-for="item in items"
      :key="`${item.position}-${item.text}`"
      type="button"
      class="outline-row"
      :class="item.kind"
      :style="{paddingLeft: `${8 + (item.level - 1) * 14}px`}"
      :title="item.text"
      @click="emit('locate', item.position)"
    >
      <span v-if="item.kind === 'field'" class="outline-field-dot" />
      <span class="outline-text">{{ item.text }}</span>
    </button>
  </div>
</template>

<style scoped>
.outline-panel { overflow: auto; padding: 8px 4px; }
.outline-row {
  display: flex; align-items: center; gap: 6px; width: 100%;
  padding-top: 5px; padding-bottom: 5px; padding-right: 8px;
  border: 0; border-radius: 6px; color: var(--emr-text);
  background: transparent; font: inherit; font-size: 12.5px;
  text-align: left; cursor: pointer;
}
.outline-row:hover { background: var(--emr-surface-muted); color: var(--emr-accent); }
.outline-row.heading { font-weight: 550; }
.outline-row.field { color: var(--emr-muted); font-size: 12px; }
.outline-field-dot { width: 6px; height: 6px; flex: 0 0 auto; border-radius: 50%; background: var(--emr-field); }
.outline-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
