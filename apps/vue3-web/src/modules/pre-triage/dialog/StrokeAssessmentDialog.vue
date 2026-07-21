<script setup lang="ts">
import {reactive, watch} from 'vue';
import {EmisDialog} from '@emis/ui-vue';
import {ElButton, ElRadio, ElRadioGroup} from 'element-plus';
import type {PreTriageDictionaryOption} from '../pre-triage-api';

type BinaryCode = '0' | '1';
type StrokeDetailField = 'mtCod' | 'szthCod' | 'wlCod' | 'fbsjFlag';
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
const draft = reactive<Record<StrokeDetailField, BinaryCode>>({
  mtCod: '0',
  szthCod: '0',
  wlCod: '0',
  fbsjFlag: '0'
});
const assessmentItems: Array<{key: StrokeDetailField; label: string}> = [
  {key: 'mtCod', label: '面瘫、口角歪斜或单侧面部活动较差'},
  {key: 'szthCod', label: '肢体无力或单侧手臂下垂'},
  {key: 'wlCod', label: '言语不清、语句不流利或无法说话'},
  {key: 'fbsjFlag', label: '发病时间不超过 4.5 小时'}
];

// 将任意旧字段值规范为卒中评估使用的 0/1 编码。
function binaryCode(value: unknown): BinaryCode {
  return String(value) === '1' ? '1' : '0';
}

// 从主表单复制卒中四个评估分项，避免弹窗编辑时直接修改传入数据。
function hydrateDraft() {
  draft.mtCod = binaryCode(props.data.mtCod);
  draft.szthCod = binaryCode(props.data.szthCod);
  draft.wlCod = binaryCode(props.data.wlCod);
  draft.fbsjFlag = binaryCode(props.data.fbsjFlag);
}

// 每次打开弹窗时重新生成草稿，确保上次取消的内容不会残留。
watch(() => props.modelValue, visible => {
  if (visible) hydrateDraft();
}, {immediate: true});

// 关闭卒中评估弹窗，不向主表单提交草稿数据。
function closeDialog() {
  emit('update:modelValue', false);
}

// 确认卒中评估并按旧版契约回传四个分项和卒中标志。
function confirmAssessment() {
  emit('confirm', {
    mtCod: draft.mtCod,
    szthCod: draft.szthCod,
    wlCod: draft.wlCod,
    fbsjFlag: draft.fbsjFlag,
    czFlag: '1'
  });
  closeDialog();
}
</script>

<template>
  <EmisDialog
    :model-value="modelValue"
    class="stroke-assessment-dialog"
    title="卒中评估"
    width="min(660px, calc(100vw - 24px))"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="assessment-list">
      <div v-for="item in assessmentItems" :key="item.key" class="assessment-row">
        <span>{{ item.label }}</span>
        <ElRadioGroup v-model="draft[item.key]" size="small">
          <ElRadio value="0">无</ElRadio>
          <ElRadio value="1">有</ElRadio>
        </ElRadioGroup>
      </div>
    </div>

    <template #footer>
      <ElButton size="small" @click="closeDialog">取消</ElButton>
      <ElButton size="small" type="primary" @click="confirmAssessment">确定</ElButton>
    </template>
  </EmisDialog>
</template>

<style scoped>
.assessment-list { margin: -6px 0 -10px; border: 1px solid #dcdfe6; }
.assessment-row { display: grid; min-height: 42px; grid-template-columns: minmax(0, 1fr) 132px; align-items: center; gap: 12px; padding: 5px 10px; border-bottom: 1px solid #ebeef5; color: #3f4b5a; font-size: 12px; line-height: 18px; }
.assessment-row:last-child { border-bottom: 0; }
.assessment-row :deep(.el-radio) { margin-right: 12px; }
@media (max-width: 520px) {
  .assessment-row { grid-template-columns: 1fr; gap: 4px; }
}
</style>
