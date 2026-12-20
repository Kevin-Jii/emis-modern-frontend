<script setup lang="ts">
import {reactive, ref, watch} from 'vue';
import {ElButton, ElDialog, ElInput, ElTable, ElTableColumn} from 'element-plus';
import {Pagination, type PaginationModel} from '@emis/ui-vue';
import {
  listRegisterEditDepartments,
  type RegisterEditApiContext,
  type RegisterEditDepartment
} from './register-edit-api';

const props = defineProps<{
  modelValue: boolean;
  context: RegisterEditApiContext;
}>();
const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  select: [department: RegisterEditDepartment];
}>();

const loading = ref(false);
const errorMessage = ref('');
const condition = ref('');
const rows = ref<RegisterEditDepartment[]>([]);
const pageConfig = reactive<PaginationModel>({currentPage: 1, pageNum: 1, pageSize: 15, total: 0});

async function loadDepartments() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const page = await listRegisterEditDepartments(props.context, {
      condition: condition.value,
      pageNum: Number(pageConfig.pageNum || pageConfig.currentPage || 1),
      pageSize: Number(pageConfig.pageSize || 15)
    });
    rows.value = page.rows;
    pageConfig.total = page.total;
  } catch (error) {
    rows.value = [];
    pageConfig.total = 0;
    errorMessage.value = error instanceof Error ? error.message : '科室列表加载失败';
  } finally {
    loading.value = false;
  }
}

function search() {
  pageConfig.pageNum = 1;
  pageConfig.currentPage = 1;
  void loadDepartments();
}

watch(() => props.modelValue, open => {
  if (open) void loadDepartments();
});
</script>

<template>
  <ElDialog
    :model-value="modelValue"
    title="科室列表"
    width="740px"
    destroy-on-close
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="depart-toolbar">
      <ElInput v-model="condition" placeholder="查询条件" @keyup.enter="search" />
      <ElButton type="primary" @click="search">查询</ElButton>
    </div>
    <p v-if="errorMessage" class="depart-error">{{ errorMessage }}</p>
    <ElTable v-loading="loading" :data="rows" border max-height="300">
      <ElTableColumn type="index" width="50" />
      <ElTableColumn prop="comno" label="科室号" width="120" />
      <ElTableColumn prop="comcname" label="科室名称" />
      <ElTableColumn label="操作" width="80">
        <template #default="{row}">
          <ElButton text type="primary" @click="emit('select', row as RegisterEditDepartment)">选择</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>
    <Pagination
      v-model="pageConfig"
      :page-sizes="[15, 30, 60, 100]"
      @turning-page="page => { pageConfig.pageNum = page; pageConfig.currentPage = page; loadDepartments(); }"
      @turning-size="size => { pageConfig.pageSize = size; pageConfig.pageNum = 1; pageConfig.currentPage = 1; loadDepartments(); }"
    />
  </ElDialog>
</template>

<style scoped>
.depart-toolbar { display: flex; gap: 8px; margin-bottom: 10px; }
.depart-error { margin: 0 0 8px; color: #b42318; }
</style>
