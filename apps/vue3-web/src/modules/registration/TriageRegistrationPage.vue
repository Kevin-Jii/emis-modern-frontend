<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {ElButton, ElDatePicker, ElInput, ElMessage, ElMessageBox, ElOption, ElSelect, ElTable, ElTableColumn} from 'element-plus';
import type {AuthUser} from '@emis/shared-store';
import RegistrationFormDrawer, {type RegistrationField} from './RegistrationFormDrawer.vue';
import RegistrationListFrame from './RegistrationListFrame.vue';
import {
  createRegistration,
  deleteRegistration,
  getRegistrationDictionaries,
  getEpidemiology,
  listRegistrations,
  optionLabel,
  optionValue,
  RegistrationApiError,
  saveEpidemiology as saveEpidemiologyRequest,
  updateRegistration,
  type RegistrationApiContext,
  type RegistrationOption
} from './registration-api';

export type TriageMode = 'fever' | 'infectious';
type Props = {projectId: string; apiBaseUrl: string; accessToken?: string; user?: AuthUser | null; mode: TriageMode};
type Row = Record<string, unknown>;

const props = defineProps<Props>();
const apiContext = computed<RegistrationApiContext>(() => ({apiBaseUrl: props.apiBaseUrl, projectId: props.projectId, accessToken: props.accessToken, user: props.user}));
const isFever = computed(() => props.mode === 'fever');
const title = computed(() => isFever.value ? '发热患者登记' : '传染病登记');
const description = computed(() => isFever.value ? '登记发热患者的症状、流行病学风险和分诊去向。' : '登记传染病预检信息和疑似感染风险。');
const filters = reactive({huanzhexm: '', starttime: '', endtime: '', fenzhenQx: '', visitType: ''});
const dictionaries = reactive<Record<string, RegistrationOption[]>>({});
const rows = ref<Row[]>([]);
const loading = ref(false);
const saving = ref(false);
const errorMessage = ref('');
const pageConfig = reactive({total: 0, currentPage: 1, pageSize: 20});
const drawer = ref(false);
const epidemiologyDrawer = ref(false);

const yesNo = [{infocode: '1', info: '有'}, {infocode: '0', info: '无'}];
const staticSex = [{infocode: '0', info: '男'}, {infocode: '1', info: '女'}];
const staticVisitTypes = [{infocode: '12', info: '首诊'}, {infocode: '13', info: '复诊'}];

function createForm() {
  return {
    registerId: '', ymQuBie: isFever.value ? '2' : '', patientName: '', patientIdentity: '', patientSexCod: '0', patientBirthday: '', patientAge: '', patientAgeUnit: '0', patientPhone: '', patientTemp: '', hzDizhi: '', hzHuji: '',
    breathTract: [] as string[], gastroTract: [] as string[], otherSymptoms: [] as string[], lctzQsttBz: '0', lxbxsYwjcglszzbl: '0', lxbxsJqywlsbljcs: '0', lxbxsJqywcgs: '0', lxbxsQjcs: '0', yscrbFlag: '0', visitType: isFever.value ? '12' : '', fromRiskArea: '0', fenzhenQx: isFever.value ? '1' : '', fenzhenQxQt: '', registerDate: new Date().toISOString().replace('T', ' ').slice(0, 19), precheckGh: props.user?.userName || '', precheckName: props.user?.empName || props.user?.userName || '', remark: ''
  };
}
const form = reactive<Record<string, unknown>>(createForm());
const epidemiology = reactive<Record<string, unknown>>({registerId: '', hzxm: '', tiwen: '', hzTel: '', hzDizhi: '', hzHuji: '', hzZgljs: '0', hzJwljs: '0', zgFrJcs: '0', grMqjcs: '0', jjxhz: '0', gtjhz: '0', xggzSpjg: '0', xggzYxgcry: '0', xggzJzry: '0', xggzBjjcry: '0', sqjcqry: '0', fyXgzz: '', hzQmxx: '', hzQmrq: '', ysQmxx: '', ysQmrq: ''});

