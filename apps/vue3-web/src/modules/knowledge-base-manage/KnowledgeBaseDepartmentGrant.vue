<script setup lang="ts">
import {computed} from 'vue';
import {ElAlert, ElButton, ElCheckbox, ElCheckboxGroup, ElOption, ElSelect} from 'element-plus';
import type {KnowledgeBaseDepartment, KnowledgeBaseLibrary} from './knowledge-base-manage-api';

const props = defineProps<{
  departments: KnowledgeBaseDepartment[];
  libraries: KnowledgeBaseLibrary[];
  departmentId: number | null;
  selectedIds: number[];
  saving: boolean;
  errorMessage: string;
  canUpdate: boolean;
}>();

const emit = defineEmits<{
  'update:departmentId': [value: number | null];
  'update:selectedIds': [value: number[]];
  save: [];
}>();

const departmentOptions = computed(() => props.departments.map(department => ({
  label: `${department.deptName}（${department.deptCode || department.deptId}）`,
  value: department.deptId
})));
</script>

<template>
  <section class="grant-panel">
    <header>
      <h2>部门授权</h2>
      <p>按科室勾选可使用的知识库，保存后立即生效。</p>
    </header>
    <ElAlert v-if="errorMessage" type="error" :closable="false" :title="errorMessage" />
    <ElSelect
      :model-value="departmentId ?? undefined"
      clearable
      filterable
      placeholder="选择部门"
      @update:model-value="emit('update:departmentId', $event ? Number($event) : null)"
    >
      <ElOption v-for="option in departmentOptions" :key="option.value" :label="option.label" :value="option.value" />
    </ElSelect>
    <ElCheckboxGroup
      v-if="departmentId"
      :model-value="selectedIds"
      class="grant-list"
      @update:model-value="emit('update:selectedIds', ($event as Array<string | number>).map(Number))"
    >
      <ElCheckbox v-for="library in libraries" :key="library.knowledgeBaseId" :value="library.knowledgeBaseId">
        {{ library.name }}（{{ library.code }}）
      </ElCheckbox>
    </ElCheckboxGroup>
    <p v-else class="grant-empty">请先选择部门，再维护该部门可使用的知识库。</p>
    <ElButton type="primary" :disabled="!departmentId || !canUpdate" :loading="saving" @click="emit('save')">保存授权</ElButton>
  </section>
</template>

<style scoped>
.grant-panel { display: grid; gap: 12px; padding: 16px 22px 22px; }
.grant-panel h2 { margin: 0; font-size: 16px; }
.grant-panel p { margin: 4px 0 0; color: #64748b; font-size: 12px; }
.grant-list { display: grid; gap: 6px; }
.grant-empty { margin: 0; color: #64748b; }
</style>
