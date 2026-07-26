<script setup lang="ts">
import {computed, reactive, watch} from 'vue';
import {ElTag} from 'element-plus';
import CramsScoreDialog from '../dialog/CramsScoreDialog.vue';
import GcsScoreDialog from '../dialog/GcsScoreDialog.vue';
import MewsScoreDialog from '../dialog/MewsScoreDialog.vue';
import NrsScoreDialog, {type NrsDetail} from '../dialog/NrsScoreDialog.vue';
import {
  preTriageOptionLabel,
  preTriageOptionValue,
  type PreTriageDictionaryOption,
  type PreTriageRegistrationInput
} from '../pre-triage-api';
import {dictionaryOptions} from '../pre-triage-form';
import {calculateCramsScore, calculateGcsScore, calculateMewsScore} from '../triage-score';

type ScoreDialog = 'mews' | 'nrs' | 'gcs' | 'crams';

const props = defineProps<{dictionaries: Record<string, PreTriageDictionaryOption[]>}>();
const form = defineModel<PreTriageRegistrationInput>({required: true});
const dialogs = reactive<Record<ScoreDialog, boolean>>({mews: false, nrs: false, gcs: false, crams: false});
const currentLevel = computed(() => {
  const selected = dictionaryOptions(props.dictionaries, 'YJFZ_FZDJ')
    .find(option => preTriageOptionValue(option) === form.value.chkLvlCod);
  return selected ? preTriageOptionLabel(selected) : '';
});
const mewsScore = computed(() => calculateMewsScore(form.value));
const gcsScore = computed(() => calculateGcsScore(form.value));
const cramsScore = computed(() => calculateCramsScore(form.value));

// 生命体征变化时实时重算 MEWS，并保持显示分值与保存字段同步。
watch(mewsScore, value => { form.value.mewsSco = value; }, {immediate: true});

// GCS 三个分项变化时重算总分，未填写任何分项时保留空值。
watch([() => form.value.eyeRctCod, () => form.value.lanRctCod, () => form.value.actRctCod], () => {
  form.value.gcsSco = form.value.eyeRctCod || form.value.lanRctCod || form.value.actRctCod ? gcsScore.value : null;
});

// CRAMS 五个分项变化时重算总分，未填写任何分项时保留空值。
watch([
  () => form.value.cirLvlCod,
  () => form.value.breLvlCod,
  () => form.value.bdyLvlCod,
  () => form.value.sptLvlCod,
  () => form.value.lanLvlCod
], () => {
  const hasAssessment = form.value.cirLvlCod || form.value.breLvlCod || form.value.bdyLvlCod
    || form.value.sptLvlCod || form.value.lanLvlCod;
  form.value.cramsSco = hasAssessment ? cramsScore.value : null;
});

// 打开指定评分弹窗，四种评分使用统一入口避免重复状态函数。
function openScoreDialog(type: ScoreDialog) {
  dialogs[type] = true;
}

// 确认 NRS 弹窗后回写疼痛分值及全部疼痛明细。
function confirmNrs(value: NrsDetail) {
  Object.assign(form.value, value);
}

// 确认 GCS 弹窗后回写三个反应分项和总分。
function confirmGcs(value: {eyeRctCod: string; lanRctCod: string; actRctCod: string; gcsSco: number}) {
  Object.assign(form.value, value);
}

// 确认 CRAMS 弹窗后回写五个评估分项和总分。
function confirmCrams(value: {cirLvlCod: string; breLvlCod: string; bdyLvlCod: string; sptLvlCod: string; lanLvlCod: string; cramsSco: number}) {
  Object.assign(form.value, value);
}
</script>

<template>
  <section class="score-section">
    <div class="grade-display">
      <strong>{{ currentLevel }}</strong>
      <ElTag :type="form.chkLvlCod === '0' ? 'danger' : form.chkLvlCod === '1' || form.chkLvlCod === '2' ? 'warning' : 'success'" effect="dark">分级</ElTag>
    </div>
    <button type="button" @click="openScoreDialog('mews')"><strong>{{ form.mewsSco ?? 0 }}</strong><span>MEWS</span></button>
    <button type="button" @click="openScoreDialog('nrs')"><strong>{{ form.nrsSco ?? 0 }}</strong><span>NRS</span></button>
    <button type="button" @click="openScoreDialog('gcs')"><strong>{{ form.gcsSco ?? '' }}</strong><span>GCS</span></button>
    <button type="button" @click="openScoreDialog('crams')"><strong>{{ form.cramsSco ?? '' }}</strong><span>CRAMS</span></button>
  </section>

  <MewsScoreDialog v-model="dialogs.mews" :data="form" />
  <NrsScoreDialog v-model="dialogs.nrs" :data="form" :dictionaries="dictionaries" @confirm="confirmNrs" />
  <GcsScoreDialog v-model="dialogs.gcs" :data="form" @confirm="confirmGcs" />
  <CramsScoreDialog v-model="dialogs.crams" :data="form" @confirm="confirmCrams" />
</template>

<style scoped>
.score-section { display: grid; min-width: 0; grid-template-columns: repeat(5, 1fr); align-items: center; padding: 6px; border: 1px solid #e1e6ec; border-radius: 5px; }
.grade-display, .score-section button { display: grid; min-width: 0; min-height: 60px; place-items: center; align-content: center; gap: 4px; border: 0; border-right: 1px solid #edf0f3; background: transparent; }
.score-section button:last-child { border-right: 0; }
.score-section button { color: #606266; cursor: pointer; font: inherit; }
.score-section button:hover, .score-section button:focus-visible { color: #0c68d6; background: #f6f9fd; outline: 0; }
.grade-display strong, .score-section button strong { min-height: 20px; color: #ff8f1f; font-size: 17px; }
.score-section button span { padding: 2px 6px; border: 1px solid #e6a23c; border-radius: 3px; color: #b66b00; background: #fff8e9; font-weight: 650; }
</style>
