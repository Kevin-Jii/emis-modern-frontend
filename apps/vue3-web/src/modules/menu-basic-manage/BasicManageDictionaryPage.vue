<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import {
  ElAlert,
  ElButton,
  ElEmpty,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElSelect,
  ElTable,
  ElTableColumn,
  ElTag,
} from 'element-plus';
import type { AuthUser } from '@emis/shared-store';
import { EmisDialog } from '@emis/ui-vue';
import {
  createAdminResource,
  deleteAdminResource,
  getAdminResourcePermissions,
  listAdminResource,
  type AdminResourcePermission,
  type BasicManageApiContext,
  type DictionaryItem,
  type DictionaryItemInput,
  type DictionaryType,
  type DictionaryTypeInput
} from './basic-manage-api';

type Props = {
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
  user?: AuthUser | null;
};

const props = defineProps<Props>();
const apiContext = computed<BasicManageApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  accessToken: props.accessToken
}));

const dictionaryTypes = ref<DictionaryType[]>([]);
const dictionaryItems = ref<DictionaryItem[]>([]);
const selectedTypeCode = ref('');
const typeFilter = ref('');
const itemFilter = ref('');
const isLoading = ref(false);
const isSaving = ref(false);
const errorMessage = ref('');
const permissions = ref<AdminResourcePermission[]>([]);
const typeDialogVisible = ref(false);
const itemDialogVisible = ref(false);
const typeFormRef = ref<InstanceType<typeof ElForm>>();
const itemFormRef = ref<InstanceType<typeof ElForm>>();

const typeForm = reactive<DictionaryTypeInput>(createTypeForm());
const itemForm = reactive<DictionaryItemInput>(createItemForm());

const typeRules = {
  dictName: [{ required: true, message: '请输入字典名称', trigger: 'blur' }],
  dictType: [{ required: true, message: '请输入字典类型编码', trigger: 'blur' }]
};
const itemRules = {
  dictLabel: [{ required: true, message: '请输入字典标签', trigger: 'blur' }],
  dictValue: [{ required: true, message: '请输入字典值', trigger: 'blur' }]
};

const dictionaryPermission = computed(() => permissions.value.find(item => item.key === 'dictionaries'));
const itemPermission = computed(() => permissions.value.find(item => item.key === 'dictionary-items'));
const canRead = computed(() => Boolean(dictionaryPermission.value?.permissions.read && itemPermission.value?.permissions.read));
const canCreateType = computed(() => Boolean(dictionaryPermission.value?.permissions.create));
const canCreateItem = computed(() => Boolean(itemPermission.value?.permissions.create && selectedTypeCode.value));
const filteredTypes = computed(() => {
  const keyword = typeFilter.value.trim().toLowerCase();
  if (!keyword) return dictionaryTypes.value;
  return dictionaryTypes.value.filter(item => `${item.dict_name} ${item.dict_type}`.toLowerCase().includes(keyword));
});
const selectedType = computed(() => dictionaryTypes.value.find(item => item.dict_type === selectedTypeCode.value));
const visibleItems = computed(() => {
  const keyword = itemFilter.value.trim().toLowerCase();
  return dictionaryItems.value.filter(item => {
    if (item.dict_type !== selectedTypeCode.value) return false;
    if (!keyword) return true;
    return `${item.dict_label} ${item.dict_value} ${item.dict_code}`.toLowerCase().includes(keyword);
  });
});

function createTypeForm(): DictionaryTypeInput {
  return { dictName: '', dictType: '', status: '0', remark: '' };
}

function createItemForm(): DictionaryItemInput {
  return { dictSort: 0, dictLabel: '', dictValue: '', dictType: '', status: '0', remark: '' };
}

function setForm<T extends object>(target: T, value: T) {
  Object.assign(target, value);
}

function permissionFor(resource: string) {
  return permissions.value.find(item => item.key === resource)?.permissions;
}

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function statusLabel(status: string) {
  return status === '0' ? '正常' : '停用';
}

function statusType(status: string) {
  return status === '0' ? 'success' : 'info';
}

