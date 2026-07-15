<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {ElButton, ElDatePicker, ElInput, ElMessage, ElMessageBox, ElOption, ElSelect, ElTable, ElTableColumn} from 'element-plus';
import type {AuthUser} from '@emis/shared-store';
import RegistrationFormDrawer, {type RegistrationField} from './RegistrationFormDrawer.vue';
import RegistrationListFrame from './RegistrationListFrame.vue';
import {
  createRegistration,
  deleteRegistration,
  getSingleRegistrationDictionary,
  listRegistrations,
  optionLabel,
  optionValue,
  updateRegistration,
  type RegistrationApiContext,
  type RegistrationOption
} from './registration-api';

type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null};
type Row = Record<string, unknown>;

const props = defineProps<Props>();
const apiContext = computed<RegistrationApiContext>(() => ({apiBaseUrl: props.apiBaseUrl, projectId: props.projectId, accessToken: props.accessToken, user: props.user}));
const filters = reactive({condition: '', startdate: '', enddate: '', cstHzqx: ''});
const outcomeOptions = ref<RegistrationOption[]>([]);
const rows = ref<Row[]>([]);
const loading = ref(false);
const saving = ref(false);
const errorMessage = ref('');
const pageConfig = reactive({total: 0, currentPage: 1, pageSize: 20});
const drawer = ref(false);

const emptyForm = () => ({
  ptEmgSeq: '', vstCard: '', bingrenid: '', djDate: new Date().toISOString().replace('T', ' ').slice(0, 19), cstNam: '', cstSex: '0',
  cstBrithday: '', cstAge: '', cstAgeUnit: '0', cstPhone: '', cstSfzh: '', cstAddress: '', cstTemp: '', cstMaibo: '',
  cstHxpv: '', cstSsy: '', cstSzy: '', cstXy: '', cstZz: '', cstHzqx: '', cstRemark: ''
});
const form = reactive<Record<string, unknown>>(emptyForm());
const formFields = computed<RegistrationField[]>(() => [
  {key: 'djDate', label: '登记时间', type: 'datetime'},
  {key: 'cstNam', label: '患者姓名', required: true},
  {key: 'vstCard', label: '就诊卡号'},
  {key: 'cstSex', label: '性别', type: 'radio', options: [{infocode: '0', info: '男'}, {infocode: '1', info: '女'}]},
  {key: 'cstBrithday', label: '出生日期', type: 'date'},
  {key: 'cstAge', label: '年龄', type: 'number'},
  {key: 'cstAgeUnit', label: '年龄单位', type: 'select', options: [{infocode: '0', info: '岁'}, {infocode: '1', info: '月'}, {infocode: '2', info: '天'}]},
  {key: 'cstPhone', label: '联系方式'},
  {key: 'cstSfzh', label: '身份证号'},
  {key: 'cstAddress', label: '联系地址', span: 24},
  {key: 'cstTemp', label: '体温'},
  {key: 'cstMaibo', label: '心率/脉搏'},
  {key: 'cstHxpv', label: '呼吸频率'},
  {key: 'cstSsy', label: '收缩压'},
  {key: 'cstSzy', label: '舒张压'},
  {key: 'cstXy', label: '血氧饱和度'},
  {key: 'cstZz', label: '症状', type: 'textarea', span: 24},
  {key: 'cstHzqx', label: '病人去向', type: 'radio', options: outcomeOptions.value},
  {key: 'cstRemark', label: '备注', type: 'textarea', span: 24}
]);

async function loadDictionary() {
  try {
    outcomeOptions.value = await getSingleRegistrationDictionary(apiContext.value, 'PTHZDJ_BRQX');
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '病人去向字典请求失败';
  }
}

async function loadData() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const result = await listRegistrations(apiContext.value, 'general-patients', {
      condition: filters.condition,
      startDate: filters.startdate,
      endDate: filters.enddate,
      triageDestination: filters.cstHzqx,
      pageNum: pageConfig.currentPage,
      pageSize: pageConfig.pageSize
    });
    rows.value = result.rows;
    pageConfig.total = result.total;
  } catch (error) {
    rows.value = [];
    pageConfig.total = 0;
    errorMessage.value = error instanceof Error ? error.message : '普通患者登记请求失败';
  } finally {
    loading.value = false;
  }
}

