<script setup lang="ts">
import {reactive} from 'vue';
import {ElButton, ElCheckbox, ElTag} from 'element-plus';
import BreathingAssessmentDialog from '../dialog/BreathingAssessmentDialog.vue';
import ChestPainAssessmentDialog from '../dialog/ChestPainAssessmentDialog.vue';
import PoisoningAssessmentDialog from '../dialog/PoisoningAssessmentDialog.vue';
import StrokeAssessmentDialog from '../dialog/StrokeAssessmentDialog.vue';
import TraumaAssessmentDialog from '../dialog/TraumaAssessmentDialog.vue';
import type {PreTriageDictionaryOption, PreTriageRegistrationInput} from '../pre-triage-api';

type ClinicalDialog = 'trauma' | 'breathing' | 'chest' | 'stroke' | 'poisoning';
type ClinicalFlagField = 'cspgFlg' | 'hxknFlg' | 'xtFlg' | 'czFlag' | 'zdFlag';

defineProps<{dictionaries: Record<string, PreTriageDictionaryOption[]>}>();
const form = defineModel<PreTriageRegistrationInput>({required: true});
const dialogs = reactive<Record<ClinicalDialog, boolean>>({
  trauma: false,
  breathing: false,
  chest: false,
  stroke: false,
  poisoning: false
});

// 打开指定专项评估弹窗，供复选框和评估按钮共用。
function openAssessment(type: ClinicalDialog) {
  dialogs[type] = true;
}

// 勾选专项标志时打开对应评估，取消勾选时仅清除标志位。
function changeClinicalFlag(field: ClinicalFlagField, type: ClinicalDialog, checked: unknown) {
  if (Boolean(checked)) {
    openAssessment(type);
    return;
  }
  form.value[field] = '0';
}

// 将专项评估弹窗确认的旧字段补丁一次性回写主登记表单。
function confirmAssessment(patch: Record<string, unknown>) {
  Object.assign(form.value, patch);
}
</script>

<template>
  <section class="form-section clinical-assessments">
    <h3>专项评估</h3>
    <div class="clinical-flags">
      <div class="clinical-flag"><ElCheckbox :model-value="form.cspgFlg === '1'" :disabled="Boolean(form.cspgCod)" @change="changeClinicalFlag('cspgFlg', 'trauma', $event)">创伤标志</ElCheckbox><ElTag v-if="form.cspgFlg === '1'" size="small" type="success">已评估</ElTag><ElButton size="small" type="primary" plain @click="openAssessment('trauma')">评估</ElButton></div>
      <div class="clinical-flag"><ElCheckbox :model-value="form.hxknFlg === '1'" :disabled="Boolean(form.hxknCod)" @change="changeClinicalFlag('hxknFlg', 'breathing', $event)">呼吸困难</ElCheckbox><ElTag v-if="form.hxknFlg === '1'" size="small" type="success">已评估</ElTag><ElButton size="small" type="primary" plain @click="openAssessment('breathing')">评估</ElButton></div>
      <div class="clinical-flag"><ElCheckbox :model-value="form.xtFlg === '1'" :disabled="Boolean(form.xtCod)" @change="changeClinicalFlag('xtFlg', 'chest', $event)">胸痛</ElCheckbox><ElTag v-if="form.xtFlg === '1'" size="small" type="success">已评估</ElTag><ElButton size="small" type="primary" plain @click="openAssessment('chest')">评估</ElButton></div>
      <div class="clinical-flag"><ElCheckbox :model-value="form.czFlag === '1'" :disabled="Boolean(form.mtCod || form.szthCod || form.wlCod)" @change="changeClinicalFlag('czFlag', 'stroke', $event)">卒中</ElCheckbox><ElTag v-if="form.czFlag === '1'" size="small" type="success">已评估</ElTag><ElButton size="small" type="primary" plain @click="openAssessment('stroke')">评估</ElButton></div>
      <div class="clinical-flag"><ElCheckbox :model-value="form.zdFlag === '1'" :disabled="Boolean(form.zdCod)" @change="changeClinicalFlag('zdFlag', 'poisoning', $event)">中毒标志</ElCheckbox><ElTag v-if="form.zdFlag === '1'" size="small" type="success">已评估</ElTag><ElButton size="small" type="primary" plain @click="openAssessment('poisoning')">评估</ElButton></div>
    </div>

    <TraumaAssessmentDialog v-model="dialogs.trauma" :data="form" :dictionaries="dictionaries" @confirm="confirmAssessment" />
    <BreathingAssessmentDialog v-model="dialogs.breathing" :data="form" :dictionaries="dictionaries" @confirm="confirmAssessment" />
    <ChestPainAssessmentDialog v-model="dialogs.chest" :data="form" :dictionaries="dictionaries" @confirm="confirmAssessment" />
    <StrokeAssessmentDialog v-model="dialogs.stroke" :data="form" :dictionaries="dictionaries" @confirm="confirmAssessment" />
    <PoisoningAssessmentDialog v-model="dialogs.poisoning" :data="form" :dictionaries="dictionaries" @confirm="confirmAssessment" />
  </section>
</template>

<style scoped>
.form-section { margin-top: 4px; padding-top: 5px; border-top: 1px dashed #dfe5ec; }
h3 { margin: 0; padding-left: 7px; border-left: 3px solid #0c68d6; color: #405167; font-size: 12px; line-height: 16px; }
.clinical-flags { display: grid; grid-template-columns: repeat(5, minmax(132px, 176px)); justify-content: start; gap: 5px; margin-top: 5px; }
.clinical-flag { display: grid; min-height: 32px; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 3px; padding: 1px 4px; border: 1px solid #e1e6ec; border-radius: 3px; background: #fafbfd; }
.clinical-flag :deep(.el-checkbox) { min-width: 0; margin-right: 0; }
.clinical-flag :deep(.el-checkbox__label) { padding-left: 4px; overflow: hidden; font-size: 11px; text-overflow: ellipsis; white-space: nowrap; }
.clinical-flag :deep(.el-button) { padding: 5px 7px; }
@media (max-width: 1050px) { .clinical-flags { grid-template-columns: repeat(3, minmax(150px, 176px)); } }
</style>
