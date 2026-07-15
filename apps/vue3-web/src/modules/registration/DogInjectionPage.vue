<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {ElButton, ElDatePicker, ElInput, ElTable, ElTableColumn} from 'element-plus';
import type {AuthUser} from '@emis/shared-store';
import RegistrationListFrame from './RegistrationListFrame.vue';
import {listDogVaccinations, type RegistrationApiContext} from './registration-api';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null};
type InjectionRow = Record<string, unknown>;

const props = defineProps<Props>();
const apiContext = computed<RegistrationApiContext>(() => ({apiBaseUrl: props.apiBaseUrl, projectId: props.projectId, accessToken: props.accessToken, user: props.user}));
const filters = reactive({starttime: '', endtime: '', huanzhexm: '', yimiaoph: ''});
const rows = ref<InjectionRow[]>([]);
const loading = ref(false);
const errorMessage = ref('');
const pageConfig = reactive({total: 0, currentPage: 1, pageSize: 20});

async function loadData() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const result = await listDogVaccinations(apiContext.value, {
      startDate: filters.starttime,
      endDate: filters.endtime,
      patientName: filters.huanzhexm,
      vaccineBatchNumber: filters.yimiaoph,
      pageNum: pageConfig.currentPage,
      pageSize: pageConfig.pageSize
    });
    rows.value = result.rows;
    pageConfig.total = result.total;
  } catch (error) {
    rows.value = [];
    pageConfig.total = 0;
    errorMessage.value = error instanceof Error ? error.message : '犬伤注射记录请求失败';
  } finally {
    loading.value = false;
  }
}

function query() {
  pageConfig.currentPage = 1;
  void loadData();
}

function updatePage(value: {currentPage?: number; pageNum?: number; pageSize: number}) {
  pageConfig.currentPage = value.currentPage ?? value.pageNum ?? 1;
  pageConfig.pageSize = value.pageSize;
  void loadData();
}

onMounted(loadData);
</script>

<template>
  <RegistrationListFrame
    title="犬伤注射登记"
    description="查询犬伤患者的疫苗、免疫蛋白和血清注射记录。"
    :loading="loading"
    :error-message="errorMessage"
    :page-config="pageConfig"
    @update:page-config="updatePage"
  >
    <template #filters>
      <ElDatePicker v-model="filters.starttime" type="date" value-format="YYYY-MM-DD" placeholder="开始日期" />
      <ElDatePicker v-model="filters.endtime" type="date" value-format="YYYY-MM-DD" placeholder="结束日期" />
      <ElInput v-model="filters.huanzhexm" placeholder="患者姓名" clearable @keyup.enter="query" />
      <ElInput v-model="filters.yimiaoph" placeholder="疫苗批号" clearable @keyup.enter="query" />
      <ElButton type="primary" @click="query">查询</ElButton>
    </template>

    <ElTable :data="rows" border stripe row-key="id" empty-text="暂无犬伤注射记录">
      <ElTableColumn prop="nurseDate" label="日期" min-width="128" />
      <ElTableColumn label="疫苗类型" min-width="110">
        <template #default="{row}">{{ ({'1': '疫苗', '2': '免疫蛋白', '3': '血清'} as Record<string, string>)[String(row.vaccineType)] || row.vaccineType || '-' }}</template>
      </ElTableColumn>
      <ElTableColumn prop="patientName" label="患者姓名" min-width="100" show-overflow-tooltip />
      <ElTableColumn prop="xingbiemc" label="性别" width="68" />
      <ElTableColumn prop="zhiyemc" label="职业" min-width="100" show-overflow-tooltip />
      <ElTableColumn prop="patientPhone" label="联系电话" min-width="120" />
      <ElTableColumn prop="vaccineBatchNum" label="接种疫苗批号" min-width="150" show-overflow-tooltip />
      <ElTableColumn prop="nurseName" label="注射护士" min-width="100" />
    </ElTable>
  </RegistrationListFrame>
</template>
