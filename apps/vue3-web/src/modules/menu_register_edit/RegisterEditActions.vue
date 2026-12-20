<script setup lang="ts">
import {ElButton} from 'element-plus';

defineProps<{saving: boolean; disabled?: boolean}>();
defineEmits<{
  save: [];
  outcomes: [];
  departments: [];
  reload: [];
}>();
</script>

<template>
  <section class="register-edit-actions" aria-label="登记编辑操作">
    <h3>登记操作</h3>
    <ElButton type="primary" :loading="saving" :disabled="disabled" @click="$emit('save')">保存</ElButton>
    <ElButton :disabled="disabled" @click="$emit('reload')">重新加载</ElButton>
    <ElButton @click="$emit('outcomes')">转归记录</ElButton>
    <ElButton @click="$emit('departments')">转归科室</ElButton>
  </section>
</template>

<style scoped>
.register-edit-actions { display: grid; flex: 0 0 auto; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; padding: 7px; border: 1px solid #dde3ea; border-radius: 4px; background: #fff; }
.register-edit-actions h3 { grid-column: 1 / -1; margin: 0 0 1px; padding-left: 7px; border-left: 3px solid #0c68d6; color: #405167; font-size: 12px; line-height: 16px; }
.register-edit-actions :deep(.el-button) { width: 100%; min-width: 0; min-height: 28px; padding: 5px 6px; margin-left: 0; font-size: 11px; }
</style>
