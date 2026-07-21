<script setup lang="ts">
import {computed, reactive, watch} from 'vue';
import {EmisDialog} from '@emis/ui-vue';
import {ElButton, ElCheckbox, ElCheckboxGroup, ElEmpty, ElForm, ElFormItem} from 'element-plus';
import type {PreTriageDictionaryOption} from '../pre-triage-api';
import {preTriageOptionLabel, preTriageOptionValue} from '../pre-triage-api';

type Props = {
  modelValue: boolean;
  data: Record<string, unknown>;
  dictionaries: Record<string, PreTriageDictionaryOption[]>;
};
type SingleField = 'xtCod' | 'xtCxzt' | 'xtXtlx' | 'xtKfhj' | 'xtHxqk';

const props = defineProps<Props>();
const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  confirm: [patch: Record<string, unknown>];
}>();
const draft = reactive<Record<SingleField | 'xtSubCod' | 'xtStzk', string[]>>({
  xtCod: [],
  xtSubCod: [],
  xtStzk: [],
  xtCxzt: [],
  xtXtlx: [],
  xtKfhj: [],
  xtHxqk: []
});

// 按大小写无关方式合并字典别名，并按业务编码去重。
function dictionaryOptions(...aliases: string[]) {
  const acceptedKeys = new Set(aliases.map(alias => alias.toLowerCase()));
  const seenCodes = new Set<string>();
  return Object.entries(props.dictionaries)
    .filter(([key]) => acceptedKeys.has(key.toLowerCase()))
    .flatMap(([, options]) => Array.isArray(options) ? options : [])
    .filter(option => {
      const code = preTriageOptionValue(option);
      if (!code || seenCodes.has(code)) return false;
      seenCodes.add(code);
      return true;
    });
}

// 将逗号分隔的旧字段值转换为去空、去重后的复选数组。
function splitCodes(value: unknown) {
  return [...new Set(String(value ?? '').split(',').map(code => code.trim()).filter(Boolean))];
}

const primaryOptions = computed(() => dictionaryOptions('xtxmzb'));
const subOptions = computed(() => dictionaryOptions('xtxmzb_sub'));
const physicalOptions = computed(() => dictionaryOptions('xtzz_xxtxt_xtxm_stzk'));
const durationOptions = computed(() => dictionaryOptions('xtzz_xxtxt_xtxm_cxzt'));
const typeOptions = computed(() => dictionaryOptions('xtzz_xxtxt_xtxm_xtlx'));
const reliefOptions = computed(() => dictionaryOptions('xtzz_xxtxt_xtxm_kfhj'));
const breathingOptions = computed(() => dictionaryOptions('xtzz_xxtxt_xtxm_hxqk'));
const showSubAssessment = computed(() => draft.xtCod[0] === '0');

// 从主表单复制全部胸痛评估字段，供本次弹窗独立编辑。
function hydrateDraft() {
  draft.xtCod = splitCodes(props.data.xtCod).slice(0, 1);
  draft.xtSubCod = splitCodes(props.data.xtSubCod);
  draft.xtStzk = splitCodes(props.data.xtStzk);
  draft.xtCxzt = splitCodes(props.data.xtCxzt).slice(0, 1);
  draft.xtXtlx = splitCodes(props.data.xtXtlx).slice(0, 1);
  draft.xtKfhj = splitCodes(props.data.xtKfhj).slice(0, 1);
  draft.xtHxqk = splitCodes(props.data.xtHxqk).slice(0, 1);
}

// 每次打开胸痛评估时重新回显，确保取消操作不修改主表单。
watch(() => props.modelValue, visible => {
  if (visible) hydrateDraft();
}, {immediate: true});

// 高风险主指标不是“疑急性冠脉综合征”(编码 0)时清空指标内涵。
watch(() => draft.xtCod[0], primaryCode => {
  if (primaryCode !== '0') draft.xtSubCod = [];
});

// 保留旧版主指标复选框模拟单选规则，多选时只保留最后点击项。
function changePrimarySelection(values: unknown[]) {
  const codes = values.map(value => String(value));
  draft.xtCod = codes.length > 1 ? [codes[codes.length - 1]] : codes;
}

// 保留持续状态、胸痛类型、缓解情况和呼吸情况的旧版单选限制。
function changeSingleSelection(field: Exclude<SingleField, 'xtCod'>, values: unknown[]) {
  const codes = values.map(value => String(value));
  draft[field] = codes.length > 1 ? [codes[codes.length - 1]] : codes;
}

// 关闭胸痛评估并放弃尚未确认的修改。
function closeDialog() {
  emit('update:modelValue', false);
}

// 确认胸痛评估并按旧字段契约返回全部七个明细字段和胸痛标志。
function confirmAssessment() {
  emit('confirm', {
    xtFlg: '1',
    xtCod: draft.xtCod[0] || '',
    xtSubCod: draft.xtSubCod.join(','),
    xtStzk: draft.xtStzk.join(','),
    xtCxzt: draft.xtCxzt[0] || '',
    xtXtlx: draft.xtXtlx[0] || '',
    xtKfhj: draft.xtKfhj[0] || '',
    xtHxqk: draft.xtHxqk[0] || ''
  });
  closeDialog();
}
</script>

