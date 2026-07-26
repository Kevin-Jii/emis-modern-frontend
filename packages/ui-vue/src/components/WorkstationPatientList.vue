<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {ElButton, ElEmpty, ElInput, ElLoading} from 'element-plus';
import {Refresh, Search} from '@element-plus/icons-vue';

export type WorkstationPatient = Record<string, unknown> & {
  patientId?: string | number;
  emgSeq?: string | number;
  vstCad?: string;
  cstNam?: string;
  cstSexCod?: string;
  cstSexCodName?: string;
  sexNam?: string;
  cstAge?: string | number;
  cstAgeCodeNam?: string;
  age?: string | number;
  bedPlace?: string | number;
  type?: string | number;
  bedNum?: string;
  bedNumber?: string;
  lqBedNam?: string;
  lgBedNam?: string;
  fssBedNam?: string;
  frlgBedNam?: string;
  cyBed?: string;
  emgBed?: string;
  emgDat?: string;
  grnChl?: string | number;
  grnChlPat?: string | number;
  hasNewOrders?: string | number;
};

type BedArea = {key: '290' | '291' | '292'; label: string};

const props = withDefaults(defineProps<{
  patients: WorkstationPatient[];
  selectedEmgSeq?: string | number;
  search?: string;
  loading?: boolean;
  title?: string;
  defaultArea?: BedArea['key'];
  showNewOrderMarker?: boolean;
  showHeader?: boolean;
  showSearch?: boolean;
}>(), {
  search: '', loading: false, title: '在床患者', defaultArea: '290', showNewOrderMarker: false,
  showHeader: true, showSearch: true
});
const vLoading = ElLoading.directive;

const emit = defineEmits<{
  'patient-selected': [patient: WorkstationPatient];
  'update:search': [value: string];
  refresh: [];
}>();

const areas: BedArea[] = [
  {key: '290', label: '留观'},
  {key: '291', label: '留抢'},
  {key: '292', label: '复苏室'}
];
const activeArea = ref<BedArea['key']>(props.defaultArea);
const areaManuallySelected = ref(false);

const areaPatients = computed(() => areas.reduce<Record<BedArea['key'], WorkstationPatient[]>>((result, area) => {
  result[area.key] = props.patients.filter(patient => patientArea(patient) === area.key);
  return result;
}, {290: [], 291: [], 292: []}));

const visiblePatients = computed(() => {
  const keyword = props.search.trim().toLowerCase();
  return areaPatients.value[activeArea.value].filter(patient => {
    if (!keyword) return true;
    return [patient.cstNam, patient.vstCad, patientBed(patient), patient.emgSeq]
      .some(value => text(value).toLowerCase().includes(keyword));
  });
});

watch(() => props.defaultArea, key => {
  if (!areaManuallySelected.value) activeArea.value = key;
});

function selectArea(key: BedArea['key']) {
  areaManuallySelected.value = true;
  activeArea.value = key;
}

function patientArea(patient: WorkstationPatient): BedArea['key'] {
  const explicit = text(patient.bedPlace || patient.type);
  if (explicit === '290' || explicit === '291' || explicit === '292') return explicit;
  const bed = text(patient.bedNum || patient.bedNumber);
  const prefix = bed.match(/(?:^|[-_])(290|291|292)(?:[-_]|$)/)?.[1];
  if (prefix === '290' || prefix === '291' || prefix === '292') return prefix;
  if (patient.lqBedNam) return '291';
  if (patient.emgBed) return '291';
  if (patient.fssBedNam || patient.frlgBedNam) return '292';
  if (patient.lgBedNam) return '290';
  return '290';
}

function patientBed(patient: WorkstationPatient) {
  const bed = text(patient.bedNum || patient.bedNumber || patient.lqBedNam || patient.emgBed || patient.lgBedNam || patient.fssBedNam || patient.frlgBedNam || patient.cyBed);
  if (!bed) return '/';
  const parts = bed.split('-');
  return parts.length > 1 ? parts[parts.length - 1] : bed;
}

function patientName(patient: WorkstationPatient) { return text(patient.cstNam) || '未命名患者'; }

function patientSex(patient: WorkstationPatient) {
  if (patient.cstSexCodName) return text(patient.cstSexCodName);
  const sexCode = text(patient.sexNam || patient.cstSexCod);
  return ({'0': '男', '1': '女'} as Record<string, string>)[sexCode] || sexCode || '未知';
}

function patientAge(patient: WorkstationPatient) {
  const age = text(patient.cstAge || patient.age);
  if (!age) return '年龄未知';
  if (/岁|月|天|小时$/.test(age)) return age;
  return `${age}${text(patient.cstAgeCodeNam) || '岁'}`;
}

function greenTagType(patient: WorkstationPatient) {
  return Number(patient.grnChlPat) === 1 ? 'active' : Number(patient.grnChl) === 1 ? 'pending' : '';
}

function text(value: unknown) { return value === undefined || value === null ? '' : String(value); }
</script>