function query() { pageConfig.currentPage = 1; void loadData(); }
function updatePage(value: {currentPage?: number; pageNum?: number; pageSize: number}) {
  pageConfig.currentPage = value.currentPage ?? value.pageNum ?? 1;
  pageConfig.pageSize = value.pageSize;
  void loadData();
}
function openForm(row?: Row) {
  Object.assign(form, emptyForm(), row || {});
  drawer.value = true;
}
async function save() {
  saving.value = true;
  try {
    const id = Number(form.ptEmgSeq);
    if (id > 0) await updateRegistration(apiContext.value, 'general-patients', id, form);
    else await createRegistration(apiContext.value, 'general-patients', form);
    drawer.value = false;
    ElMessage.success(id > 0 ? '患者登记已更新' : '患者登记已新增');
    await loadData();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '普通患者登记保存失败';
  } finally {
    saving.value = false;
  }
}
async function remove(row: Row) {
  try {
    await ElMessageBox.confirm('删除后无法恢复，确认删除这条患者登记吗？', '删除确认', {type: 'warning'});
    await deleteRegistration(apiContext.value, 'general-patients', Number(row.ptEmgSeq));
    ElMessage.success('患者登记已删除');
    await loadData();
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') errorMessage.value = error instanceof Error ? error.message : '普通患者登记删除失败';
  }
}
function outcome(value: unknown) {
  const item = outcomeOptions.value.find(option => String(option.infocode ?? option.value) === String(value));
  return item ? optionLabel(item) : String(value ?? '-');
}
onMounted(() => { void Promise.all([loadDictionary(), loadData()]); });
</script>

<template>
  <RegistrationListFrame
    title="普通患者登记"
    description="登记普通急诊患者的基本信息、生命体征和病人去向。"
    :loading="loading"
    :error-message="errorMessage"
    :page-config="pageConfig"
    @update:page-config="updatePage"
  >
    <template #filters>
      <ElInput v-model="filters.condition" class="toolbar-wide" placeholder="患者姓名/就诊卡号" clearable @keyup.enter="query" />
      <ElDatePicker v-model="filters.startdate" type="date" value-format="YYYY-MM-DD" placeholder="开始日期" />
      <ElDatePicker v-model="filters.enddate" type="date" value-format="YYYY-MM-DD" placeholder="结束日期" />
      <ElSelect v-model="filters.cstHzqx" placeholder="病人去向" clearable>
            <ElOption v-for="option in outcomeOptions" :key="String(option.infocode ?? option.value)" :label="optionLabel(option)" :value="optionValue(option)" />
      </ElSelect>
      <ElButton type="primary" @click="query">查询</ElButton>
      <ElButton type="primary" plain @click="openForm()">新增登记</ElButton>
    </template>

    <ElTable :data="rows" border stripe row-key="ptEmgSeq" empty-text="暂无普通患者登记">
      <ElTableColumn type="index" label="#" width="52" />
      <ElTableColumn prop="djDate" label="登记时间" min-width="140" />
      <ElTableColumn prop="cstNam" label="患者姓名" min-width="100" />
      <ElTableColumn prop="vstCard" label="就诊卡号" min-width="110" />
      <ElTableColumn label="性别" width="68"><template #default="{row}">{{ row.cstSex === '0' ? '男' : row.cstSex === '1' ? '女' : '-' }}</template></ElTableColumn>
      <ElTableColumn prop="cstBrithday" label="出生日期" min-width="112" />
      <ElTableColumn label="年龄" width="76"><template #default="{row}">{{ row.cstAge ? `${row.cstAge} ${({'0': '岁', '1': '月', '2': '天'} as Record<string, string>)[String(row.cstAgeUnit)] || ''}` : '-' }}</template></ElTableColumn>
      <ElTableColumn label="体温" width="76"><template #default="{row}">{{ row.cstTemp ? `${row.cstTemp} ℃` : '-' }}</template></ElTableColumn>
      <ElTableColumn label="脉搏" width="82"><template #default="{row}">{{ row.cstMaibo ? `${row.cstMaibo} 次/分` : '-' }}</template></ElTableColumn>
      <ElTableColumn label="血压" width="90"><template #default="{row}">{{ row.cstSsy || row.cstSzy ? `${row.cstSsy || ''}/${row.cstSzy || ''}` : '-' }}</template></ElTableColumn>
      <ElTableColumn label="血氧" width="72"><template #default="{row}">{{ row.cstXy ? `${row.cstXy}%` : '-' }}</template></ElTableColumn>
      <ElTableColumn prop="cstZz" label="症状" min-width="150" show-overflow-tooltip />
      <ElTableColumn label="病人去向" min-width="100"><template #default="{row}">{{ outcome(row.cstHzqx) }}</template></ElTableColumn>
      <ElTableColumn prop="cstRemark" label="备注" min-width="130" show-overflow-tooltip />
      <ElTableColumn label="操作" fixed="right" width="120"><template #default="{row}"><ElButton link type="primary" @click="openForm(row)">编辑</ElButton><ElButton link type="danger" @click="remove(row)">删除</ElButton></template></ElTableColumn>
    </ElTable>
  </RegistrationListFrame>
  <RegistrationFormDrawer v-model="drawer" title="普通患者登记" :model="form" :fields="formFields" :saving="saving" @submit="save" />
</template>
