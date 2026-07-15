<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {ElButton, ElDatePicker, ElInput, ElMessage, ElMessageBox, ElSelect, ElOption, ElTable, ElTableColumn} from 'element-plus';
import type {AuthUser} from '@emis/shared-store';
import RegistrationFormDrawer, {type RegistrationField} from './RegistrationFormDrawer.vue';
import RegistrationListFrame from './RegistrationListFrame.vue';
import {
  createDogVaccination,
  createRegistration,
  deleteRegistration,
  getRegistrationDictionaries,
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
const filters = reactive({condition: '', time: [] as string[], cureCount: ''});
const dictionaries = reactive<Record<string, RegistrationOption[]>>({});
const rows = ref<Row[]>([]);
const loading = ref(false);
const saving = ref(false);
const errorMessage = ref('');
const pageConfig = reactive({total: 0, currentPage: 1, pageSize: 20});
const dogDrawer = ref(false);
const vaccineDrawer = ref(false);

const emptyDog = () => ({
  hurtId: '', workDate: new Date().toISOString().slice(0, 10), patientAddress: '', patientName: '', patientPhone: '',
  patientCardnum: '', hurtDate: '', sexCode: '0', hurtSite: '', birthDate: '', hurtAnimalCode: '1', hurtAnimalOther: '',
  age: '', ageUnitCode: '0', hurtLocation: '', professionCode: '', hurtNum: '1', hurtGrade: '1', hurtDispose: '1',
  vaccineFlag: '0', iggFlag: '0', antiserumFlag: '0', workerName: props.user?.empName || props.user?.userName || '', cureCount: '1', remark: ''
});
const dogForm = reactive<Record<string, unknown>>(emptyDog());
const emptyVaccine = () => ({animalHurtId: '', nurseDate: new Date().toISOString().slice(0, 10), patientName: '', vaccineType: '1', vaccineBatchNum: '', nurseName: ''});
const vaccineForm = reactive<Record<string, unknown>>(emptyVaccine());

const dogFields = computed<RegistrationField[]>(() => [
  {key: 'workDate', label: '登记日期', type: 'date', required: true},
  {key: 'patientName', label: '患者姓名', required: true},
  {key: 'patientCardnum', label: '身份证号', required: true},
  {key: 'sexCode', label: '性别', type: 'radio', options: dictionaries.CST_SEX_COD},
  {key: 'birthDate', label: '出生日期', type: 'date'},
  {key: 'age', label: '年龄', type: 'number'},
  {key: 'ageUnitCode', label: '年龄单位', type: 'select', options: dictionaries.CST_AGE_COD},
  {key: 'patientPhone', label: '联系电话'},
  {key: 'patientAddress', label: '联系地址', span: 24},
  {key: 'hurtDate', label: '被伤日期', type: 'date', required: true},
  {key: 'hurtSite', label: '被伤地点'},
  {key: 'hurtAnimalCode', label: '伤人动物', type: 'select', options: dictionaries.CST_HURT_ANIMAL},
  {key: 'hurtAnimalOther', label: '其他动物'},
  {key: 'hurtLocation', label: '伤口部位', type: 'select', options: dictionaries.QSMZDZ_SKBW_COD},
  {key: 'professionCode', label: '职业', type: 'select', options: dictionaries.CST_PROFESSION_CODE},
  {key: 'hurtNum', label: '伤口数目', type: 'select', options: dictionaries.CST_HURT_NUM},
  {key: 'hurtGrade', label: '暴露等级', type: 'select', options: dictionaries.CST_HURT_GRADE},
  {key: 'hurtDispose', label: '伤口处理', type: 'select', options: dictionaries.CST_HURT_DISPOSE},
  {key: 'cureCount', label: '治疗次数', type: 'select', options: dictionaries.QSMZDZ_ZLCS_COD},
  {key: 'vaccineFlag', label: '疫苗处置', type: 'radio', options: [{infocode: '1', info: '是'}, {infocode: '0', info: '否'}]},
  {key: 'iggFlag', label: '免疫球蛋白', type: 'radio', options: [{infocode: '1', info: '是'}, {infocode: '0', info: '否'}]},
  {key: 'antiserumFlag', label: '抗血清', type: 'radio', options: [{infocode: '1', info: '是'}, {infocode: '0', info: '否'}]},
  {key: 'workerName', label: '登记人', readonly: true},
  {key: 'remark', label: '备注', type: 'textarea', span: 24}
]);
const vaccineFields: RegistrationField[] = [
  {key: 'nurseDate', label: '注射日期', type: 'date', required: true},
  {key: 'patientName', label: '患者姓名', readonly: true},
  {key: 'vaccineType', label: '注射类型', type: 'select', required: true, options: [{infocode: '1', info: '疫苗'}, {infocode: '2', info: '免疫蛋白'}, {infocode: '3', info: '血清'}]},
  {key: 'vaccineBatchNum', label: '疫苗批号', required: true},
  {key: 'nurseName', label: '注射护士签名', required: true}
];

async function loadDictionaries() {
  try {
    Object.assign(dictionaries, await getRegistrationDictionaries(apiContext.value, 'CST_SEX_COD,CST_AGE_COD,CST_PROFESSION_CODE,CST_HURT_ANIMAL,CST_HURT_GRADE,CST_HURT_NUM,CST_HURT_DISPOSE,QSMZDZ_SKBW_COD,QSMZDZ_ZLCS_COD'));
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '犬伤字典请求失败';
  }
}

async function loadData() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const result = await listRegistrations(apiContext.value, 'dog-injuries', {
      condition: filters.condition,
      startDate: filters.time[0],
      endDate: filters.time[1],
      treatmentCount: filters.cureCount,
      pageNum: pageConfig.currentPage,
      pageSize: pageConfig.pageSize
    });
    rows.value = result.rows;
    pageConfig.total = result.total;
  } catch (error) {
    rows.value = [];
    pageConfig.total = 0;
    errorMessage.value = error instanceof Error ? error.message : '犬伤门诊记录请求失败';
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

function openDogForm(row?: Row) {
  Object.assign(dogForm, emptyDog(), row || {});
  dogDrawer.value = true;
}

async function saveDog() {
  saving.value = true;
  try {
    const id = Number(dogForm.hurtId);
    if (id > 0) await updateRegistration(apiContext.value, 'dog-injuries', id, dogForm);
    else await createRegistration(apiContext.value, 'dog-injuries', dogForm);
    dogDrawer.value = false;
    ElMessage.success(id > 0 ? '犬伤登记已更新' : '犬伤登记已新增');
    await loadData();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '犬伤登记保存失败';
  } finally {
    saving.value = false;
  }
}

async function remove(row: Row) {
  try {
    await ElMessageBox.confirm('删除后无法恢复，确认删除这条犬伤登记吗？', '删除确认', {type: 'warning'});
    await deleteRegistration(apiContext.value, 'dog-injuries', Number(row.hurtId));
    ElMessage.success('犬伤登记已删除');
    await loadData();
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') errorMessage.value = error instanceof Error ? error.message : '犬伤登记删除失败';
  }
}

function openVaccine(row: Row) {
  Object.assign(vaccineForm, emptyVaccine(), {animalHurtId: row.hurtId, patientName: row.patientName});
  vaccineDrawer.value = true;
}

async function saveVaccine() {
  saving.value = true;
  try {
    await createDogVaccination(apiContext.value, Number(vaccineForm.animalHurtId), vaccineForm);
    vaccineDrawer.value = false;
    ElMessage.success('注射记录已保存');
    await loadData();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '注射记录保存失败';
  } finally {
    saving.value = false;
  }
}

onMounted(() => { void Promise.all([loadDictionaries(), loadData()]); });
</script>

<template>
  <RegistrationListFrame
    title="犬伤门诊登记"
    description="登记犬伤暴露信息、处置措施与后续疫苗注射记录。"
    :loading="loading"
    :error-message="errorMessage"
    :page-config="pageConfig"
    @update:page-config="updatePage"
  >
    <template #filters>
      <ElInput v-model="filters.condition" class="toolbar-wide" placeholder="姓名、身份证号、动物种类" clearable @keyup.enter="query" />
      <ElDatePicker v-model="filters.time" type="daterange" value-format="YYYY-MM-DD" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" />
      <ElSelect v-model="filters.cureCount" placeholder="治疗次数" clearable>
        <ElOption v-for="option in dictionaries.QSMZDZ_ZLCS_COD || []" :key="String(option.infocode)" :label="optionLabel(option)" :value="optionValue(option)" />
      </ElSelect>
      <ElButton type="primary" @click="query">查询</ElButton>
      <ElButton type="primary" plain @click="openDogForm()">新增登记</ElButton>
    </template>

    <ElTable :data="rows" border stripe row-key="hurtId" empty-text="暂无犬伤门诊记录">
      <ElTableColumn prop="workDate" label="日期" min-width="112" />
      <ElTableColumn prop="patientName" label="姓名" min-width="92" />
      <ElTableColumn prop="xingbiemc" label="性别" width="64" />
      <ElTableColumn prop="patientCardnum" label="身份证号" min-width="168" show-overflow-tooltip />
      <ElTableColumn prop="zhiyemc" label="职业" min-width="100" />
      <ElTableColumn prop="patientAddress" label="地址" min-width="150" show-overflow-tooltip />
      <ElTableColumn prop="patientPhone" label="联系电话" min-width="120" />
      <ElTableColumn prop="hurtDate" label="被伤日期" min-width="112" />
      <ElTableColumn prop="hurtSite" label="被伤地点" min-width="120" show-overflow-tooltip />
      <ElTableColumn prop="dongwuzl" label="伤人动物" min-width="100" />
      <ElTableColumn prop="grade" label="暴露等级" width="92" />
      <ElTableColumn label="操作" fixed="right" width="190">
        <template #default="{row}">
          <ElButton link type="primary" :disabled="Boolean(row.todayFlag)" @click="openVaccine(row)">注射疫苗</ElButton>
          <ElButton link type="primary" :disabled="Boolean(row.todayFlag)" @click="openDogForm(row)">编辑</ElButton>
          <ElButton link type="danger" :disabled="Boolean(row.todayFlag)" @click="remove(row)">删除</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>
  </RegistrationListFrame>

  <RegistrationFormDrawer v-model="dogDrawer" title="犬伤登记" description="保存后会立即刷新犬伤门诊列表。" :model="dogForm" :fields="dogFields" :saving="saving" @submit="saveDog" />
  <RegistrationFormDrawer v-model="vaccineDrawer" title="注射疫苗" description="记录当前犬伤患者的注射类型、批号和护士签名。" :model="vaccineForm" :fields="vaccineFields" :saving="saving" @submit="saveVaccine" />
</template>
