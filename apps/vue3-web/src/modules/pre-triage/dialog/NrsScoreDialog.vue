<script setup lang="ts">
import {reactive, watch} from 'vue';
import {
  EmisDialog,
  NRSBas,
  NRSCritically,
  NRSFacial,
  NRSFlacc,
  NRSPainad,
  NRSScale,
  NRSVas,
  NRSVrs
} from '@emis/ui-vue';
import {ElButton, ElCheckbox, ElCheckboxGroup, ElForm, ElFormItem, ElInput, ElRadio, ElRadioGroup} from 'element-plus';
import type {PreTriageDictionaryOption} from '../pre-triage-api';
import {preTriageOptionLabel, preTriageOptionValue} from '../pre-triage-api';
import {createNrsTableGroups, NRS_TYPE_OPTIONS, splitNrsCodes} from '../pre-triage-nrs';

export type NrsDetail = {
  nrsSco: number | null;
  nrsType: string;
  nrsXmbg: string;
  nrsTtbw: string;
  nrsTtbwQt: string;
  nrsTtxz: string;
  nrsTtxzQt: string;
  nrsTtsj: string;
  nrsTtkz: string;
  nrsMemo: string;
};
type Props = {modelValue: boolean; data: NrsDetail; dictionaries: Record<string, PreTriageDictionaryOption[]>};
const props = defineProps<Props>();
const emit = defineEmits<{'update:modelValue': [value: boolean]; confirm: [value: NrsDetail]}>();
const draft = reactive({
  nrsSco: 0, nrsType: '0', nrsXmbg: '',
  nrsTtbw: [] as string[], nrsTtbwQt: '', nrsTtxz: [] as string[], nrsTtxzQt: '',
  nrsTtsj: [] as string[], nrsTtkz: [] as string[], nrsMemo: ''
});
// 每次打开弹窗时回显 NRS 分值、部位、性质、时间和控制方式。
watch(() => props.modelValue, visible => {
  if (!visible) return;
  Object.assign(draft, {
    nrsSco: props.data.nrsSco ?? 0, nrsType: props.data.nrsType || '0', nrsXmbg: props.data.nrsXmbg,
    nrsTtbw: splitNrsCodes(props.data.nrsTtbw), nrsTtbwQt: props.data.nrsTtbwQt,
    nrsTtxz: splitNrsCodes(props.data.nrsTtxz), nrsTtxzQt: props.data.nrsTtxzQt,
    nrsTtsj: splitNrsCodes(props.data.nrsTtsj), nrsTtkz: splitNrsCodes(props.data.nrsTtkz),
    nrsMemo: props.data.nrsMemo
  });
}, {immediate: true});

// 关闭 NRS 弹窗并放弃尚未确认的明细修改。
function closeDialog() {
  emit('update:modelValue', false);
}

// 接收 Lit Web Component 的 NRS 分值和表格量表分项联动。
function updateScore(value: Record<string, unknown>) {
  const score = Number(value.nrsSco);
  draft.nrsSco = Number.isFinite(score) ? score : 0;
  draft.nrsXmbg = String(value.nrsXmbg || '');
}

// 将当前 NRS 类型映射为 Web Component 使用的分组字典，未配置时保持空组。
function currentTableGroups() {
  return createNrsTableGroups(props.dictionaries, draft.nrsType);
}

// 切换 NRS 量表时清除上一种表格量表的分项串，避免不同量表数据相互污染。
function changeNrsType(value: string | number | boolean | undefined) {
  draft.nrsType = String(value || '0');
  draft.nrsSco = 0;
  draft.nrsXmbg = '';
}

// 将 NRS 明细重新序列化为旧字段格式并回写主登记表单。
function confirmScore() {
  emit('confirm', {
    nrsSco: draft.nrsSco, nrsType: draft.nrsType, nrsXmbg: draft.nrsXmbg,
    nrsTtbw: draft.nrsTtbw.join(','), nrsTtbwQt: draft.nrsTtbwQt,
    nrsTtxz: draft.nrsTtxz.join(','), nrsTtxzQt: draft.nrsTtxzQt,
    nrsTtsj: draft.nrsTtsj.join(','), nrsTtkz: draft.nrsTtkz.join(','), nrsMemo: draft.nrsMemo
  });
  closeDialog();
}
</script>