<template>
  <aside class="workstation-patient-list" :aria-label="title">
    <header v-if="showHeader" class="workstation-patient-list__header">
      <div>
        <h2>{{ title }}</h2>
        <span>{{ patients.length }} 人</span>
      </div>
      <ElButton
        text
        circle
        :icon="Refresh"
        :loading="loading"
        title="刷新患者"
        aria-label="刷新患者"
        @click="emit('refresh')"
      />
    </header>

    <div v-if="showSearch" class="workstation-patient-list__search">
      <ElInput
        :model-value="search"
        clearable
        :prefix-icon="Search"
        placeholder="姓名、就诊卡或床位"
        aria-label="检索患者"
        @update:model-value="emit('update:search', $event)"
      />
    </div>

    <nav class="workstation-patient-list__tabs" aria-label="床位区域">
      <button
        v-for="area in areas"
        :key="area.key"
        type="button"
        :class="{active: activeArea === area.key}"
        :aria-selected="activeArea === area.key"
        role="tab"
        @click="selectArea(area.key)"
      >
        <span>{{ area.label }}</span><b>{{ areaPatients[area.key].length }}</b>
      </button>
    </nav>

    <div v-loading="loading" class="workstation-patient-list__body">
      <button
        v-for="patient in visiblePatients"
        :key="String(patient.emgSeq || patient.patientId)"
        type="button"
        class="workstation-patient-row"
        :class="{selected: String(patient.emgSeq) === String(selectedEmgSeq)}"
        @click="emit('patient-selected', patient)"
      >
        <span class="workstation-patient-row__bed">{{ patientBed(patient) }}</span>
        <span class="workstation-patient-row__main">
          <span class="workstation-patient-row__name">{{ patientName(patient) }}</span>
          <span class="workstation-patient-row__meta">{{ patientSex(patient) }} · {{ patientAge(patient) }}</span>
        </span>
        <span class="workstation-patient-row__markers">
          <span v-if="greenTagType(patient)" class="workstation-patient-row__green" :class="greenTagType(patient)">绿</span>
          <span v-if="showNewOrderMarker && Number(patient.hasNewOrders) > 0" class="workstation-patient-row__order">医</span>
        </span>
        <span class="workstation-patient-row__date">{{ text(patient.emgDat) || '无预检时间' }}</span>
      </button>
      <ElEmpty v-if="!loading && !visiblePatients.length" :image-size="52" description="该区域暂无患者" />
    </div>
  </aside>
</template>

<style scoped>
.workstation-patient-list {
  display: flex;
  min-width: 0;
  min-height: 0;
  height: 100%;
  flex-direction: column;
  overflow: hidden;
  color: #30444d;
  background: #fff;
}

.workstation-patient-list__header {
  display: flex;
  min-height: 52px;
  align-items: center;
  justify-content: space-between;
  padding: 7px 10px 6px 13px;
  border-bottom: 1px solid #e5ecef;
}

.workstation-patient-list__header h2 { display: inline; margin: 0; color: #294b55; font-size: 14px; letter-spacing: 0; }
.workstation-patient-list__header span { margin-left: 6px; color: #73838a; font-size: 11px; }
.workstation-patient-list__header :deep(.el-button) { color: #66808a; }
.workstation-patient-list__search { padding: 8px 10px; border-bottom: 1px solid #edf1f3; }
.workstation-patient-list__search :deep(.el-input__wrapper) { min-height: 28px; border-radius: 3px; }
.workstation-patient-list__tabs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-bottom: 1px solid #e5ecef; }
.workstation-patient-list__tabs button { display: flex; min-width: 0; min-height: 34px; align-items: center; justify-content: center; gap: 3px; padding: 0 3px; border: 0; border-bottom: 2px solid transparent; color: #718189; background: #fff; cursor: pointer; font: inherit; font-size: 11px; }
.workstation-patient-list__tabs button:hover { color: #1f6b75; background: #f5f9fa; }
.workstation-patient-list__tabs button.active { border-bottom-color: #1c8490; color: #155f69; font-weight: 700; }
.workstation-patient-list__tabs b { color: #9a6a42; font-size: 10px; font-weight: 700; }
.workstation-patient-list__body { min-height: 0; flex: 1 1 auto; overflow-y: auto; }
.workstation-patient-row { display: grid; width: 100%; min-height: 62px; grid-template-columns: 35px minmax(0, 1fr) 38px; grid-template-rows: auto auto; gap: 3px 7px; align-items: center; padding: 8px 10px; border: 0; border-bottom: 1px solid #edf1f3; color: inherit; background: #fff; cursor: pointer; font: inherit; text-align: left; }
.workstation-patient-row:hover { background: #f5f9fa; }
.workstation-patient-row:focus-visible { position: relative; outline: 2px solid #168c8c; outline-offset: -2px; }
.workstation-patient-row.selected { box-shadow: inset 3px 0 #ee8a22; color: #174f51; background: #fff4e8; }
.workstation-patient-row__bed { grid-row: 1 / span 2; overflow: hidden; color: #b75d20; font-size: 13px; font-weight: 700; text-align: center; text-overflow: ellipsis; white-space: nowrap; }
.workstation-patient-row__main { display: flex; min-width: 0; align-items: baseline; gap: 5px; }
.workstation-patient-row__name { min-width: 0; overflow: hidden; font-size: 13px; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
.workstation-patient-row__meta { flex: 0 0 auto; color: #718189; font-size: 10px; }
.workstation-patient-row__markers { display: inline-flex; min-width: 18px; align-items: center; justify-content: flex-end; gap: 2px; }
.workstation-patient-row__green, .workstation-patient-row__order { display: inline-flex; width: 17px; height: 17px; flex: 0 0 17px; align-items: center; justify-content: center; border-radius: 3px; color: #fff; font-size: 10px; font-weight: 700; }
.workstation-patient-row__green.pending { background: #91a9b3; }
.workstation-patient-row__green.active { background: #45a36b; }
.workstation-patient-row__order { background: #d84a4a; }
.workstation-patient-row__date { grid-column: 2 / span 2; overflow: hidden; color: #87959b; font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
@media (max-width: 980px) {
  .workstation-patient-list { max-height: 250px; }
}
</style>
