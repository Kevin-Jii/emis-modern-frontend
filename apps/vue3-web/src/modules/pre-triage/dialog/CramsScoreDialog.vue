<script setup lang="ts">
import {computed, reactive, watch} from 'vue';
import {EmisDialog} from '@emis/ui-vue';
import {ElButton, ElRadio, ElRadioGroup} from 'element-plus';
import {calculateCramsScore, type CramsSource} from '../triage-score';

type Props = {modelValue: boolean; data: CramsSource};
const props = defineProps<Props>();
const emit = defineEmits<{'update:modelValue': [value: boolean]; confirm: [value: CramsSource & {cramsSco: number}]}>();
const draft = reactive<CramsSource>({cirLvlCod: '', breLvlCod: '', bdyLvlCod: '', sptLvlCod: '', lanLvlCod: ''});
const groups = [
  {key: 'cirLvlCod', label: '循环', options: [{value: '2', label: '毛细血管充盈正常'}, {value: '1', label: '充盈延迟'}, {value: '0', label: '无充盈'}]},
  {key: 'breLvlCod', label: '呼吸', options: [{value: '2', label: '正常'}, {value: '1', label: '费力或浅慢'}, {value: '0', label: '无自主呼吸'}]},
  {key: 'bdyLvlCod', label: '胸腹部', options: [{value: '2', label: '无压痛'}, {value: '1', label: '有压痛'}, {value: '0', label: '连枷胸或板状腹'}]},
  {key: 'sptLvlCod', label: '运动', options: [{value: '2', label: '正常'}, {value: '1', label: '只对疼痛反应'}, {value: '0', label: '无反应'}]},
  {key: 'lanLvlCod', label: '语言', options: [{value: '2', label: '正常'}, {value: '1', label: '错乱'}, {value: '0', label: '无可理解语言'}]}
] as const;
const totalScore = computed(() => calculateCramsScore(draft));

// 每次打开弹窗时复制当前 CRAMS 分项，避免取消操作改变主表单。
watch(() => props.modelValue, visible => {
  if (visible) Object.assign(draft, props.data);
}, {immediate: true});

// 关闭 CRAMS 弹窗并放弃未确认的分项修改。
function closeDialog() {
  emit('update:modelValue', false);
}

// 保存五个 CRAMS 分项和总分，保持旧页面确认后联动。
function confirmScore() {
  emit('confirm', {...draft, cramsSco: totalScore.value});
  closeDialog();
}
</script>

<template>
  <EmisDialog :model-value="modelValue" title="CRAMS评分" width="570px" :close-on-click-modal="false" @update:model-value="emit('update:modelValue', $event)">
    <div class="score-table">
      <section v-for="group in groups" :key="group.key"><strong>{{ group.label }}</strong><ElRadioGroup v-model="draft[group.key]"><ElRadio v-for="option in group.options" :key="option.value" :value="option.value"><b>{{ option.value }}</b>{{ option.label }}</ElRadio></ElRadioGroup></section>
    </div>
    <div class="total-score">总分：<strong>{{ totalScore }}</strong></div>
    <template #footer><ElButton size="small" @click="closeDialog">关闭</ElButton><ElButton size="small" type="primary" @click="confirmScore">确定</ElButton></template>
  </EmisDialog>
</template>

<style scoped>
.score-table { border: 1px solid #dcdfe6; }
.score-table section { display: grid; grid-template-columns: 100px 1fr; min-height: 58px; }
.score-table section + section { border-top: 1px solid #dcdfe6; }
.score-table section > strong { display: grid; place-items: center; color: #0c68d6; border-right: 1px solid #dcdfe6; }
.score-table :deep(.el-radio-group) { display: grid; grid-template-columns: repeat(3, 1fr); align-content: center; gap: 5px; padding: 8px 14px; }
.score-table :deep(.el-radio) { margin-right: 0; white-space: normal; }
.score-table b { display: inline-block; width: 18px; color: #ff8f1f; }
.total-score { margin-top: 12px; font-size: 18px; }
.total-score strong { color: #ff8f1f; }
</style>