<template>
  <EmisDialog :model-value="modelValue" title="NRS评分" width="820px" :close-on-click-modal="false" @update:model-value="emit('update:modelValue', $event)">
    <ElForm label-width="86px" size="small">
      <ElFormItem label="评分类型"><ElRadioGroup :model-value="draft.nrsType" @update:model-value="changeNrsType"><ElRadio v-for="item in NRS_TYPE_OPTIONS" :key="item.value" :value="item.value">{{ item.label }}</ElRadio></ElRadioGroup></ElFormItem>
      <ElFormItem label="疼痛评分" class="nrs-score-control">
        <NRSScale v-if="draft.nrsType === '0'" :model-value="draft" @update:model-value="updateScore" />
        <NRSFacial v-else-if="draft.nrsType === '1'" :model-value="draft" @update:model-value="updateScore" />
        <NRSVrs v-else-if="draft.nrsType === '2'" :model-value="draft" :options="dictionaries.xtpg_ttpf_vrs_cod || []" @update:model-value="updateScore" />
        <NRSVas v-else-if="draft.nrsType === '3'" :model-value="draft" @update:model-value="updateScore" />
        <NRSBas v-else-if="draft.nrsType === '4'" :model-value="draft" :groups="currentTableGroups()" @update:model-value="updateScore" />
        <NRSFlacc v-else-if="draft.nrsType === '5'" :model-value="draft" :groups="currentTableGroups()" @update:model-value="updateScore" />
        <NRSPainad v-else-if="draft.nrsType === '6'" :model-value="draft" :groups="currentTableGroups()" @update:model-value="updateScore" />
        <NRSCritically v-else :model-value="draft" :groups="currentTableGroups()" @update:model-value="updateScore" />
      </ElFormItem>
      <ElFormItem label="疼痛部位"><ElCheckboxGroup v-model="draft.nrsTtbw"><ElCheckbox v-for="option in dictionaries.nrs_ttbw || []" :key="preTriageOptionValue(option)" :value="preTriageOptionValue(option)">{{ preTriageOptionLabel(option) }}</ElCheckbox></ElCheckboxGroup><ElInput v-model="draft.nrsTtbwQt" class="other-input" placeholder="其他部位" /></ElFormItem>
      <ElFormItem label="疼痛性质"><ElCheckboxGroup v-model="draft.nrsTtxz"><ElCheckbox v-for="option in dictionaries.nrs_ttxz || []" :key="preTriageOptionValue(option)" :value="preTriageOptionValue(option)">{{ preTriageOptionLabel(option) }}</ElCheckbox></ElCheckboxGroup><ElInput v-model="draft.nrsTtxzQt" class="other-input" placeholder="其他性质" /></ElFormItem>
      <ElFormItem label="疼痛时间"><ElCheckboxGroup v-model="draft.nrsTtsj"><ElCheckbox v-for="option in dictionaries.nrs_ttsj || []" :key="preTriageOptionValue(option)" :value="preTriageOptionValue(option)">{{ preTriageOptionLabel(option) }}</ElCheckbox></ElCheckboxGroup></ElFormItem>
      <ElFormItem label="疼痛控制"><ElCheckboxGroup v-model="draft.nrsTtkz"><ElCheckbox v-for="option in dictionaries.nrs_ttkz || []" :key="preTriageOptionValue(option)" :value="preTriageOptionValue(option)">{{ preTriageOptionLabel(option) }}</ElCheckbox></ElCheckboxGroup></ElFormItem>
      <ElFormItem label="备注"><ElInput v-model="draft.nrsMemo" maxlength="500" /></ElFormItem>
    </ElForm>
    <div class="total-score">分值：<strong>{{ draft.nrsSco }}</strong></div>
    <template #footer><ElButton size="small" @click="closeDialog">关闭</ElButton><ElButton size="small" type="primary" @click="confirmScore">确定</ElButton></template>
  </EmisDialog>
</template>

<style scoped>
.other-input { width: 180px; margin-left: 12px; }
.nrs-score-control :deep(.el-form-item__content) { display: block; min-width: 0; }
.total-score { font-size: 18px; }
.total-score strong { color: #ff8f1f; }
:deep(emis-nrs-score) { --emis-primary: #0c68d6; width: 100%; }
</style>
