<script setup lang="ts">
import {computed, reactive, ref, watch} from 'vue';
import {ElButton, ElDatePicker, ElForm, ElFormItem, ElInput, ElMessage, ElMessageBox, ElOption, ElSelect, ElTable, ElTableColumn} from 'element-plus';
import type {PatientDetailApiContext, PatientDetailRow} from './patient-detail-api';
import {
  createPatientHealthEducation,
  deletePatientHealthEducation,
  getPatientHealthEducationCatalog,
  type PatientHealthEducationCatalogNode,
  type PatientHealthEducationOption
} from './patient-detail-write-api';

const props = defineProps<{
  context: PatientDetailApiContext;
  emgSeq: string | number;
  rows: PatientDetailRow[];
}>();

const emit = defineEmits<{
  reload: [];
}>();

const catalogError = ref('');
const saving = ref(false);
const deletingKey = ref('');
const tree = ref<PatientHealthEducationCatalogNode[]>([]);
const options = ref<Record<string, PatientHealthEducationOption[]>>({});
const selectedItemId = ref('');
const form = reactive({
  eduDat: '',
  eduCont: '',
  eduItem: '',
  eduObj: '',
  eduTime: '',
  eduMethod: '',
  eduRes: '',
  eduOther: ''
});

const itemOptions = computed(() => flattenCatalog(tree.value).filter(node => !node.disabled));

function flattenCatalog(nodes: PatientHealthEducationCatalogNode[]): PatientHealthEducationCatalogNode[] {
  return nodes.flatMap(node => [node, ...flattenCatalog(node.children || [])]);
}

function optionLabel(item: PatientHealthEducationOption) {
  return item.info || item.infocode || '';
}

function optionValue(item: PatientHealthEducationOption) {
  return item.info || item.infocode || '';
}

function cell(row: PatientDetailRow, keys: string[]) {
  for (const key of keys) {
    const value = row[key];
    if (value !== null && value !== undefined && String(value) !== '') return String(value);
  }
  return '';
}

function nowText() {
  const date = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

async function loadCatalog() {
  catalogError.value = '';
  try {
    const catalog = await getPatientHealthEducationCatalog(props.context);
    tree.value = catalog.tree;
    options.value = catalog.options;
  } catch (error) {
    tree.value = [];
    options.value = {};
    catalogError.value = error instanceof Error ? error.message : '健康宣教目录加载失败';
  }
}

function applyCatalogItem(itemId: string) {
  const item = itemOptions.value.find(node => node.id === itemId);
  form.eduItem = item?.label || itemId;
  if (item?.content) form.eduCont = item.content;
}

async function saveEducation() {
  saving.value = true;
  try {
    await createPatientHealthEducation(props.context, props.emgSeq, {...form, eduDat: form.eduDat || nowText()});
    ElMessage.success('健康宣教已保存');
    selectedItemId.value = '';
    Object.assign(form, {eduDat: nowText(), eduCont: '', eduItem: '', eduObj: '', eduTime: '', eduMethod: '', eduRes: '', eduOther: ''});
    emit('reload');
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '健康宣教保存失败');
  } finally {
    saving.value = false;
  }
}

async function removeEducation(row: PatientDetailRow) {
  const educationId = cell(row, ['eduSeq', 'educationId']);
  const version = Number(row.version);
  if (!educationId || !Number.isInteger(version) || version <= 0) {
    ElMessage.error('当前宣教记录缺少 eduSeq 或 version，无法删除');
    return;
  }
  try {
    await ElMessageBox.confirm('确认删除这条健康宣教记录？', '删除健康宣教', {type: 'warning'});
  } catch {
    return;
  }
  deletingKey.value = educationId;
  try {
    await deletePatientHealthEducation(props.context, props.emgSeq, educationId, version);
    ElMessage.success('健康宣教已删除');
    emit('reload');
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '健康宣教删除失败');
  } finally {
    deletingKey.value = '';
  }
}

watch(() => [props.context.projectId, props.emgSeq], () => {
  form.eduDat = nowText();
  void loadCatalog();
}, {immediate: true});
</script>

<template>
  <section class="education-panel">
    <p v-if="catalogError" class="panel-error">{{ catalogError }}。仍可手工填写宣教内容后提交。</p>
    <ElForm class="education-form" label-position="top" @submit.prevent="saveEducation">
      <ElFormItem label="宣教时间" required>
        <ElDatePicker v-model="form.eduDat" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" placeholder="选择宣教时间" />
      </ElFormItem>
      <ElFormItem label="宣教项目">
        <ElSelect v-model="selectedItemId" filterable allow-create default-first-option clearable placeholder="选择或输入宣教项目" @change="applyCatalogItem">
          <ElOption v-for="item in itemOptions" :key="item.id" :label="item.label" :value="item.id" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="宣教内容" required>
        <ElInput v-model="form.eduCont" type="textarea" :rows="2" maxlength="2000" />
      </ElFormItem>
      <ElFormItem label="宣教对象" required>
        <ElSelect v-model="form.eduObj" filterable allow-create default-first-option clearable>
          <ElOption v-for="item in options.jydx || []" :key="optionValue(item)" :label="optionLabel(item)" :value="optionValue(item)" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="宣教时机" required>
        <ElSelect v-model="form.eduTime" filterable allow-create default-first-option clearable>
          <ElOption v-for="item in options.jysj || []" :key="optionValue(item)" :label="optionLabel(item)" :value="optionValue(item)" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="宣教方法" required>
        <ElSelect v-model="form.eduMethod" filterable allow-create default-first-option clearable>
          <ElOption v-for="item in options.jyff || []" :key="optionValue(item)" :label="optionLabel(item)" :value="optionValue(item)" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="宣教效果" required>
        <ElSelect v-model="form.eduRes" filterable allow-create default-first-option clearable>
          <ElOption v-for="item in options.jyxg || []" :key="optionValue(item)" :label="optionLabel(item)" :value="optionValue(item)" />
        </ElSelect>
      </ElFormItem>
      <ElFormItem label="备注">
        <ElInput v-model="form.eduOther" maxlength="2000" />
      </ElFormItem>
      <ElButton type="primary" native-type="submit" :loading="saving">保存宣教</ElButton>
    </ElForm>
    <ElTable :data="rows" stripe border empty-text="暂无健康宣教">
      <ElTableColumn label="内容" min-width="180"><template #default="scope">{{ cell(scope.row, ['eduCont', 'title', 'content', 'educationName']) }}</template></ElTableColumn>
      <ElTableColumn label="对象" min-width="90"><template #default="scope">{{ cell(scope.row, ['eduObj']) }}</template></ElTableColumn>
      <ElTableColumn label="时间" min-width="150"><template #default="scope">{{ cell(scope.row, ['eduDat', 'createdAt', 'educationTime', 'createTime']) }}</template></ElTableColumn>
      <ElTableColumn label="操作" width="80">
        <template #default="scope">
          <ElButton link type="danger" :loading="deletingKey === cell(scope.row, ['eduSeq'])" @click="removeEducation(scope.row)">删除</ElButton>
        </template>
      </ElTableColumn>
    </ElTable>
  </section>
</template>

<style scoped>
.education-panel { display: grid; gap: 12px; }
.education-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 12px; }
.panel-error { margin: 0; color: #b42318; font-size: 12px; }
@media (max-width: 720px) {
  .education-form { grid-template-columns: 1fr; }
}
</style>
