<script setup lang="ts">
import {Delete, Printer, Select} from '@element-plus/icons-vue';
import {ElButton} from 'element-plus';

type PrintMode = 'vitals' | 'temperature' | 'wristband';

defineProps<{saving: boolean}>();
defineEmits<{
  save: [printMode?: PrintMode];
  print: [printMode: PrintMode];
  reset: [];
}>();
</script>

<template>
  <section class="registration-actions" aria-label="登记操作">
    <h3>登记操作</h3>
    <ElButton type="primary" :icon="Select" :loading="saving" @click="$emit('save')">保存</ElButton>
    <ElButton :icon="Delete" @click="$emit('reset')">清空</ElButton>
    <ElButton class="wide-action" type="primary" :icon="Select" :loading="saving" @click="$emit('save', 'wristband')">保存并打印腕带</ElButton>
    <ElButton class="wide-action" type="primary" :icon="Select" :loading="saving" @click="$emit('save', 'vitals')">保存并打印生命体征</ElButton>
    <ElButton type="primary" :icon="Printer" @click="$emit('print', 'vitals')">打印生命体征</ElButton>
    <ElButton type="primary" :icon="Printer" @click="$emit('print', 'temperature')">打印体温</ElButton>
  </section>
</template>

<style scoped>
.registration-actions { display: grid; flex: 0 0 auto; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; padding: 7px; border: 1px solid #dde3ea; border-radius: 4px; background: #fff; }
.registration-actions h3 { grid-column: 1 / -1; margin: 0 0 1px; padding-left: 7px; border-left: 3px solid #0c68d6; color: #405167; font-size: 12px; line-height: 16px; }
.registration-actions :deep(.el-button) { width: 100%; min-width: 0; min-height: 28px; padding: 5px 6px; margin-left: 0; font-size: 11px; }
.registration-actions :deep(.wide-action) { grid-column: 1 / -1; }
</style>