<template>
  <EmisDialog
    :model-value="modelValue"
    class="assessment-dialog"
    title="胸痛评估"
    width="min(800px, calc(100vw - 24px))"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <ElForm class="assessment-form" label-width="178px" size="small">
      <ElFormItem label="危急征象 / 高风险指标">
        <ElCheckboxGroup v-if="primaryOptions.length" v-model="draft.xtCod" class="option-list" @change="changePrimarySelection">
          <ElCheckbox v-for="option in primaryOptions" :key="preTriageOptionValue(option)" :value="preTriageOptionValue(option)">{{ preTriageOptionLabel(option) }}</ElCheckbox>
        </ElCheckboxGroup>
        <ElEmpty v-else description="当前项目未配置胸痛高风险指标字典" :image-size="38" />
      </ElFormItem>

      <ElFormItem v-if="showSubAssessment" label="疑急性冠脉综合征指标内涵">
        <ElCheckboxGroup v-if="subOptions.length" v-model="draft.xtSubCod" class="option-list">
          <ElCheckbox v-for="option in subOptions" :key="preTriageOptionValue(option)" :value="preTriageOptionValue(option)">{{ preTriageOptionLabel(option) }}</ElCheckbox>
        </ElCheckboxGroup>
        <ElEmpty v-else description="当前项目未配置胸痛指标内涵字典" :image-size="38" />
      </ElFormItem>

      <ElFormItem label="身体状况">
        <ElCheckboxGroup v-if="physicalOptions.length" v-model="draft.xtStzk" class="option-list">
          <ElCheckbox v-for="option in physicalOptions" :key="preTriageOptionValue(option)" :value="preTriageOptionValue(option)">{{ preTriageOptionLabel(option) }}</ElCheckbox>
        </ElCheckboxGroup>
        <ElEmpty v-else description="当前项目未配置胸痛身体状况字典" :image-size="38" />
      </ElFormItem>

      <ElFormItem label="持续状态">
        <ElCheckboxGroup v-if="durationOptions.length" v-model="draft.xtCxzt" class="option-list" @change="changeSingleSelection('xtCxzt', $event)">
          <ElCheckbox v-for="option in durationOptions" :key="preTriageOptionValue(option)" :value="preTriageOptionValue(option)">{{ preTriageOptionLabel(option) }}</ElCheckbox>
        </ElCheckboxGroup>
        <ElEmpty v-else description="当前项目未配置胸痛持续状态字典" :image-size="38" />
      </ElFormItem>

      <ElFormItem label="胸痛类型">
        <ElCheckboxGroup v-if="typeOptions.length" v-model="draft.xtXtlx" class="option-list" @change="changeSingleSelection('xtXtlx', $event)">
          <ElCheckbox v-for="option in typeOptions" :key="preTriageOptionValue(option)" :value="preTriageOptionValue(option)">{{ preTriageOptionLabel(option) }}</ElCheckbox>
        </ElCheckboxGroup>
        <ElEmpty v-else description="当前项目未配置胸痛类型字典" :image-size="38" />
      </ElFormItem>

      <ElFormItem label="可否缓解">
        <ElCheckboxGroup v-if="reliefOptions.length" v-model="draft.xtKfhj" class="option-list" @change="changeSingleSelection('xtKfhj', $event)">
          <ElCheckbox v-for="option in reliefOptions" :key="preTriageOptionValue(option)" :value="preTriageOptionValue(option)">{{ preTriageOptionLabel(option) }}</ElCheckbox>
        </ElCheckboxGroup>
        <ElEmpty v-else description="当前项目未配置胸痛缓解情况字典" :image-size="38" />
      </ElFormItem>

      <ElFormItem label="呼吸情况">
        <ElCheckboxGroup v-if="breathingOptions.length" v-model="draft.xtHxqk" class="option-list" @change="changeSingleSelection('xtHxqk', $event)">
          <ElCheckbox v-for="option in breathingOptions" :key="preTriageOptionValue(option)" :value="preTriageOptionValue(option)">{{ preTriageOptionLabel(option) }}</ElCheckbox>
        </ElCheckboxGroup>
        <ElEmpty v-else description="当前项目未配置胸痛呼吸情况字典" :image-size="38" />
      </ElFormItem>
    </ElForm>

    <template #footer>
      <ElButton size="small" @click="closeDialog">关闭</ElButton>
      <ElButton size="small" type="primary" @click="confirmAssessment">确定</ElButton>
    </template>
  </EmisDialog>
</template>

<style scoped>
.assessment-form { margin: -5px 0 -10px; }
.assessment-form :deep(.el-form-item) { margin-bottom: 6px; padding: 5px 0; border-bottom: 1px solid #ebeef5; }
.assessment-form :deep(.el-form-item:last-child) { border-bottom: 0; }
.assessment-form :deep(.el-form-item__label) { height: auto; padding-right: 10px; color: #526174; font-size: 12px; line-height: 26px; }
.assessment-form :deep(.el-form-item__content) { min-height: 26px; line-height: 26px; }
.option-list { display: flex; min-width: 0; flex-wrap: wrap; gap: 2px 14px; }
.option-list :deep(.el-checkbox) { min-height: 26px; height: auto; margin: 0; white-space: normal; }
.option-list :deep(.el-checkbox__label) { padding-left: 5px; line-height: 18px; }
:deep(.el-empty) { width: 100%; padding: 2px 0; }
:deep(.el-empty__description) { margin-top: 2px; }
:deep(.el-empty__description p) { font-size: 11px; }
@media (max-width: 620px) {
  .assessment-form :deep(.el-form-item) { display: block; }
  .assessment-form :deep(.el-form-item__label) { display: block; width: auto !important; text-align: left; }
  .assessment-form :deep(.el-form-item__content) { margin-left: 0 !important; }
}
</style>
