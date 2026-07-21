<script setup lang="ts">
import {ref, watch} from 'vue';
import {EmisDialog} from '@emis/ui-vue';
import {ElButton, ElInput, ElRadio, ElTable, ElTableColumn, vLoading} from 'element-plus';
import {
  listPreTriageMassCasualtyEvents,
  type PreTriageApiContext,
  type PreTriageMassCasualtyEvent
} from '../pre-triage-api';

type Props = {modelValue: boolean; context: PreTriageApiContext; selectedId: string};
const props = defineProps<Props>();
const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  confirm: [value: string];
}>();

const condition = ref('');
const rows = ref<PreTriageMassCasualtyEvent[]>([]);
const selectedId = ref('');
const loading = ref(false);
const errorMessage = ref('');

// 请求当前项目中真实存在的群伤事件，并保留原有单选结果。
async function loadEvents() {
  loading.value = true;
  errorMessage.value = '';
  try {
    rows.value = await listPreTriageMassCasualtyEvents(props.context, condition.value);
  } catch (error) {
    rows.value = [];
    errorMessage.value = error instanceof Error ? error.message : '群伤事件列表请求失败';
  } finally {
    loading.value = false;
  }
}

// 打开弹窗时回显已关联事件并刷新真实事件列表。
watch(() => props.modelValue, visible => {
  if (!visible) return;
  selectedId.value = props.selectedId;
  void loadEvents();
});

// 关闭群伤事件选择弹窗，不改变登记表单。
function closeDialog() {
  emit('update:modelValue', false);
}

// 点击表格行时切换为该群伤事件，保持旧页面只允许单选的行为。
function selectRow(row: PreTriageMassCasualtyEvent) {
  selectedId.value = String(row.id);
}

// 回写选中的群伤事件 ID；未选择时允许清空旧关联。
function confirmSelection() {
  emit('confirm', selectedId.value);
  closeDialog();
}
</script>

<template>
  <EmisDialog :model-value="modelValue" title="群伤事件" width="860px" :close-on-click-modal="false" @update:model-value="emit('update:modelValue', $event)">
    <div class="event-toolbar">
      <ElInput v-model="condition" clearable placeholder="事件类型、地点或内容" @keyup.enter="loadEvents" />
      <ElButton type="primary" :loading="loading" @click="loadEvents">搜索</ElButton>
    </div>
    <p v-if="errorMessage" class="event-error">{{ errorMessage }}</p>
    <ElTable :data="rows" border size="small" height="330" v-loading="loading" empty-text="暂无群伤事件" @row-click="selectRow">
      <ElTableColumn width="48" align="center">
        <template #default="{row}"><ElRadio :model-value="selectedId" :value="String(row.id)" @change="selectedId = String(row.id)"><span /></ElRadio></template>
      </ElTableColumn>
      <ElTableColumn prop="occurredAt" label="时间" width="155" />
      <ElTableColumn prop="location" label="地点" min-width="130" show-overflow-tooltip />
      <ElTableColumn prop="eventTypeCode" label="事件类型" width="120" />
      <ElTableColumn prop="content" label="事件内容" min-width="190" show-overflow-tooltip />
      <ElTableColumn prop="peopleCount" label="人数" width="70" align="center" />
    </ElTable>
    <template #footer>
      <ElButton size="small" @click="closeDialog">取消</ElButton>
      <ElButton size="small" type="primary" @click="confirmSelection">确定</ElButton>
    </template>
  </EmisDialog>
</template>

<style scoped>
.event-toolbar { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; margin-bottom: 10px; }
.event-error { margin: 0 0 8px; color: #f56c6c; font-size: 12px; }
:deep(.el-radio) { height: 24px; margin-right: 0; }
</style>
