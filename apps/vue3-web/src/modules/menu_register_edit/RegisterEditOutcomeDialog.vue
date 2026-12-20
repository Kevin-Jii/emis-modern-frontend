<script setup lang="ts">
import {ref, watch} from 'vue';
import {ElButton, ElDialog, ElMessage, ElMessageBox, ElTable, ElTableColumn} from 'element-plus';
import {
  deleteRegisterEditOutcome,
  listRegisterEditOutcomes,
  updateRegisterEditOutcomeTime,
  type RegisterEditApiContext,
  type RegisterEditOutcome
} from './register-edit-api';

const props = defineProps<{
  modelValue: boolean;
  context: RegisterEditApiContext;
  emgSeq: string;
}>();
const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();

const loading = ref(false);
const errorMessage = ref('');
const rows = ref<RegisterEditOutcome[]>([]);

async function loadOutcomes() {
  if (!props.emgSeq) {
    rows.value = [];
    errorMessage.value = '缺少患者就诊序号，无法查询转归记录';
    return;
  }
  loading.value = true;
  errorMessage.value = '';
  try {
    rows.value = await listRegisterEditOutcomes(props.context, props.emgSeq);
  } catch (error) {
    rows.value = [];
    errorMessage.value = error instanceof Error ? error.message : '转归记录加载失败';
  } finally {
    loading.value = false;
  }
}

async function changeTime(row: RegisterEditOutcome) {
  try {
    const {value} = await ElMessageBox.prompt('请输入新的转归时间，格式 yyyy-MM-dd HH:mm:ss', '修改转归时间', {
      inputValue: row.sqlDat,
      confirmButtonText: '保存',
      cancelButtonText: '取消'
    });
    await updateRegisterEditOutcomeTime(props.context, {
      sqlSeq: row.sqlSeq,
      emgSeq: row.emgSeq,
      sqlDat: String(value || '').trim(),
      version: row.version
    });
    ElMessage.success('转归时间已更新');
    await loadOutcomes();
  } catch (error) {
    if (error === 'cancel' || error === 'close') return;
    ElMessage.error(error instanceof Error ? error.message : '转归时间更新失败');
  }
}

async function removeOutcome(row: RegisterEditOutcome) {
  try {
    await ElMessageBox.confirm('此操作将删除该转归记录，是否继续？', '提示', {type: 'warning'});
    await deleteRegisterEditOutcome(props.context, row.sqlSeq, row.version);
    ElMessage.success('删除成功');
    await loadOutcomes();
  } catch (error) {
    if (error === 'cancel' || error === 'close') return;
    ElMessage.error(error instanceof Error ? error.message : '转归记录删除失败');
  }
}

watch(() => props.modelValue, open => {
  if (open) void loadOutcomes();
});
</script>

<template>
  <ElDialog
    :model-value="modelValue"
    title="转归记录"
    width="780px"
    destroy-on-close
    @update:model-value="emit('update:modelValue', $event)"
  >
    <p v-if="errorMessage" class="outcome-error">{{ errorMessage }}</p>
    <ElTable v-loading="loading" :data="rows" border max-height="320">
      <ElTableColumn type="index" width="50" />
      <ElTableColumn prop="sqlDat" label="转归日期" width="160" />
      <ElTableColumn prop="sqlStaCod" label="转归去向" />
      <ElTableColumn prop="sqlDepCod" label="科室" />
      <ElTableColumn prop="sqlNurNam" label="护士" />
      <ElTableColumn label="操作" width="140">
        <template #default="{row}">
          <ElButton text type="primary" @click="changeTime(row as RegisterEditOutcome)">改时间</ElButton>
          <ElButton text type="danger" @click="removeOutcome(row as RegisterEditOutcome)">删除</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>
  </ElDialog>
</template>

<style scoped>
.outcome-error { margin: 0 0 8px; color: #b42318; }
</style>
