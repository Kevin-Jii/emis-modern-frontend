<script setup lang="ts">
import {computed, reactive, ref, watch} from 'vue';
import {ElAlert, ElButton, ElDatePicker, ElTable, ElTableColumn} from 'element-plus';
import {EmisDrawer, Pagination, type PaginationModel} from '@emis/ui-vue';
import {
  listMassCasualtyStatistics,
  type MassCasualtyApiContext,
  type MassCasualtyMember
} from './mass-casualty-members-api';

const props = defineProps<{
  modelValue: boolean;
  context: MassCasualtyApiContext;
  eventId?: number;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();

const rows = ref<MassCasualtyMember[]>([]);
const total = ref(0);
const loading = ref(false);
const errorMessage = ref('');
const filters = reactive({
  dateRange: ['', ''] as [string, string],
  pageNum: 1,
  pageSize: 20
});

const pageConfig = computed<PaginationModel>({
  get: () => ({total: total.value, currentPage: filters.pageNum, pageSize: filters.pageSize}),
  set: value => {
    filters.pageNum = value.currentPage ?? value.pageNum ?? 1;
    filters.pageSize = value.pageSize ?? filters.pageSize;
  }
});

async function loadStatistics() {
  if (!props.modelValue) return;
  loading.value = true;
  errorMessage.value = '';
  try {
    const result = await listMassCasualtyStatistics(props.context, {
      eventId: props.eventId,
      startDate: filters.dateRange[0] || undefined,
      endDate: filters.dateRange[1] || undefined,
      pageNum: filters.pageNum,
      pageSize: filters.pageSize
    });
    rows.value = result.rows;
    total.value = result.total;
  } catch (error) {
    rows.value = [];
    total.value = 0;
    errorMessage.value = error instanceof Error ? error.message : '群伤统计请求失败';
  } finally {
    loading.value = false;
  }
}

function query() {
  filters.pageNum = 1;
  void loadStatistics();
}

function updateDateRange(value: string | string[] | null) {
  filters.dateRange = Array.isArray(value) && value.length === 2 ? [value[0], value[1]] : ['', ''];
}

function updatePage(value: PaginationModel) {
  filters.pageNum = value.currentPage ?? value.pageNum ?? 1;
  filters.pageSize = value.pageSize ?? filters.pageSize;
  void loadStatistics();
}

watch(() => [props.modelValue, props.eventId, props.context.projectId], () => {
  filters.pageNum = 1;
  void loadStatistics();
});
</script>

<template>
  <EmisDrawer :model-value="modelValue" title="群伤统计" size="860px" @update:model-value="emit('update:modelValue', $event)">
    <form class="statistics-filters" @submit.prevent="query">
      <ElDatePicker
        :model-value="filters.dateRange"
        type="daterange"
        value-format="YYYY-MM-DD"
        range-separator="至"
        start-placeholder="开始日期"
        end-placeholder="结束日期"
        @update:model-value="updateDateRange"
      />
      <ElButton type="primary" native-type="submit">查询</ElButton>
    </form>
    <ElAlert v-if="errorMessage" type="error" :closable="false" :title="errorMessage" />
    <div v-if="loading" class="statistics-state" role="status">正在加载群伤统计</div>
    <ElTable v-else :data="rows" stripe border empty-text="暂无统计记录">
      <ElTableColumn prop="eventName" label="事件" min-width="120" />
      <ElTableColumn prop="patientName" label="姓名" min-width="90" />
      <ElTableColumn prop="visitCard" label="就诊卡号" min-width="110" />
      <ElTableColumn prop="triageLevelName" label="分级" min-width="80" />
      <ElTableColumn prop="departmentName" label="科室" min-width="100" />
      <ElTableColumn prop="principalName" label="负责人" min-width="90" />
      <ElTableColumn prop="triagedAt" label="分诊时间" min-width="150" />
    </ElTable>
    <footer class="statistics-pagination">
      <Pagination :model-value="pageConfig" :page-sizes="[20, 50, 100]" @update:model-value="updatePage" />
    </footer>
  </EmisDrawer>
</template>

<style scoped>
.statistics-filters { display: flex; gap: 8px; margin-bottom: 12px; }
.statistics-state { display: grid; min-height: 160px; place-items: center; color: #64748b; }
.statistics-pagination { display: flex; justify-content: flex-end; margin-top: 12px; }
</style>