async function loadDictionaryData() {
  isLoading.value = true;
  errorMessage.value = '';
  try {
    permissions.value = await getAdminResourcePermissions(apiContext.value);
    if (!canRead.value) {
      errorMessage.value = '当前账号没有数据字典查询权限';
      return;
    }
    const [types, items] = await Promise.all([
      listAdminResource<DictionaryType>(apiContext.value, 'dictionaries'),
      listAdminResource<DictionaryItem>(apiContext.value, 'dictionary-items')
    ]);
    dictionaryTypes.value = types;
    dictionaryItems.value = items;
    if (!selectedTypeCode.value || !types.some(item => item.dict_type === selectedTypeCode.value)) {
      selectedTypeCode.value = types[0]?.dict_type || '';
    }
  } catch (error) {
    errorMessage.value = errorText(error, '数据字典请求失败');
  } finally {
    isLoading.value = false;
  }
}

function openTypeDialog() {
  setForm(typeForm, createTypeForm());
  typeDialogVisible.value = true;
}

function openItemDialog() {
  setForm(itemForm, { ...createItemForm(), dictType: selectedTypeCode.value });
  itemDialogVisible.value = true;
}

async function submitType() {
  if (isSaving.value || !canCreateType.value) return;
  const valid = await typeFormRef.value?.validate().catch(() => false);
  if (!valid) return;
  isSaving.value = true;
  try {
    await createAdminResource(apiContext.value, 'dictionaries', typeForm);
    typeDialogVisible.value = false;
    ElMessage.success('字典类型已创建');
    await loadDictionaryData();
  } catch (error) {
    errorMessage.value = errorText(error, '字典类型创建失败');
  } finally {
    isSaving.value = false;
  }
}

async function submitItem() {
  if (isSaving.value || !canCreateItem.value) return;
  const valid = await itemFormRef.value?.validate().catch(() => false);
  if (!valid) return;
  isSaving.value = true;
  try {
    await createAdminResource(apiContext.value, 'dictionary-items', itemForm);
    itemDialogVisible.value = false;
    ElMessage.success('字典数据已创建');
    await loadDictionaryData();
  } catch (error) {
    errorMessage.value = errorText(error, '字典数据创建失败');
  } finally {
    isSaving.value = false;
  }
}

async function removeType(type: DictionaryType) {
  if (!permissionFor('dictionaries')?.delete) return;
  const hasItems = dictionaryItems.value.some(item => item.dict_type === type.dict_type);
  const message = hasItems ? '该字典类型仍有字典数据，删除后这些数据将失去所属类型。确认继续？' : '确认作废该字典类型？';
  try {
    await ElMessageBox.confirm(message, '作废确认', { type: 'warning', confirmButtonText: '确认作废', cancelButtonText: '取消' });
    await deleteAdminResource(apiContext.value, 'dictionaries', type.dict_id);
    ElMessage.success('字典类型已作废');
    await loadDictionaryData();
  } catch (error) {
    if (error === 'cancel' || error === 'close') return;
    errorMessage.value = errorText(error, '字典类型作废失败');
  }
}

async function removeItem(item: DictionaryItem) {
  if (!permissionFor('dictionary-items')?.delete) return;
  try {
    await ElMessageBox.confirm(`确认作废“${item.dict_label}”？`, '作废确认', { type: 'warning', confirmButtonText: '确认作废', cancelButtonText: '取消' });
    await deleteAdminResource(apiContext.value, 'dictionary-items', item.dict_code);
    ElMessage.success('字典数据已作废');
    await loadDictionaryData();
  } catch (error) {
    if (error === 'cancel' || error === 'close') return;
    errorMessage.value = errorText(error, '字典数据作废失败');
  }
}

function selectType(type: DictionaryType) {
  selectedTypeCode.value = type.dict_type;
  itemFilter.value = '';
}

onMounted(() => {
  void loadDictionaryData();
});
</script>

