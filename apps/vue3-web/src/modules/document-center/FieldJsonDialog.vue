<script setup lang="ts">
import {ref, watch} from 'vue';
import {ElButton, ElInput, ElMessage} from 'element-plus';
import {EmisDrawer} from '@emis/ui-vue';

const props = defineProps<{modelValue: boolean; json: string; readonly?: boolean}>();
const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  apply: [text: string];
}>();
const draft = ref('');
watch(() => props.modelValue, visible => { if (visible) draft.value = props.json; });

async function copyJson() {
  try {
    await navigator.clipboard.writeText(draft.value);
    ElMessage.success('数据元 JSON 已复制');
  } catch {
    ElMessage.warning('复制失败，请手动全选复制');
  }
}
function formatJson() {
  try { draft.value = JSON.stringify(JSON.parse(draft.value), null, 2); }
  catch { ElMessage.warning('JSON 格式不正确，无法格式化'); }
}
</script>

<template>
  <EmisDrawer
    :model-value="modelValue"
    title="数据元 JSON（设置 / 获取）"
    size="min(560px, 96vw)"
    append-to-body
    destroy-on-close
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="json-dialog emr-shell">
      <p>获取：下方即当前文书全部数据元值，可复制给外部系统。设置：粘贴 JSON 后点「应用到文书」，未知 key 会被忽略并提示。</p>
      <ElInput v-model="draft" type="textarea" :rows="18" :readonly="readonly" spellcheck="false" />
      <footer>
        <ElButton @click="formatJson">格式化</ElButton>
        <ElButton @click="copyJson">复制 JSON</ElButton>
        <ElButton type="primary" :disabled="readonly" @click="emit('apply', draft)">应用到文书</ElButton>
      </footer>
    </div>
  </EmisDrawer>
</template>

<style scoped>
.json-dialog { display: grid; gap: 12px; }
.json-dialog p { margin: 0; color: var(--emr-muted); font-size: 12px; line-height: 1.6; }
.json-dialog :deep(textarea) { font-family: ui-monospace, Menlo, monospace; font-size: 12px; line-height: 1.55; }
.json-dialog footer { display: flex; justify-content: flex-end; gap: 8px; }
</style>
