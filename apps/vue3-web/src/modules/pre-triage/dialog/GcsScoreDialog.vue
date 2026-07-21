<script setup lang="ts">
import {computed, reactive, watch} from 'vue';
import {EmisDialog} from '@emis/ui-vue';
import {ElButton, ElRadio, ElRadioGroup} from 'element-plus';
import {calculateGcsScore, type GcsSource} from '../triage-score';

type Props = {modelValue: boolean; data: GcsSource};
const props = defineProps<Props>();
const emit = defineEmits<{'update:modelValue': [value: boolean]; confirm: [value: GcsSource & {gcsSco: number}]}>();
const draft = reactive<GcsSource>({eyeRctCod: '', lanRctCod: '', actRctCod: ''});
const groups = [
  {key: 'eyeRctCod', label: '睁眼反应', options: [{value: '4', label: '自动睁眼'}, {value: '3', label: '呼唤睁眼'}, {value: '2', label: '疼痛刺激睁眼'}, {value: '1', label: '无睁眼'}]},
  {key: 'lanRctCod', label: '语言反应', options: [{value: '5', label: '回答正确'}, {value: '4', label: '回答错误'}, {value: '3', label: '言语错乱'}, {value: '2', label: '只能发声'}, {value: '1', label: '无反应'}]},
  {key: 'actRctCod', label: '肢体运动', options: [{value: '6', label: '按吩咐动作'}, {value: '5', label: '定位疼痛'}, {value: '4', label: '逃避疼痛'}, {value: '3', label: '异常屈曲'}, {value: '2', label: '异常伸展'}, {value: '1', label: '无反应'}]}
] as const;
const totalScore = computed(() => calculateGcsScore(draft));

// 每次打开弹窗时复制当前 GCS 分项，取消时不会污染主表单。
watch(() => props.modelValue, visible => {
  if (visible) Object.assign(draft, props.data);
}, {immediate: true});

// 关闭 GCS 弹窗并丢弃尚未确认的分项修改。
function closeDialog() {
  emit('update:modelValue', false);
}

// 保存 GCS 三个分项和计算后的总分，保持旧页面确认后回写行为。
function confirmScore() {
  emit('confirm', {...draft, gcsSco: totalScore.value});
  closeDialog();
}
</script>

<template>
  <EmisDialog :model-value="modelValue" title="GCS评分" width="560px" :close-on-click-modal="false" @update:model-value="emit('update:modelValue', $event)">
    <div class="score-table">
      <section v-for="group in groups" :key="group.key"><strong>{{ group.label }}</strong><ElRadioGroup v-model="draft[group.key]"><ElRadio v-for="option in group.options" :key="option.value" :value="option.value"><b>{{ option.value }}</b>{{ option.label }}</ElRadio></ElRadioGroup></section>
    </div>
    <div class="total-score">总分：<strong>{{ totalScore }}</strong></div>
    <template #footer><ElButton size="small" @click="closeDialog">关闭</ElButton><ElButton size="small" type="primary" @click="confirmScore">确定</ElButton></template>
  </EmisDialog>
</template>

<style scoped>
.score-table { border: 1px solid #dcdfe6; }
.score-table section { display: grid; grid-template-columns: 110px 1fr; min-height: 72px; }
.score-table section + section { border-top: 1px solid #dcdfe6; }
.score-table section > strong { display: grid; place-items: center; color: #0c68d6; border-right: 1px solid #dcdfe6; }
.score-table :deep(.el-radio-group) { display: grid; grid-template-columns: repeat(2, 1fr); gap: 5px; padding: 10px 16px; }
.score-table :deep(.el-radio) { margin-right: 0; }
.score-table b { display: inline-block; width: 20px; color: #ff8f1f; }
.total-score { margin-top: 12px; font-size: 18px; }
.total-score strong { color: #ff8f1f; }
</style>
