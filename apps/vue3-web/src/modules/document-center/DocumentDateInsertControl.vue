<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {ElButton, ElDatePicker, ElDialog} from 'element-plus';

const props = withDefaults(defineProps<{
  modelValue: boolean;
  initialDate?: string;
}>(), {
  initialDate: ''
});

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  insert: [text: string];
}>();

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
});
const selectedDate = ref('');

const canInsertDate = computed(() => /^\d{4}-\d{2}-\d{2}$/.test(selectedDate.value));

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function localDateValue(value: Date) {
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

function displayDate(value: string) {
  const [year, month, day] = value.split('-');
  return `${year}年${month}月${day}日`;
}

function displayDateTime(value: Date) {
  return `${displayDate(localDateValue(value))} ${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}`;
}

function insertSelectedDate() {
  if (!canInsertDate.value) return;
  emit('insert', displayDate(selectedDate.value));
  visible.value = false;
}

function insertCurrentTime() {
  const now = new Date();
  selectedDate.value = localDateValue(now);
  emit('insert', displayDateTime(now));
  visible.value = false;
}

watch(() => props.modelValue, value => {
  if (!value) return;
  selectedDate.value = /^\d{4}-\d{2}-\d{2}$/.test(props.initialDate)
    ? props.initialDate
    : localDateValue(new Date());
});
</script>

<template>
  <ElDialog
    v-model="visible"
    title="插入日期"
    width="min(420px, calc(100vw - 32px))"
    append-to-body
    destroy-on-close
    align-center
  >
    <div class="document-date-insert-panel" aria-label="插入日期">
      <label for="document-date-insert-picker">选择年月日</label>
      <ElDatePicker
        id="document-date-insert-picker"
        v-model="selectedDate"
        type="date"
        format="YYYY年MM月DD日"
        value-format="YYYY-MM-DD"
        placeholder="选择年月日"
        :clearable="false"
        aria-label="选择年月日"
      />
      <small>可插入所选日期，也可以直接使用当前日期和时间。</small>
    </div>
    <template #footer>
      <div class="document-date-insert-actions">
        <ElButton @click="visible = false">取消</ElButton>
        <ElButton @click="insertCurrentTime">当前时间</ElButton>
        <ElButton type="primary" :disabled="!canInsertDate" @click="insertSelectedDate">插入日期</ElButton>
      </div>
    </template>
  </ElDialog>
</template>

<style scoped>
.document-date-insert-panel { display: grid; gap: 12px; }
.document-date-insert-panel label { color: #445761; font-size: 13px; font-weight: 650; }
.document-date-insert-panel small { color: #7b8b96; font-size: 12px; }
.document-date-insert-panel :deep(.el-date-editor) { width: 100%; }
.document-date-insert-actions { display: flex; justify-content: flex-end; gap: 6px; }
.document-date-insert-actions :deep(.el-button + .el-button) { margin-left: 0; }
</style>
