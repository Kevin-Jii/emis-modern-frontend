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
const selectedCodes = ref<string[]>([]);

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

const traumaOptions = computed(() => dictionaryOptions('cspg', 'cspg_cod'));

// 将主表单中的创伤编码转换为弹窗复选数组，用于打开时回显。
function hydrateDraft() {
  const code = String(props.data.cspgCod ?? '').trim();
  selectedCodes.value = code ? [code] : [];
}

// 每次打开创伤评估时重新读取主表单，取消操作不会污染原始数据。
watch(() => props.modelValue, visible => {
  if (visible) hydrateDraft();
}, {immediate: true});

// 保留旧版复选框模拟单选的规则，多选时只保留最后点击的一项。
function changeTraumaSelection(values: unknown[]) {
  const codes = values.map(value => String(value));
  selectedCodes.value = codes.length > 1 ? [codes[codes.length - 1]] : codes;
}

// 关闭创伤评估并放弃尚未确认的选择。
function closeDialog() {
  emit('update:modelValue', false);
}

// 确认创伤评估并按旧字段契约返回创伤标志和创伤编码。
function confirmAssessment() {
  emit('confirm', {
    cspgCod: selectedCodes.value[0] || '',
    cspgFlg: '1'
  });
  closeDialog();
}
</script>

<template>
  <EmisDialog
    :model-value="modelValue"
    class="assessment-dialog"
    title="创伤标志"
    width="min(620px, calc(100vw - 24px))"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="assessment-title">创伤评估内容</div>
    <ElCheckboxGroup
      v-if="traumaOptions.length"
      v-model="selectedCodes"
      class="option-grid"
      size="small"
      @change="changeTraumaSelection"
    >
      <ElCheckbox
        v-for="option in traumaOptions"
        :key="preTriageOptionValue(option)"
        :value="preTriageOptionValue(option)"
        border
      >
        {{ preTriageOptionLabel(option) }}
      </ElCheckbox>
    </ElCheckboxGroup>
    <ElEmpty v-else description="当前项目未配置创伤评估字典" :image-size="44" />

    <template #footer>
      <ElButton size="small" @click="closeDialog">关闭</ElButton>
      <ElButton size="small" type="primary" @click="confirmAssessment">确定</ElButton>
    </template>
  </EmisDialog>
</template>

<style scoped>
.assessment-title { margin: -4px 0 10px; padding-bottom: 7px; border-bottom: 1px dashed #dcdfe6; color: #303133; font-size: 15px; font-weight: 650; text-align: center; }
.option-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
.option-grid :deep(.el-checkbox) { width: 100%; height: 30px; padding: 0 9px; margin: 0; overflow: hidden; }
.option-grid :deep(.el-checkbox__label) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
:deep(.el-empty) { padding: 10px 0 4px; }
:deep(.el-empty__description) { margin-top: 4px; }
@media (max-width: 520px) { .option-grid { grid-template-columns: 1fr; } }
</style>
