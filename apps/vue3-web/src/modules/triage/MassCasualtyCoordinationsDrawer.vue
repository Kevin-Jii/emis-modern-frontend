<script setup lang="ts">
import {reactive, ref, watch} from 'vue';
import {
  ElAlert,
  ElButton,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElMessageBox,
  ElTable,
  ElTableColumn
} from 'element-plus';
import {EmisDrawer} from '@emis/ui-vue';
import {
  createMassCasualtyCoordination,
  deleteMassCasualtyCoordination,
  listMassCasualtyCoordinations,
  updateMassCasualtyCoordination,
  type MassCasualtyApiContext,
  type MassCasualtyCoordination
} from './mass-casualty-coordinations-api';

const props = defineProps<{
  modelValue: boolean;
  context: MassCasualtyApiContext;
  eventId: number;
  eventTitle?: string;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();

const rows = ref<MassCasualtyCoordination[]>([]);
const loading = ref(false);
const saving = ref(false);
const errorMessage = ref('');
const editingId = ref(0);
const form = reactive({
  participantTypeCodes: '',
  participantNames: '',
  existingIssues: '',
  improvementSuggestions: '',
  version: 0
});

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function coordinationFromRow(row: unknown) {
  return row as MassCasualtyCoordination;
}

function resetForm(row?: unknown) {
  const coordination = row ? coordinationFromRow(row) : undefined;
  form.participantTypeCodes = coordination?.participantTypeCodes?.join(',') || '';
  form.participantNames = coordination?.participantNames || '';
  form.existingIssues = coordination?.existingIssues || '';
  form.improvementSuggestions = coordination?.improvementSuggestions || '';
  form.version = coordination?.version || 0;
  editingId.value = coordination?.id || 0;
}

async function loadRows() {
  if (!props.modelValue || !props.eventId) return;
  loading.value = true;
  errorMessage.value = '';
  try {
    rows.value = await listMassCasualtyCoordinations(props.context, props.eventId);
  } catch (error) {
    rows.value = [];
    errorMessage.value = errorText(error, '群伤协调记录请求失败');
  } finally {
    loading.value = false;
  }
}

async function save() {
  if (saving.value) return;
  saving.value = true;
  errorMessage.value = '';
  const payload = {
    participantTypeCodes: form.participantTypeCodes.split(/[,，\s]+/).map(code => code.trim()).filter(Boolean),
    participantNames: form.participantNames,
    existingIssues: form.existingIssues,
    improvementSuggestions: form.improvementSuggestions,
    version: form.version
  };
  try {
    if (editingId.value) {
      await updateMassCasualtyCoordination(props.context, props.eventId, editingId.value, payload);
      ElMessage.success('协调记录已更新');
    } else {
      await createMassCasualtyCoordination(props.context, props.eventId, payload);
      ElMessage.success('协调记录已新增');
    }
    resetForm();
    await loadRows();
  } catch (error) {
    errorMessage.value = errorText(error, '协调记录保存失败');
  } finally {
    saving.value = false;
  }
}

async function remove(row: unknown) {
  const coordination = coordinationFromRow(row);
  try {
    await ElMessageBox.confirm('确认删除这条协调记录吗？', '删除确认', {type: 'warning'});
    await deleteMassCasualtyCoordination(props.context, props.eventId, coordination.id, coordination.version);
    ElMessage.success('协调记录已删除');
    if (editingId.value === coordination.id) resetForm();
    await loadRows();
  } catch (error) {
    if (error === 'cancel' || error === 'close') return;
    errorMessage.value = errorText(error, '协调记录删除失败');
  }
}

watch(() => [props.modelValue, props.eventId, props.context.projectId], () => {
  resetForm();
  void loadRows();
});
</script>

<template>
  <EmisDrawer :model-value="modelValue" :title="eventTitle ? `${eventTitle} 协调` : '事件协调'" size="760px" @update:model-value="emit('update:modelValue', $event)">
    <p class="coordination-note">参加人员类型、姓名、存在问题和改进意见至少填写一项。类型编码使用字母、数字和 `_.:-`。</p>
    <ElAlert v-if="errorMessage" type="error" :closable="false" :title="errorMessage" />
    <ElForm label-position="top" class="coordination-form">
      <ElFormItem label="参加人员类型编码"><ElInput v-model="form.participantTypeCodes" placeholder="多个编码用逗号分隔" /></ElFormItem>
      <ElFormItem label="参加人员姓名"><ElInput v-model="form.participantNames" maxlength="2000" /></ElFormItem>
      <ElFormItem label="存在问题"><ElInput v-model="form.existingIssues" type="textarea" :rows="3" maxlength="5000" /></ElFormItem>
      <ElFormItem label="改进意见"><ElInput v-model="form.improvementSuggestions" type="textarea" :rows="3" maxlength="5000" /></ElFormItem>
      <div class="coordination-actions">
        <ElButton @click="resetForm()">清空</ElButton>
        <ElButton type="primary" :loading="saving" @click="save">{{ editingId ? '保存修改' : '新增协调' }}</ElButton>
      </div>
    </ElForm>
    <div v-if="loading" class="coordination-state" role="status">正在加载协调记录</div>
    <ElTable v-else :data="rows" stripe border empty-text="暂无协调记录">
      <ElTableColumn label="参加类型" min-width="140">
        <template #default="{row}">{{ (row.participantTypeCodes || []).join('、') || '-' }}</template>
      </ElTableColumn>
      <ElTableColumn prop="participantNames" label="参加人员" min-width="140" show-overflow-tooltip />
      <ElTableColumn prop="existingIssues" label="存在问题" min-width="160" show-overflow-tooltip />
      <ElTableColumn prop="improvementSuggestions" label="改进意见" min-width="160" show-overflow-tooltip />
      <ElTableColumn label="操作" width="140" fixed="right">
        <template #default="{row}">
          <ElButton link type="primary" @click="resetForm(row)">编辑</ElButton>
          <ElButton link type="danger" @click="remove(row)">删除</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>
  </EmisDrawer>
</template>

<style scoped>
.coordination-note { margin: 0 0 12px; color: #64748b; font-size: 12px; }
.coordination-form { margin-bottom: 16px; }
.coordination-actions { display: flex; justify-content: flex-end; gap: 8px; margin-bottom: 8px; }
.coordination-state { display: grid; min-height: 120px; place-items: center; color: #64748b; }
</style>
