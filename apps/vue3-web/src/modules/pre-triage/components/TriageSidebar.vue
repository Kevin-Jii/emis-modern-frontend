<script setup lang="ts">
import {computed} from 'vue';
import {AsideCard} from '@emis/ui-vue';
import {ElButton, ElCheckbox, ElFormItem, ElTag} from 'element-plus';
import {
  preTriageOptionLabel,
  preTriageOptionValue,
  type PreTriageDictionaryOption,
  type PreTriageRegistrationInput
} from '../pre-triage-api';
import {dictionaryOptions} from '../pre-triage-form';
import {recommendedTriageLevel, triageAreaForLevel} from '../triage-score';

const props = defineProps<{dictionaries: Record<string, PreTriageDictionaryOption[]>}>();
const form = defineModel<PreTriageRegistrationInput>({required: true});
const triageLevelOptions = computed(() => dictionaryOptions(props.dictionaries, 'YJFZ_FZDJ'));
const levelOptions = computed(() => triageLevelOptions.value.map(option => ({
  label: preTriageOptionValue(option),
  value: preTriageOptionLabel(option)
})));
const areaOptions = [
  {label: '0', value: 'A区复苏区'},
  {label: '1', value: 'B区抢救区'},
  {label: '2', value: 'C区诊区'}
];
const levelNames = computed(() => Object.fromEntries(levelOptions.value.map(option => [option.label, option.value])));
const recommendedLevel = computed(() => recommendedTriageLevel(form.value));

// 处理分级/分区 Web Component 回写，护士选择始终优先于系统建议。
function updateAside(value: Record<string, unknown>) {
  if (value.chkLvlCod !== undefined) {
    const nextLevel = String(value.chkLvlCod || '');
    if (nextLevel !== form.value.chkLvlCod) {
      form.value.chkLvlCod = nextLevel;
      form.value.emgAreCod = triageAreaForLevel(nextLevel);
      return;
    }
  }
  if (value.emgAreCod !== undefined) form.value.emgAreCod = String(value.emgAreCod || '');
}

// 采用系统按旧危险阈值计算的分级建议，仍允许护士继续人工调整。
function applyRecommendation() {
  form.value.chkLvlCod = recommendedLevel.value;
  form.value.emgAreCod = triageAreaForLevel(recommendedLevel.value);
}
</script>

<template>
  <aside class="register-aside">
    <div class="channel-options">
      <ElCheckbox v-model="form.grnChl"><ElTag type="success" effect="dark">绿色通道</ElTag></ElCheckbox>
      <ElCheckbox v-model="form.swChl"><ElTag type="danger" effect="dark">三无人员</ElTag></ElCheckbox>
    </div>
    <ElFormItem prop="chkLvlCod"><AsideCard :radio-data="form" :card-data="{name: '预检分级', key: 'chkLvlCod', options: levelOptions}" @update:radio-data="updateAside" /></ElFormItem>
    <div class="level-recommendation"><span>系统建议</span><strong>{{ levelNames[recommendedLevel] || recommendedLevel }}</strong><ElButton link type="primary" @click="applyRecommendation">采用</ElButton></div>
    <ElFormItem prop="emgAreCod"><AsideCard :radio-data="form" :card-data="{name: '急诊分区', key: 'emgAreCod', options: areaOptions}" @update:radio-data="updateAside" /></ElFormItem>
  </aside>
</template>

<style scoped>
.register-aside { position: sticky; top: 8px; min-width: 0; padding: 8px; border: 1px solid #dde3ea; border-radius: 5px; background: #fff; }
.channel-options { display: flex; justify-content: space-between; gap: 5px; padding: 2px 2px 9px; }
.channel-options :deep(.el-checkbox) { margin-right: 0; }
.register-aside :deep(.el-form-item) { margin-bottom: 8px; }
.register-aside :deep(.el-form-item__content), .register-aside :deep(emis-aside-card) { width: 100%; }
.level-recommendation { display: flex; min-height: 34px; align-items: center; justify-content: space-between; margin: 0 0 8px; padding: 0 9px; border: 1px solid #f0d5b5; border-radius: 4px; background: #fff8ee; }
.level-recommendation strong { color: #ff8f1f; font-size: 15px; }
:deep(emis-aside-card) { --emis-primary: #0c68d6; }
@media (max-width: 900px) { .register-aside { position: static; } }
</style>
