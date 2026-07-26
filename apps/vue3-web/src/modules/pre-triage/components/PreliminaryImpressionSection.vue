<script setup lang="ts">
import {ref, watch} from 'vue';
import {Plus, Search} from '@element-plus/icons-vue';
import {
  ElButton,
  ElFormItem,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElRadio,
  ElRadioGroup,
  ElSelect
} from 'element-plus';
import {
  createPreTriageImpression,
  preTriageOptionLabel,
  preTriageOptionValue,
  searchPreTriageImpressions,
  type PreTriageApiContext,
  type PreTriageDictionaryOption,
  type PreTriageImpression,
  type PreTriageRegistrationInput
} from '../pre-triage-api';
import {dictionaryOptions} from '../pre-triage-form';

const props = defineProps<{
  context: PreTriageApiContext;
  dictionaries: Record<string, PreTriageDictionaryOption[]>;
}>();
const emit = defineEmits<{error: [message: string]}>();
const form = defineModel<PreTriageRegistrationInput>({required: true});
const impressionMode = ref<'1' | '2'>('1');
const singleImpression = ref('');
const multipleImpressions = ref<string[]>([]);
const impressionOptions = ref<PreTriageImpression[]>([]);
const loading = ref(false);

// 将项目初步印象字典转换为远程下拉使用的统一数据结构。
function baseImpressionOptions() {
  return dictionaryOptions(props.dictionaries, 'cbxy_init', 'cbyx_init', 'cbyx').map(option => ({
    id: `dictionary:${option.id || preTriageOptionValue(option)}`,
    value: preTriageOptionLabel(option),
    source: 'dictionary' as const
  }));
}

// 患者回填、快速分诊联动或清空后，同步本组件的单选和多选显示状态。
function syncSelectionFromForm(value: string) {
  const impressions = value.split(',').filter(Boolean);
  const linkedByQuickTriage = form.value.quickTriage.some(code => code === '3' || code === '10');
  impressionMode.value = linkedByQuickTriage || impressions.length > 1 ? '2' : '1';
  singleImpression.value = impressionMode.value === '1' ? impressions[0] || '' : '';
  multipleImpressions.value = impressionMode.value === '2' ? impressions : [];
}

// 切换初步印象单选/多选模式，并同步后端逗号分隔字段。
function changeImpressionMode(value: string | number | boolean | undefined) {
  const mode = String(value) === '2' ? '2' : '1';
  impressionMode.value = mode;
  if (mode === '1') {
    singleImpression.value = multipleImpressions.value[0] || form.value.preDgnCod.split(',')[0] || '';
    multipleImpressions.value = [];
    form.value.preDgnCod = singleImpression.value;
    return;
  }
  multipleImpressions.value = singleImpression.value
    ? [singleImpression.value]
    : form.value.preDgnCod.split(',').filter(Boolean);
  singleImpression.value = '';
  form.value.preDgnCod = multipleImpressions.value.join(',');
}

// 初步印象选项变化后同步主表单，单选保存文本，多选保存逗号分隔文本。
function changeImpressionSelection() {
  form.value.preDgnCod = impressionMode.value === '1'
    ? singleImpression.value
    : multipleImpressions.value.join(',');
}

// 调用真实初步印象检索接口；短输入在非回车场景继续使用项目基础字典。
async function searchImpressions(query: string, force = false) {
  const condition = query.trim();
  if (!force && condition.length <= 1) {
    impressionOptions.value = baseImpressionOptions();
    return;
  }
  loading.value = true;
  try {
    impressionOptions.value = await searchPreTriageImpressions(props.context, condition);
  } catch (error) {
    emit('error', error instanceof Error ? error.message : '初步印象检索失败');
  } finally {
    loading.value = false;
  }
}

// 调用真实新增接口创建初步印象，成功后立即选中并回写登记表单。
async function addImpression() {
  try {
    const result = await ElMessageBox.prompt('请输入初步印象', '新增初步印象', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      inputValidator: value => {
        const length = value.trim().length;
        return length > 0 && length <= 255 ? true : '初步印象必须为 1 至 255 个字符';
      }
    });
    const created = await createPreTriageImpression(props.context, result.value);
    if (!impressionOptions.value.some(option => option.id === created.id)) impressionOptions.value.push(created);
    if (impressionMode.value === '1') singleImpression.value = created.value;
    else if (!multipleImpressions.value.includes(created.value)) multipleImpressions.value.push(created.value);
    changeImpressionSelection();
    ElMessage.success('初步印象新增成功');
  } catch (error) {
    if (error === 'cancel' || error === 'close') return;
    emit('error', error instanceof Error ? error.message : '新增初步印象失败');
  }
}

// 获取当前输入文本，供回车键强制调用后端检索接口。
function currentImpressionQuery() {
  return impressionMode.value === '1' ? singleImpression.value : multipleImpressions.value.at(-1) || '';
}

watch(
  [() => form.value.preDgnCod, () => form.value.quickTriage.join(',')],
  ([impressions]) => syncSelectionFromForm(impressions),
  {immediate: true}
);
watch(() => props.dictionaries, () => { impressionOptions.value = baseImpressionOptions(); }, {deep: true, immediate: true});
</script>

<template>
  <section class="impression-row">
    <ElFormItem label="初步印象选择">
      <ElRadioGroup :model-value="impressionMode" @update:model-value="changeImpressionMode">
        <ElRadio value="1">单选</ElRadio>
        <ElRadio value="2">多选</ElRadio>
      </ElRadioGroup>
    </ElFormItem>
    <ElFormItem label="初步印象" prop="preDgnCod">
      <ElSelect v-if="impressionMode === '1'" v-model="singleImpression" filterable remote allow-create default-first-option :loading="loading" :remote-method="query => searchImpressions(query)" placeholder="输入后回车检索" @change="changeImpressionSelection" @keyup.enter.stop="searchImpressions(currentImpressionQuery(), true)"><ElOption v-for="option in impressionOptions" :key="option.id" :label="option.value" :value="option.value" /></ElSelect>
      <ElSelect v-else v-model="multipleImpressions" multiple filterable remote allow-create default-first-option :loading="loading" :remote-method="query => searchImpressions(query)" placeholder="输入后回车检索" @change="changeImpressionSelection" @keyup.enter.stop="searchImpressions(currentImpressionQuery(), true)"><ElOption v-for="option in impressionOptions" :key="option.id" :label="option.value" :value="option.value" /></ElSelect>
      <ElButton :icon="Search" :loading="loading" title="检索初步印象" @click="searchImpressions(currentImpressionQuery(), true)" />
      <ElButton :icon="Plus" title="新增初步印象" @click="addImpression" />
    </ElFormItem>
  </section>
</template>

<style scoped>
.impression-row { display: grid; grid-template-columns: 220px minmax(360px, 680px); justify-content: start; gap: 8px; padding-top: 5px; }
.impression-row :deep(.el-form-item:last-child .el-form-item__content) { display: grid; grid-template-columns: minmax(0, 1fr) 32px 32px; gap: 5px; }
@media (max-width: 1050px) { .impression-row { grid-template-columns: minmax(180px, 220px) minmax(320px, 1fr); } }
</style>
