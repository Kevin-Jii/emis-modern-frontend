<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {EmisDialog} from '@emis/ui-vue';
import {ElButton, ElCheckbox, ElCheckboxGroup, ElEmpty} from 'element-plus';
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
const selectedPrimaryCodes = ref<string[]>([]);
const selectedSubCodes = ref<string[]>([]);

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

const breathingOptions = computed(() => dictionaryOptions('hxknzb'));
const breathingSubOptions = computed(() => dictionaryOptions('hxknzb_sub'));
const showSubAssessment = computed(() => selectedPrimaryCodes.value[0] === '0');

// 从主表单复制呼吸困难主指标和子指标，供本次弹窗编辑。
function hydrateDraft() {
  const primaryCode = String(props.data.hxknCod ?? '').trim();
  selectedPrimaryCodes.value = primaryCode ? [primaryCode] : [];
  selectedSubCodes.value = splitCodes(props.data.hxknSubCod);
}

// 每次打开呼吸困难评估时重新回显，确保取消操作不修改主表单。
watch(() => props.modelValue, visible => {
  if (visible) hydrateDraft();
}, {immediate: true});

// 主指标不是“疑肺栓塞”(编码 0)时清空指标内涵，保留旧版子项联动。
watch(() => selectedPrimaryCodes.value[0], primaryCode => {
  if (primaryCode !== '0') selectedSubCodes.value = [];
});

// 保留旧版复选框模拟单选的规则，多选时只保留最后点击的主指标。
function changePrimarySelection(values: unknown[]) {
  const codes = values.map(value => String(value));
  selectedPrimaryCodes.value = codes.length > 1 ? [codes[codes.length - 1]] : codes;
}

// 关闭呼吸困难评估并放弃尚未确认的选择。
function closeDialog() {
  emit('update:modelValue', false);
}

// 确认呼吸困难评估并返回主指标、标志及逗号分隔的指标内涵。
function confirmAssessment() {
  emit('confirm', {
    hxknCod: selectedPrimaryCodes.value[0] || '',
    hxknFlg: '1',
    hxknSubCod: selectedSubCodes.value.join(',')
  });
  closeDialog();
}
</script>

<template>
  <EmisDialog
    :model-value="modelValue"
    class="assessment-dialog"
    title="呼吸困难"
    width="min(640px, calc(100vw - 24px))"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="assessment-title">呼吸困难评估内容</div>
    <section class="assessment-section">
      <strong>危急征象 / 高风险指标</strong>
      <ElCheckboxGroup
        v-if="breathingOptions.length"
        v-model="selectedPrimaryCodes"
        class="option-grid"
        size="small"
        @change="changePrimarySelection"
      >
        <ElCheckbox
          v-for="option in breathingOptions"
          :key="preTriageOptionValue(option)"
          :value="preTriageOptionValue(option)"
          border
        >
          {{ preTriageOptionLabel(option) }}
        </ElCheckbox>
      </ElCheckboxGroup>
      <ElEmpty v-else description="当前项目未配置呼吸困难指标字典" :image-size="42" />
    </section>

    <section v-if="showSubAssessment" class="assessment-section sub-section">
      <strong>指标内涵</strong>
      <ElCheckboxGroup v-if="breathingSubOptions.length" v-model="selectedSubCodes" class="option-grid" size="small">
        <ElCheckbox
          v-for="option in breathingSubOptions"
          :key="preTriageOptionValue(option)"
          :value="preTriageOptionValue(option)"
          border
        >
          {{ preTriageOptionLabel(option) }}
        </ElCheckbox>
      </ElCheckboxGroup>
      <ElEmpty v-else description="当前项目未配置呼吸困难指标内涵字典" :image-size="42" />
    </section>

    <template #footer>
      <ElButton size="small" @click="closeDialog">关闭</ElButton>
      <ElButton size="small" type="primary" @click="confirmAssessment">确定</ElButton>
    </template>
  </EmisDialog>
</template>

<style scoped>
.assessment-title { margin: -4px 0 9px; padding-bottom: 7px; border-bottom: 1px dashed #dcdfe6; color: #303133; font-size: 15px; font-weight: 650; text-align: center; }
.assessment-section > strong { display: block; margin-bottom: 7px; color: #4a596b; font-size: 12px; }
.sub-section { margin-top: 11px; padding-top: 10px; border-top: 1px solid #ebeef5; }
.option-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
.option-grid :deep(.el-checkbox) { width: 100%; min-height: 30px; height: auto; padding: 4px 9px; margin: 0; }
.option-grid :deep(.el-checkbox__label) { line-height: 18px; white-space: normal; }
:deep(.el-empty) { padding: 8px 0 3px; }
:deep(.el-empty__description) { margin-top: 3px; }
@media (max-width: 520px) { .option-grid { grid-template-columns: 1fr; } }
</style>
