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
  <footer class="register-footer">
    <ElButton type="primary" :icon="Select" :loading="saving" @click="$emit('save', 'wristband')">保存并打印腕带</ElButton>
    <ElButton type="primary" :icon="Printer" @click="$emit('print', 'vitals')">打印生命体征</ElButton>
    <ElButton type="primary" :icon="Printer" @click="$emit('print', 'temperature')">打印体温</ElButton>
    <ElButton type="primary" :icon="Select" :loading="saving" @click="$emit('save')">保存</ElButton>
    <ElButton type="primary" :icon="Select" :loading="saving" @click="$emit('save', 'vitals')">保存并打印生命体征</ElButton>
    <ElButton :icon="Delete" @click="$emit('reset')">清空</ElButton>
  </footer>
</template>

<style scoped>
.register-footer { position: fixed; right: 0; bottom: 0; left: 224px; z-index: 8; display: flex; min-height: 48px; align-items: center; gap: 7px; padding: 7px 18px; border-top: 1px solid #d7dee6; background: #fff; box-shadow: 0 -2px 8px rgb(50 70 90 / 8%); }
@media (max-width: 900px) { .register-footer { left: 68px; flex-wrap: wrap; } }
</style>