const triageFields = computed<RegistrationField[]>(() => {
  const fields: RegistrationField[] = [
    {key: 'patientName', label: '患者姓名', required: true},
    {key: 'patientIdentity', label: '身份证号'},
    {key: 'patientSexCod', label: '性别', type: 'radio', options: dictionaries.CST_SEX_COD?.length ? dictionaries.CST_SEX_COD : staticSex},
    {key: 'patientBirthday', label: '出生日期', type: 'date'},
    {key: 'patientAge', label: '年龄', type: 'number'},
    {key: 'patientAgeUnit', label: '年龄单位', type: 'select', options: dictionaries.CST_AGE_COD},
    {key: 'patientPhone', label: '患者电话'},
    {key: 'patientTemp', label: '体温'}
  ];
  if (isFever.value) fields.push({key: 'hzDizhi', label: '现居住地址'}, {key: 'hzHuji', label: '户籍地址', span: 24});
  fields.push(
    {key: 'breathTract', label: '呼吸道症状', type: 'checkbox', required: true, options: dictionaries.CRB_PRECHECK_HXDZZ},
    {key: 'gastroTract', label: '胃肠道症状', type: 'checkbox', required: true, options: dictionaries.CRB_PRECHECK_CWDZZ},
    {key: 'otherSymptoms', label: '其他症状', type: 'checkbox', required: true, options: dictionaries.CRB_PRECHECK_QTZZ},
    {key: 'lctzQsttBz', label: '全身疼痛', type: 'radio', options: yesNo},
    {key: 'lxbxsYwjcglszzbl', label: '接触过类似病例症状', type: 'radio', options: yesNo},
    {key: 'lxbxsJqywlsbljcs', label: '近期类似病例接触史', type: 'radio', options: yesNo},
    {key: 'lxbxsJqywcgs', label: '近期出国（境）史', type: 'radio', options: yesNo},
    {key: 'lxbxsQjcs', label: '禽接触史', type: 'radio', options: yesNo},
    {key: 'yscrbFlag', label: '是否疑似传染病', type: 'radio', options: yesNo}
  );
  if (isFever.value) fields.push({key: 'visitType', label: '就诊类型', type: 'radio', required: true, options: staticVisitTypes}, {key: 'fromRiskArea', label: '来自疫情风险地区', type: 'radio', options: yesNo});
  fields.push(
    {key: 'fenzhenQx', label: '分诊去向', type: 'select', required: true, options: dictionaries.CRB_PRECHECK_FZQX},
    {key: 'fenzhenQxQt', label: '其他诊室'},
    {key: 'registerDate', label: '预检日期', type: 'datetime', required: true},
    {key: 'precheckGh', label: '预检人员工号', required: true},
    {key: 'precheckName', label: '预检人员姓名', readonly: true},
    {key: 'remark', label: '备注', type: 'textarea', span: 24}
  );
  return fields;
});

const epidemiologyFields: RegistrationField[] = [
  {key: 'hzxm', label: '患者姓名', readonly: true}, {key: 'tiwen', label: '体温'}, {key: 'hzTel', label: '联系电话'}, {key: 'hzDizhi', label: '现居住地址', span: 24}, {key: 'hzHuji', label: '户籍地址', span: 24},
  {key: 'hzZgljs', label: '中高风险地区旅居史', type: 'radio', options: yesNo}, {key: 'hzJwljs', label: '境外旅居史', type: 'radio', options: yesNo}, {key: 'zgFrJcs', label: '中高风险地区接触史', type: 'radio', options: yesNo}, {key: 'grMqjcs', label: '感染密切接触史', type: 'radio', options: yesNo},
  {key: 'jjxhz', label: '聚集性患者', type: 'radio', options: yesNo}, {key: 'gtjhz', label: '共同居住患者', type: 'radio', options: yesNo}, {key: 'xggzSpjg', label: '冷链/海鲜/肉类相关从业', type: 'radio', options: yesNo}, {key: 'xggzYxgcry', label: '集中医学观察场所从业', type: 'radio', options: yesNo},
  {key: 'xggzJzry', label: '医疗救治相关人员', type: 'radio', options: yesNo}, {key: 'xggzBjjcry', label: '边境港口码头接触人员', type: 'radio', options: yesNo}, {key: 'sqjcqry', label: '社区健康监测人员', type: 'radio', options: yesNo},
  {key: 'fyXgzz', label: '14 天内相关症状', type: 'textarea', span: 24}, {key: 'hzQmxx', label: '患者签名'}, {key: 'hzQmrq', label: '患者签名日期', type: 'date'}, {key: 'ysQmxx', label: '医护签名'}, {key: 'ysQmrq', label: '医护签名日期', type: 'date'}
];

