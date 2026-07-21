<script setup lang="ts">
import {computed} from 'vue';
import {EmisDialog} from '@emis/ui-vue';
import {ElButton, ElTable, ElTableColumn} from 'element-plus';
import {
  calculateBreathingScore,
  calculateHeartRateScore,
  calculateMewsScore,
  calculateSystolicPressureScore,
  calculateTemperatureScore,
  type MewsSource
} from '../triage-score';

type Props = {modelValue: boolean; data: MewsSource & {sbpdownNbr: number | null}};
const props = defineProps<Props>();
const emit = defineEmits<{'update:modelValue': [value: boolean]}>();

const rows = [
  {key: 'breNbr', label: '呼吸', n3: '≥30', n2: '21-29', n1: '15-20', zero: '9-14', p1: '', p2: '<9', p3: ''},
  {key: 'tmpNbr', label: '体温', n3: '', n2: '≥38.5', n1: '', zero: '35-38.4', p1: '', p2: '<35', p3: ''},
  {key: 'sbpupNbr', label: '收缩压', n3: '', n2: '≥200', n1: '', zero: '101-199', p1: '81-100', p2: '71-80', p3: '≤70'},
  {key: 'hrtRte', label: '心率', n3: '≥130', n2: '111-129', n1: '101-110', zero: '51-100', p1: '41-50', p2: '≤40', p3: ''},
  {key: 'senRctCod', label: '清醒程度', n3: '', n2: '', n1: '', zero: '清楚(A)', p1: '声音(V)', p2: '疼痛(P)', p3: '无反应(U)'}
];
const score = computed(() => calculateMewsScore(props.data));

// 关闭 MEWS 评分说明弹窗，不修改生命体征原值。
function closeDialog() {
  emit('update:modelValue', false);
}

// 计算每个检测项目当前命中的 MEWS 分值，用于高亮旧评分表对应单元格。
function rowScore(key: string) {
  if (key === 'tmpNbr') return calculateTemperatureScore(props.data.tmpNbr);
  if (key === 'hrtRte') return calculateHeartRateScore(props.data.hrtRte);
  if (key === 'breNbr') return calculateBreathingScore(props.data.breNbr);
  if (key === 'sbpupNbr') return calculateSystolicPressureScore(props.data.sbpupNbr);
  return Number(props.data.senRctCod || 0);
}

// 判断评分表单元格是否是当前生命体征对应的分值列。
function activeCell(row: Record<string, unknown>, columnScore: number) {
  return rowScore(String(row.key || '')) === columnScore;
}
</script>

<template>
  <EmisDialog :model-value="modelValue" title="MEWS评分" width="700px" :close-on-click-modal="false" @update:model-value="emit('update:modelValue', $event)">
    <div class="vital-summary">
      <span>体温：{{ data.tmpNbr ?? '/' }}℃</span><span>呼吸：{{ data.breNbr ?? '/' }}次/分</span>
      <span>血压：{{ data.sbpupNbr ?? '-' }}/{{ data.sbpdownNbr ?? '-' }}</span><span>心率：{{ data.hrtRte ?? '/' }}次/分</span>
    </div>
    <ElTable :data="rows" border size="small">
      <ElTableColumn prop="label" label="检测项目" width="90" />
      <ElTableColumn v-for="column in [{key:'n3',score:3},{key:'n2',score:2},{key:'n1',score:1},{key:'zero',score:0},{key:'p1',score:1},{key:'p2',score:2},{key:'p3',score:3}]" :key="column.key" :label="String(column.score)" min-width="74" align="center">
        <template #default="{row}"><span :class="{active: row[column.key] && activeCell(row, column.score)}">{{ row[column.key] }}</span></template>
      </ElTableColumn>
    </ElTable>
    <p class="mews-note">评分＜5分：多数不需住院；5-9分：病情变化危险增大；＞9分：死亡危险明显增加，需评估 ICU 治疗。</p>
    <div class="total-score">分值：<strong>{{ score }}</strong></div>
    <template #footer><ElButton size="small" @click="closeDialog">关闭</ElButton></template>
  </EmisDialog>
</template>

<style scoped>
.vital-summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 12px; color: #606266; font-size: 12px; }
.active { display: block; margin: -8px -12px; padding: 8px 12px; color: #0c68d6; background: #edf5fd; font-weight: 700; }
.mews-note { margin: 12px 0 0; color: #48647e; font-size: 12px; line-height: 1.6; }
.total-score { margin-top: 8px; font-size: 18px; }
.total-score strong { color: #ff8f1f; }
</style>
