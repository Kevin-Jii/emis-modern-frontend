<script setup lang="ts">
import {ElAlert} from 'element-plus';
import {Pagination, type PaginationModel} from '@emis/ui-vue';

withDefaults(defineProps<{
  title: string;
  description: string;
  loading?: boolean;
  errorMessage?: string;
  pageConfig: PaginationModel;
}>(), {loading: false, errorMessage: ''});

const emit = defineEmits<{
  refresh: [];
  'update:pageConfig': [value: PaginationModel];
}>();
</script>

<template>
  <section class="registration-page">
    <header class="registration-heading">
      <div>
        <h1>{{ title }}</h1>
        <p>{{ description }}</p>
      </div>
      <div class="registration-heading-actions">
        <slot name="heading-actions" />
      </div>
    </header>

    <section class="registration-toolbar" aria-label="查询条件">
      <slot name="filters" />
    </section>

    <ElAlert v-if="errorMessage" class="registration-alert" type="error" :closable="false" :title="errorMessage" />

    <section class="registration-table" :aria-busy="loading">
      <div v-if="loading" class="registration-loading" role="status">正在加载登记记录</div>
      <slot v-else />
    </section>

    <footer class="registration-footer">
      <slot name="footer-actions" />
      <Pagination
        :model-value="pageConfig"
        :hide-when-empty="false"
        @update:model-value="emit('update:pageConfig', $event)"
      />
    </footer>
  </section>
</template>

<style scoped>
.registration-page {
  display: flex;
  min-width: 0;
  min-height: 100%;
  flex-direction: column;
  background: #fff;
  color: #172033;
}

.registration-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  padding: 18px 22px 14px;
  border-bottom: 1px solid #e2e8f0;
}

h1 { margin: 0; color: #1e293b; font-size: 20px; font-weight: 650; line-height: 1.3; }
.registration-heading p { max-width: 70ch; margin: 5px 0 0; color: #64748b; font-size: 12px; line-height: 1.5; }
.registration-heading-actions { display: flex; flex: 0 0 auto; gap: 8px; }

.registration-toolbar {
  display: flex;
  align-items: flex-end;
  gap: 8px 12px;
  flex-wrap: wrap;
  padding: 12px 22px;
  border-bottom: 1px solid #e2e8f0;
  background: #f8fafc;
}

.registration-toolbar :deep(.el-form-item) { margin: 0; }
.registration-toolbar :deep(.el-input),
.registration-toolbar :deep(.el-select),
.registration-toolbar :deep(.el-date-editor) { width: 160px; }
.registration-toolbar :deep(.toolbar-wide) { width: 240px; }
.registration-alert { margin: 12px 22px 0; }

.registration-table { position: relative; flex: 1 1 auto; min-height: 260px; padding: 0 22px; overflow: auto; }
.registration-table :deep(.el-table) { width: 100%; margin-top: 12px; }
.registration-loading { display: grid; min-height: 220px; place-items: center; color: #64748b; font-size: 13px; }
.registration-footer { display: flex; align-items: center; justify-content: flex-end; gap: 16px; min-height: 48px; padding: 6px 22px; border-top: 1px solid #e2e8f0; background: #fff; }

@media (max-width: 760px) {
  .registration-heading { display: block; padding: 14px 16px 12px; }
  .registration-heading-actions { margin-top: 10px; }
  .registration-toolbar, .registration-table { padding-left: 16px; padding-right: 16px; }
  .registration-toolbar :deep(.el-input), .registration-toolbar :deep(.el-select), .registration-toolbar :deep(.el-date-editor) { width: min(100%, 220px); }
  .registration-footer { padding-left: 16px; padding-right: 16px; }
}
</style>