<template>
  <section class="basic-dictionary-page">
    <div class="page-actions">
      <ElButton :loading="isLoading" @click="loadDictionaryData">刷新</ElButton>
      <ElButton type="primary" :disabled="!canCreateType" @click="openTypeDialog">新增类型</ElButton>
    </div>

    <ElAlert v-if="errorMessage" class="page-error" type="error" :closable="false" :title="errorMessage" />

    <div v-if="isLoading" class="loading-state" role="status">正在读取数据字典</div>
    <div v-else-if="!canRead && !errorMessage" class="loading-state">当前账号没有数据字典查询权限</div>
    <div v-else class="dictionary-workspace">
      <aside class="type-panel">
        <div class="panel-heading">
          <div>
            <strong>字典类型</strong>
            <span>{{ filteredTypes.length }} 项</span>
          </div>
          <ElInput v-model="typeFilter" clearable placeholder="筛选名称或编码" />
        </div>
        <div class="type-list" role="tree" aria-label="字典类型列表">
          <button v-for="type in filteredTypes" :key="type.dict_id" class="type-row"
            :class="{ selected: type.dict_type === selectedTypeCode }" type="button" @click="selectType(type)">
            <span class="type-row-copy">
              <strong>{{ type.dict_name }}</strong>
              <small>{{ type.dict_type }}</small>
            </span>
            <ElTag size="small" :type="statusType(type.status)">{{ statusLabel(type.status) }}</ElTag>
          </button>
          <ElEmpty v-if="filteredTypes.length === 0" :image-size="56" description="暂无字典类型" />
        </div>
      </aside>

      <section class="item-panel">
        <header class="item-heading">
          <div>
            <h2>{{ selectedType?.dict_name || '请选择字典类型' }}</h2>
            <p v-if="selectedType">编码 {{ selectedType.dict_type }} · {{ visibleItems.length }} 项数据</p>
            <p v-else>从左侧选择一个字典类型查看数据</p>
          </div>
          <div class="item-actions">
            <ElInput v-model="itemFilter" clearable :disabled="!selectedType" placeholder="筛选标签、值或编码" />
            <ElButton type="primary" :disabled="!canCreateItem" @click="openItemDialog">新增数据</ElButton>
          </div>
        </header>

        <ElTable v-if="selectedType" class="item-table" :data="visibleItems" row-key="dict_code" border stripe
          empty-text="该字典类型暂无数据">
          <ElTableColumn type="index" label="#" width="56" />
          <ElTableColumn prop="dict_label" label="标签" min-width="180" show-overflow-tooltip />
          <ElTableColumn prop="dict_value" label="值" min-width="180" show-overflow-tooltip />
          <ElTableColumn prop="dict_sort" label="排序" width="80" />
          <ElTableColumn label="状态" width="100">
            <template #default="{ row }">
              <ElTag size="small" :type="statusType(row.status)">{{ statusLabel(row.status) }}</ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn prop="remark" label="说明" min-width="180" show-overflow-tooltip />
          <ElTableColumn label="操作" width="100" fixed="right">
            <template #default="{ row }">
              <ElButton v-if="itemPermission?.permissions.delete" link type="danger"
                @click="removeItem(row as unknown as DictionaryItem)">作废</ElButton>
              <span v-else class="muted-action">无操作</span>
            </template>
          </ElTableColumn>
        </ElTable>
        <div v-else class="empty-selection">选择左侧字典类型后查看数据</div>
      </section>
    </div>

    <EmisDialog v-model="typeDialogVisible" title="新增字典类型" width="min(480px, calc(100vw - 32px))">
      <ElForm ref="typeFormRef" :model="typeForm" :rules="typeRules" label-width="100px">
        <ElFormItem label="字典名称" prop="dictName">
          <ElInput v-model="typeForm.dictName" maxlength="100" />
        </ElFormItem>
        <ElFormItem label="类型编码" prop="dictType">
          <ElInput v-model="typeForm.dictType" maxlength="100" />
        </ElFormItem>
        <ElFormItem label="状态">
          <ElSelect v-model="typeForm.status">
            <ElOption label="正常" value="0" />
            <ElOption label="停用" value="1" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="说明">
          <ElInput v-model="typeForm.remark" type="textarea" :rows="3" maxlength="200" show-word-limit />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="typeDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="isSaving" @click="submitType">创建</ElButton>
      </template>
    </EmisDialog>

    <EmisDialog v-model="itemDialogVisible" title="新增字典数据" width="min(480px, calc(100vw - 32px))">
      <ElForm ref="itemFormRef" :model="itemForm" :rules="itemRules" label-width="100px">
        <ElFormItem label="所属类型">
          <ElInput v-model="itemForm.dictType" disabled />
        </ElFormItem>
        <ElFormItem label="标签" prop="dictLabel">
          <ElInput v-model="itemForm.dictLabel" maxlength="100" />
        </ElFormItem>
        <ElFormItem label="值" prop="dictValue">
          <ElInput v-model="itemForm.dictValue" maxlength="100" />
        </ElFormItem>
        <ElFormItem label="排序">
          <ElInput v-model.number="itemForm.dictSort" type="number" min="0" />
        </ElFormItem>
        <ElFormItem label="状态">
          <ElSelect v-model="itemForm.status">
            <ElOption label="正常" value="0" />
            <ElOption label="停用" value="1" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="说明">
          <ElInput v-model="itemForm.remark" type="textarea" :rows="3" maxlength="200" show-word-limit />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="itemDialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="isSaving" @click="submitItem">创建</ElButton>
      </template>
    </EmisDialog>
  </section>
