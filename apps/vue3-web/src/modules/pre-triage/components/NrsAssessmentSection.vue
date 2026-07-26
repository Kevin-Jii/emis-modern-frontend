<script setup lang="ts">
import {computed} from 'vue';
import {
  NRSBas,
  NRSCritically,
  NRSFacial,
  NRSFlacc,
  NRSPainad,
  NRSScale,
  NRSVas,
  NRSVrs
} from '@emis/ui-vue';
import {ElFormItem, ElRadio, ElRadioGroup} from 'element-plus';
import type {PreTriageDictionaryOption, PreTriageRegistrationInput} from '../pre-triage-api';
import {dictionaryOptions} from '../pre-triage-form';
import {createNrsTableGroups, getNrsPainLevel, NRS_TYPE_OPTIONS} from '../pre-triage-nrs';

const props = defineProps<{dictionaries: Record<string, PreTriageDictionaryOption[]>}>();
const form = defineModel<PreTriageRegistrationInput>({required: true});
const tableGroups = computed(() => createNrsTableGroups(props.dictionaries, form.value.nrsType));
const vrsOptions = computed(() => dictionaryOptions(props.dictionaries, 'xtpg_ttpf_vrs_cod'));
const painLevel = computed(() => getNrsPainLevel(form.value.nrsSco));

// 切换 NRS 评分类型时清除上一量表分值和分项，避免不同量表的数据混合保存。
function changeNrsType(value: string | number | boolean | undefined) {
  form.value.nrsType = String(value ?? '0');
  form.value.nrsSco = null;
  form.value.nrsXmbg = '';
}

// 接收跨框架 Web Component 的评分结果，并仅回写旧接口使用的分值和分项字段。
function updateNrsScore(value: Record<string, unknown>) {
  const rawScore = value.nrsSco;
  const score = rawScore === '' || rawScore === null || rawScore === undefined ? Number.NaN : Number(rawScore);
  form.value.nrsSco = Number.isFinite(score) ? score : null;
  form.value.nrsXmbg = String(value.nrsXmbg ?? '');
}
</script>

<template>
  <section class="form-section nrs-assessment-section">
    <h3>NRS评分</h3>
    <ElFormItem label="NRS评分类型" prop="nrsType" required class="type-field">
      <ElRadioGroup :model-value="form.nrsType" @update:model-value="changeNrsType">
        <ElRadio v-for="item in NRS_TYPE_OPTIONS" :key="item.value" :value="item.value">{{ item.label }}</ElRadio>
      </ElRadioGroup>
    </ElFormItem>

    <ElFormItem label="NRS评分" class="score-field">
      <div class="score-control">
        <NRSScale v-if="form.nrsType === '0'" :model-value="form" @update:model-value="updateNrsScore" />
        <NRSFacial v-else-if="form.nrsType === '1'" :model-value="form" @update:model-value="updateNrsScore" />
        <NRSVrs v-else-if="form.nrsType === '2'" :model-value="form" :options="vrsOptions" @update:model-value="updateNrsScore" />
        <NRSVas v-else-if="form.nrsType === '3'" :model-value="form" @update:model-value="updateNrsScore" />
        <NRSBas v-else-if="form.nrsType === '4'" :model-value="form" :groups="tableGroups" @update:model-value="updateNrsScore" />
        <NRSFlacc v-else-if="form.nrsType === '5'" :model-value="form" :groups="tableGroups" @update:model-value="updateNrsScore" />
        <NRSPainad v-else-if="form.nrsType === '6'" :model-value="form" :groups="tableGroups" @update:model-value="updateNrsScore" />
        <NRSCritically v-else :model-value="form" :groups="tableGroups" @update:model-value="updateNrsScore" />
      </div>
    </ElFormItem>

    <ElFormItem label="疼痛程度" class="pain-level-field">
      <strong :style="{color: painLevel.color}">{{ painLevel.label }}</strong>
      <span class="pain-score">{{ form.nrsSco ?? '--' }}分</span>
    </ElFormItem>
  </section>
</template>

<style scoped>
.form-section { margin-top: 4px; padding-top: 5px; border-top: 1px dashed #dfe5ec; }
h3 { margin: 0 0 4px; color: #405167; font-size: 12px; line-height: 18px; }
.type-field { margin-bottom: 4px; }
.type-field :deep(.el-radio-group) { display: flex; min-height: 28px; align-items: center; flex-wrap: wrap; gap: 2px 16px; }
.type-field :deep(.el-radio) { height: 26px; margin-right: 0; }
.type-field :deep(.el-radio__label) { padding-left: 5px; font-size: 11px; }
.score-field { min-height: 66px; margin-bottom: 2px; }
.score-field :deep(.el-form-item__content) { display: block; min-width: 0; }
.score-control { width: 100%; min-width: 0; padding: 2px 0 3px; }
.pain-level-field { margin-bottom: 2px; }
.pain-level-field strong { min-width: 72px; font-size: 12px; }
.pain-score { margin-left: 12px; color: #687386; }
:deep(emis-nrs-score) { width: 100%; --emis-primary: #0c68d6; }
</style>
