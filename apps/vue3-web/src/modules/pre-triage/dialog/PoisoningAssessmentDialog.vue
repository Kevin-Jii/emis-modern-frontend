<script setup lang="ts">
import {computed, reactive, watch} from 'vue';
import {EmisDialog} from '@emis/ui-vue';
import {ElButton, ElEmpty, ElForm, ElFormItem, ElRadio, ElRadioGroup} from 'element-plus';
import type {PreTriageDictionaryOption} from '../pre-triage-api';
import {preTriageOptionLabel, preTriageOptionValue} from '../pre-triage-api';

type Props = {
  modelValue: boolean;
  data: Record<string, unknown>;
  dictionaries: Record<string, PreTriageDictionaryOption[]>;
};

const props = defineProps<Props>();
const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  confirm: [patch: Record<string, unknown>];
}>();
const draft = reactive({zdCod: '', djsBszz: ''});

// 按大小写不敏感方式读取指定业务字典，并按选项编码去重。
function dictionaryOptions(typeCode: string) {
  const normalizedTypeCode = typeCode.toLowerCase();
  const seenCodes = new Set<string>();
  return Object.entries(props.dictionaries)
    .filter(([key]) => key.toLowerCase() === normalizedTypeCode)
    .flatMap(([, options]) => Array.isArray(options) ? options : [])
    .filter(option => {
      const code = preTriageOptionValue(option);
      if (!code || seenCodes.has(code)) return false;
      seenCodes.add(code);
      return true;
    });
}

const poisoningOptions = computed(() => dictionaryOptions('yjdj_zdlx_cod'));
const electricInjuryOptions = computed(() => dictionaryOptions('yjfz_lihuaysss_dianjszz'));

// 从主表单复制中毒类型和电击伤伴随症状，供弹窗独立编辑。
function hydrateDraft() {
  draft.zdCod = String(props.data.zdCod ?? '');
  draft.djsBszz = String(props.data.djsBszz ?? '');
}

// 每次打开中毒评估时重新读取主表单，取消后不会保留未提交选择。
watch(() => props.modelValue, visible => {
  if (visible) hydrateDraft();
}, {immediate: true});

// 关闭中毒评估弹窗，不提交当前草稿。
function closeDialog() {
  emit('update:modelValue', false);
}

// 确认中毒评估并回传中毒标志、类型和电击伤伴随症状。
function confirmAssessment() {
  emit('confirm', {
    zdFlag: '1',
    zdCod: draft.zdCod,
    djsBszz: draft.djsBszz
  });
  closeDialog();
}
</script>

<template>
  <EmisDialog
    :model-value="modelValue"
    class="poisoning-assessment-dialog"
    title="中毒 / 理化因素"
    width="min(700px, calc(100vw - 24px))"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <ElForm class="assessment-form" label-width="190px" size="small">
      <ElFormItem label="中毒内容">
        <ElRadioGroup v-if="poisoningOptions.length" v-model="draft.zdCod" class="option-list">
          <ElRadio v-for="option in poisoningOptions" :key="preTriageOptionValue(option)" :value="preTriageOptionValue(option)">
            {{ preTriageOptionLabel(option) }}
          </ElRadio>
        </ElRadioGroup>
        <ElEmpty v-else description="当前项目未配置中毒类型字典" :image-size="38" />
      </ElFormItem>

      <ElFormItem label="电击伤伴随症状（理化因素损伤）">
        <ElRadioGroup v-if="electricInjuryOptions.length" v-model="draft.djsBszz" class="option-list">
          <ElRadio v-for="option in electricInjuryOptions" :key="preTriageOptionValue(option)" :value="preTriageOptionValue(option)">
            {{ preTriageOptionLabel(option) }}
          </ElRadio>
        </ElRadioGroup>
        <ElEmpty v-else description="当前项目未配置电击伤伴随症状字典" :image-size="38" />
      </ElFormItem>
    </ElForm>

    <template #footer>
      <ElButton size="small" @click="closeDialog">取消</ElButton>
      <ElButton size="small" type="primary" @click="confirmAssessment">确定</ElButton>
    </template>
  </EmisDialog>
</template>

<style scoped>
.assessment-form { margin: -7px 0 -12px; }
.assessment-form :deep(.el-form-item) { margin-bottom: 0; padding: 8px 0; border-bottom: 1px solid #ebeef5; }
.assessment-form :deep(.el-form-item:last-child) { border-bottom: 0; }
.assessment-form :deep(.el-form-item__label) { height: auto; padding-right: 10px; color: #526174; font-size: 12px; line-height: 26px; }
.assessment-form :deep(.el-form-item__content) { min-height: 26px; }
.option-list { display: flex; min-width: 0; flex-wrap: wrap; gap: 2px 16px; }
.option-list :deep(.el-radio) { min-height: 26px; height: auto; margin: 0; white-space: normal; }
:deep(.el-empty) { width: 100%; padding: 0; }
:deep(.el-empty__description) { margin-top: 2px; }
:deep(.el-empty__description p) { font-size: 11px; }
@media (max-width: 600px) {
  .assessment-form :deep(.el-form-item) { display: block; }
  .assessment-form :deep(.el-form-item__label) { display: block; width: auto !important; text-align: left; }
  .assessment-form :deep(.el-form-item__content) { margin-left: 0 !important; }
}
</style>