async function loadDictionaries() {
  try {
    Object.assign(dictionaries, await getRegistrationDictionaries(apiContext.value, 'CRB_PRECHECK_HXDZZ,CRB_PRECHECK_CWDZZ,CRB_PRECHECK_QTZZ,CRB_PRECHECK_FZQX,CST_SEX_COD,CST_AGE_COD'));
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '预检字典请求失败';
  }
}

async function loadData() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const result = await listRegistrations(apiContext.value, isFever.value ? 'fever-patients' : 'infectious-diseases', {
      patientName: filters.huanzhexm,
      startDate: filters.starttime,
      endDate: filters.endtime,
      triageDestination: filters.fenzhenQx,
      visitType: isFever.value ? filters.visitType : undefined,
      pageNum: pageConfig.currentPage,
      pageSize: pageConfig.pageSize
    });
    rows.value = result.rows;
    pageConfig.total = result.total;
  } catch (error) {
    rows.value = [];
    pageConfig.total = 0;
    errorMessage.value = error instanceof Error ? error.message : `${title.value}请求失败`;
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
function split(value: unknown) { return String(value ?? '').split(',').filter(Boolean); }
function openForm(row?: Row) {
  Object.assign(form, createForm(), row || {}, {
    breathTract: split(row?.lctzHxdZz),
    gastroTract: split(row?.lctzWcdZz),
    otherSymptoms: split(row?.lctzQtzzBm),
    ymQuBie: isFever.value ? '2' : row?.ymQuBie || ''
  });
  drawer.value = true;
}
async function save() {
  saving.value = true;
  try {
    const {breathTract, gastroTract, otherSymptoms, ...rest} = form;
    const payload = {...rest, lctzHxdZz: (breathTract as string[]).join(','), lctzWcdZz: (gastroTract as string[]).join(','), lctzQtzzBm: (otherSymptoms as string[]).join(','), ...(isFever.value ? {ymQuBie: '2'} : {})};
    const resource = isFever.value ? 'fever-patients' : 'infectious-diseases';
    const id = Number(form.registerId);
    if (id > 0) await updateRegistration(apiContext.value, resource, id, payload);
    else await createRegistration(apiContext.value, resource, payload);
    drawer.value = false;
    ElMessage.success(id > 0 ? `${title.value}已更新` : `${title.value}已新增`);
    await loadData();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : `${title.value}保存失败`;
  } finally {
    saving.value = false;
  }
}
async function remove(row: Row) {
  try {
    await ElMessageBox.confirm('删除后无法恢复，确认删除这条登记吗？', '删除确认', {type: 'warning'});
    await deleteRegistration(apiContext.value, isFever.value ? 'fever-patients' : 'infectious-diseases', Number(row.registerId));
    ElMessage.success('登记已删除');
    await loadData();
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') errorMessage.value = error instanceof Error ? error.message : '登记删除失败';
  }
}

async function openEpidemiology(row: Row) {
  Object.assign(epidemiology, {registerId: row.registerId, hzxm: row.patientName || ''});
  try {
    Object.assign(epidemiology, await getEpidemiology(apiContext.value, Number(row.registerId)));
  } catch (error) {
    if (!(error instanceof RegistrationApiError && error.status === 404)) errorMessage.value = error instanceof Error ? error.message : '流行病学信息请求失败';
  }
  epidemiologyDrawer.value = true;
}
async function saveEpidemiology() {
  saving.value = true;
  try {
    await saveEpidemiologyRequest(apiContext.value, Number(epidemiology.registerId), epidemiology);
    epidemiologyDrawer.value = false;
    ElMessage.success('流行病学登记已保存');
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '流行病学登记保存失败';
  } finally {
    saving.value = false;
  }
}
function label(options: RegistrationOption[] | undefined, value: unknown) {
  const item = (options || []).find(option => optionValue(option) === String(value));
  return item ? optionLabel(item) : String(value ?? '-');
}
onMounted(() => { void Promise.all([loadDictionaries(), loadData()]); });
</script>

<template>
  <RegistrationListFrame
    :title="title"
    :description="description"
    :loading="loading"
    :error-message="errorMessage"
    :page-config="pageConfig"
    @update:page-config="updatePage"
  >
    <template #filters>
      <ElDatePicker v-model="filters.starttime" type="date" value-format="YYYY-MM-DD" placeholder="开始日期" />
      <ElDatePicker v-model="filters.endtime" type="date" value-format="YYYY-MM-DD" placeholder="结束日期" />
      <ElInput v-model="filters.huanzhexm" placeholder="患者姓名" clearable @keyup.enter="query" />
      <ElSelect v-model="filters.fenzhenQx" placeholder="分诊去向" clearable>
        <ElOption v-for="option in dictionaries.CRB_PRECHECK_FZQX || []" :key="String(option.infocode)" :label="optionLabel(option)" :value="optionValue(option)" />
      </ElSelect>
      <ElSelect v-if="isFever" v-model="filters.visitType" placeholder="就诊类型" clearable>
        <ElOption v-for="option in staticVisitTypes" :key="String(option.infocode)" :label="optionLabel(option)" :value="optionValue(option)" />
      </ElSelect>
      <ElButton type="primary" @click="query">查询</ElButton>
      <ElButton type="primary" plain @click="openForm()">新增登记</ElButton>
    </template>

    <ElTable :data="rows" border stripe row-key="registerId" :empty-text="`暂无${title}`">
      <ElTableColumn type="index" label="#" width="52" />
      <ElTableColumn prop="patientName" label="患者姓名" min-width="100" />
      <ElTableColumn prop="xingbiemc" label="性别" width="68" />
      <ElTableColumn prop="age" label="年龄" width="68" />
      <ElTableColumn label="体温" width="76"><template #default="{row}">{{ row.patientTemp ? `${row.patientTemp}℃` : '-' }}</template></ElTableColumn>
      <ElTableColumn prop="hxdzzmc" label="呼吸道症状" min-width="120" show-overflow-tooltip />
      <ElTableColumn prop="wcdzzmc" label="胃肠道症状" min-width="120" show-overflow-tooltip />
      <ElTableColumn prop="qtzzmc" label="其他症状" min-width="120" show-overflow-tooltip />
      <ElTableColumn label="疑似传染病" width="100"><template #default="{row}">{{ row.yscrbFlag === '1' ? '是' : '否' }}</template></ElTableColumn>
      <ElTableColumn label="分诊去向" min-width="110"><template #default="{row}">{{ label(dictionaries.CRB_PRECHECK_FZQX, row.fenzhenQxmc || row.fenzhenQx) }}</template></ElTableColumn>
      <ElTableColumn prop="registerDate" label="预检日期" min-width="140" />
      <ElTableColumn prop="precheckName" label="预检人员" min-width="100" />
      <ElTableColumn prop="remark" label="备注" min-width="130" show-overflow-tooltip />
      <ElTableColumn label="操作" fixed="right" :width="isFever ? 230 : 130"><template #default="{row}"><ElButton link type="primary" @click="openForm(row)">编辑</ElButton><ElButton v-if="isFever" link type="primary" @click="openEpidemiology(row)">流调登记</ElButton><ElButton link type="danger" @click="remove(row)">删除</ElButton></template></ElTableColumn>
    </ElTable>
  </RegistrationListFrame>

  <RegistrationFormDrawer v-model="drawer" :title="title" :model="form" :fields="triageFields" :saving="saving" @submit="save" />
  <RegistrationFormDrawer v-if="isFever" v-model="epidemiologyDrawer" title="流行病学登记" :model="epidemiology" :fields="epidemiologyFields" :saving="saving" @submit="saveEpidemiology" />
</template>