</template>

<style scoped>
.basic-dictionary-page {
  display: flex;
  min-width: 0;
  min-height: 100%;
  flex-direction: column;
  color: #172033;
  background: #fff;
}

.page-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 24px;
  border-bottom: 1px solid #e2e8f0;
  background: #fff;
}

h2 {
  margin: 0;
  color: #1e293b;
  font-weight: 700;
  line-height: 1.3;
}

h2 {
  font-size: 17px;
}

.item-heading p {
  margin: 5px 0 0;
  color: #64748b;
  font-size: 12px;
  line-height: 1.5;
}

.item-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
}

.contract-note,
.page-error {
  margin: 12px 24px 0;
}

.loading-state,
.empty-selection {
  display: grid;
  min-height: 300px;
  flex: 1;
  place-items: center;
  color: #64748b;
  font-size: 13px;
}

.dictionary-workspace {
  display: grid;
  min-height: 0;
  flex: 1;
  grid-template-columns: minmax(220px, 280px) minmax(0, 1fr);
  gap: 16px;
  padding: 16px 24px 24px;
}

.type-panel,
.item-panel {
  min-width: 0;
  border: 1px solid #dbe3eb;
  background: #fff;
}

.type-panel {
  display: flex;
  min-height: 360px;
  flex-direction: column;
}

.panel-heading {
  display: grid;
  gap: 10px;
  padding: 14px;
  border-bottom: 1px solid #e2e8f0;
}

.panel-heading>div {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.panel-heading strong {
  font-size: 14px;
}

.panel-heading span {
  color: #64748b;
  font-size: 12px;
}

.type-list {
  min-height: 0;
  flex: 1;
  overflow: auto;
}

.type-row {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 14px;
  border: 0;
  border-bottom: 1px solid #eef2f6;
  color: #334155;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.type-row:hover {
  background: #f8fafc;
}

.type-row:focus-visible {
  outline: 2px solid #0f766e;
  outline-offset: -2px;
}

.type-row.selected {
  color: #0f766e;
  background: #ecfdf5;
  box-shadow: inset 3px 0 0 #0f766e;
}

.type-row-copy {
  display: grid;
  min-width: 0;
  gap: 3px;
}

.type-row-copy strong {
  overflow: hidden;
  font-size: 13px;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.type-row-copy small {
  overflow: hidden;
  color: #64748b;
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-panel {
  display: flex;
  min-height: 360px;
  flex-direction: column;
}

.item-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
  padding: 16px;
  border-bottom: 1px solid #e2e8f0;
}

.item-actions .el-input {
  width: min(240px, 28vw);
}

.item-table {
  flex: 1;
  border: 0;
}

.muted-action {
  color: #94a3b8;
  font-size: 12px;
}

@media (max-width: 800px) {
  .item-heading {
    display: block;
  }

  .item-actions {
    margin-top: 12px;
  }

  .item-actions .el-input {
    width: min(100%, 280px);
  }

  .dictionary-workspace {
    grid-template-columns: 1fr;
    padding-right: 16px;
    padding-left: 16px;
  }

  .type-panel {
    min-height: 220px;
    max-height: 300px;
  }
}

@media (max-width: 520px) {
  .page-actions {
    padding: 12px 16px;
  }

  .contract-note,
  .page-error {
    margin-right: 16px;
    margin-left: 16px;
  }

  .page-actions {
    align-items: stretch;
    flex-direction: column;
  }

  .page-actions .el-button,
  .item-actions .el-button,
  .item-actions .el-input {
    width: 100%;
  }

  .dictionary-workspace {
    padding-top: 12px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .type-row {
    transition: none;
  }
}
</style>
