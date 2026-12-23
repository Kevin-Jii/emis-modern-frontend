<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {
  ElAlert,
  ElButton,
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
  ElTree
} from 'element-plus';
import {EmisDialog} from '@emis/ui-vue';
import {
  HealthEducationCatalogApiError,
  createHealthEducationCatalogItem,
  deleteHealthEducationCatalogItem,
  listHealthEducationCatalogItems,
  updateHealthEducationCatalogItem,
  type HealthEducationCatalogApiContext,
  type HealthEducationCatalogItem,
  type HealthEducationCatalogItemInput,
  type HealthEducationCatalogPermissions
} from './health-education-catalog-api';

const ROOT_PARENT_NO = '00100';

const props = defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
}>();

type CatalogTreeNode = {
  itemNo: string;
  label: string;
  item?: HealthEducationCatalogItem;
  children: CatalogTreeNode[];
};

const filters = reactive({keyword: '', enableState: '' as number | ''});
const items = ref<HealthEducationCatalogItem[]>([]);
const permissions = ref<HealthEducationCatalogPermissions>({read: false, create: false, update: false, delete: false});
const selectedParentNo = ref(ROOT_PARENT_NO);
const isLoading = ref(false);
const errorMessage = ref('');
const dialogMode = ref<'create' | 'edit' | null>(null);
const selectedItem = ref<HealthEducationCatalogItem | null>(null);
const isSaving = ref(false);
const formError = ref('');
const deletingId = ref<number | null>(null);
const form = reactive<HealthEducationCatalogItemInput>({
  itemNo: '',
  parentNo: ROOT_PARENT_NO,
  itemName: '',
  spellCode: '',
  enableState: 1,
  showOrder: 0,
  content: '',
  remark: ''
});

const apiContext = computed<HealthEducationCatalogApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));
const dialogOpen = computed({
  get: () => dialogMode.value !== null,
  set: value => {
    if (!value) closeDialog();
  }
});
const treeData = computed<CatalogTreeNode[]>(() => [buildTree(items.value)]);
const visibleItems = computed(() => {
  const keyword = filters.keyword.trim().toLowerCase();
  return items.value.filter(item => {
    if (selectedParentNo.value && item.parentNo !== selectedParentNo.value) return false;
    if (filters.enableState !== '' && item.enableState !== filters.enableState) return false;
    if (!keyword) return true;
    return [item.itemNo, item.itemName, item.spellCode, item.content].some(value => value.toLowerCase().includes(keyword));
  });
});
const parentOptions = computed(() => [
  {label: '健康教育', value: ROOT_PARENT_NO},
  ...items.value
    .filter(item => item.itemId !== selectedItem.value?.itemId)
    .map(item => ({label: `${item.itemName}（${item.itemNo}）`, value: item.itemNo}))
]);

function enableStateLabel(state: number) {
  if (state === 1) return '启用';
  if (state === 0) return '停用';
  return `状态 ${state}`;
}

function enableStateTag(state: number) {
  if (state === 1) return 'success';
  if (state === 0) return 'info';
  return 'warning';
}

function itemFromRow(row: unknown) {
  return row as HealthEducationCatalogItem;
}

function buildTree(rows: HealthEducationCatalogItem[]): CatalogTreeNode {
  const childrenByParent = new Map<string, HealthEducationCatalogItem[]>();
  rows.forEach(item => {
    const siblings = childrenByParent.get(item.parentNo) || [];
    siblings.push(item);
    childrenByParent.set(item.parentNo, siblings);
  });
  const walk = (parentNo: string, ancestors: Set<string>): CatalogTreeNode[] => {
    return (childrenByParent.get(parentNo) || []).flatMap(item => {
      if (ancestors.has(item.itemNo)) return [];
      const nextAncestors = new Set(ancestors);
      nextAncestors.add(item.itemNo);
      return [{
        itemNo: item.itemNo,
        label: item.itemName,
        item,
        children: walk(item.itemNo, nextAncestors)
      }];
    });
  };
  return {
    itemNo: ROOT_PARENT_NO,
    label: '健康教育',
    children: walk(ROOT_PARENT_NO, new Set([ROOT_PARENT_NO]))
  };
}

function errorText(error: unknown, fallback: string) {
  if (error instanceof HealthEducationCatalogApiError && error.status === 403) {
    return error.message || '当前账号没有健康教育目录权限';
  }
  if (error instanceof HealthEducationCatalogApiError && error.status === 409) {
    return error.message || '健康教育目录已被其他用户修改，请刷新后重试';
  }
  if (error instanceof HealthEducationCatalogApiError && error.status >= 500) {
    return error.message || '健康教育目录服务暂时不可用';
  }
  return error instanceof Error ? error.message : fallback;
}

async function loadItems() {
  if (!props.projectId) {
    errorMessage.value = '当前菜单未提供项目 ID，无法加载健康教育目录';
    return;
  }
  isLoading.value = true;
  errorMessage.value = '';
  try {
    const page = await listHealthEducationCatalogItems(apiContext.value);
    items.value = page.items;
    permissions.value = page.permissions;
  } catch (error) {
    items.value = [];
    permissions.value = {read: false, create: false, update: false, delete: false};
    errorMessage.value = errorText(error, '健康教育目录加载失败');
  } finally {
    isLoading.value = false;
  }
}

function openCreateDialog() {
  selectedItem.value = null;
  form.itemNo = '';
  form.parentNo = selectedParentNo.value || ROOT_PARENT_NO;
  form.itemName = '';
  form.spellCode = '';
  form.enableState = 1;
  form.showOrder = 0;
  form.content = '';
  form.remark = '';
  form.version = undefined;
  formError.value = '';
  dialogMode.value = 'create';
}

function openEditDialog(item: HealthEducationCatalogItem) {
  selectedItem.value = item;
  form.itemNo = item.itemNo;
  form.parentNo = item.parentNo;
  form.itemName = item.itemName;
  form.spellCode = item.spellCode;
  form.enableState = item.enableState;
  form.showOrder = item.showOrder;
  form.content = item.content;
  form.remark = item.remark;
  form.version = item.version;
  formError.value = '';
  dialogMode.value = 'edit';
}

function closeDialog() {
  dialogMode.value = null;
  selectedItem.value = null;
  formError.value = '';
}

async function saveItem() {
  if (!form.itemName.trim() || (dialogMode.value === 'create' && !form.itemNo?.trim())) {
    formError.value = '编号和名称不能为空';
    return;
  }
  isSaving.value = true;
  formError.value = '';
  try {
    const payload: HealthEducationCatalogItemInput = {
      itemNo: form.itemNo?.trim(),
      parentNo: form.parentNo.trim() || ROOT_PARENT_NO,
      itemName: form.itemName.trim(),
      spellCode: form.spellCode.trim(),
      enableState: Number(form.enableState),
      showOrder: Number(form.showOrder) || 0,
      content: form.content.trim(),
      remark: form.remark.trim(),
      version: form.version
    };
    if (dialogMode.value === 'edit' && selectedItem.value) {
      await updateHealthEducationCatalogItem(apiContext.value, selectedItem.value.itemId, payload);
      ElMessage.success('健康教育目录已更新');
    } else {
      await createHealthEducationCatalogItem(apiContext.value, payload);
      ElMessage.success('健康教育目录已新增');
    }
    closeDialog();
    await loadItems();
  } catch (error) {
    formError.value = errorText(error, '健康教育目录保存失败');
  } finally {
    isSaving.value = false;
  }
}

async function toggleEnable(item: HealthEducationCatalogItem) {
  if (!permissions.value.update) return;
  const nextState = item.enableState === 1 ? 0 : 1;
  try {
    await updateHealthEducationCatalogItem(apiContext.value, item.itemId, {
      itemNo: item.itemNo,
      parentNo: item.parentNo,
      itemName: item.itemName,
      spellCode: item.spellCode,
      enableState: nextState,
      showOrder: item.showOrder,
      content: item.content,
      remark: item.remark,
      version: item.version
    });
    ElMessage.success(nextState === 1 ? '目录条目已启用' : '目录条目已停用');
    await loadItems();
  } catch (error) {
    errorMessage.value = errorText(error, '更新启用状态失败');
  }
}

function isMessageBoxCancel(error: unknown) {
  return error === 'cancel' || error === 'close';
}

async function removeItem(item: HealthEducationCatalogItem) {
  if (deletingId.value !== null) return;
  try {
    await ElMessageBox.confirm(`确认删除“${item.itemName}（${item.itemNo}）”吗？`, '删除健康教育目录', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消'
    });
  } catch (error) {
    if (!isMessageBoxCancel(error)) errorMessage.value = errorText(error, '删除确认失败');
    return;
  }
  deletingId.value = item.itemId;
  try {
    await deleteHealthEducationCatalogItem(apiContext.value, item.itemId, item.version);
    ElMessage.success('健康教育目录已删除');
    await loadItems();
  } catch (error) {
    errorMessage.value = errorText(error, '健康教育目录删除失败');
  } finally {
    deletingId.value = null;
  }
}

function selectTreeNode(node: CatalogTreeNode) {
  selectedParentNo.value = node.itemNo;
}

watch(() => props.projectId, () => {
  void loadItems();
});

onMounted(() => {
  void loadItems();
});
</script>

<template>
  <section class="health-education-page">
    <header class="health-education-header">
      <h1>健康教育</h1>
      <p>维护患者宣教使用的目录层级、内容和启用状态。数据来自项目健康教育目录接口。</p>
    </header>
    <section class="health-education-toolbar" aria-label="健康教育目录筛选">
      <ElInput v-model="filters.keyword" clearable placeholder="编号、名称、拼音码或内容" />
      <ElSelect v-model="filters.enableState" clearable placeholder="启用状态">
        <ElOption label="启用" :value="1" />
        <ElOption label="停用" :value="0" />
        <ElOption label="状态 3" :value="3" />
      </ElSelect>
      <ElButton type="primary" @click="loadItems">刷新</ElButton>
      <ElButton v-if="permissions.create" type="primary" @click="openCreateDialog">新增条目</ElButton>
    </section>
    <ElAlert v-if="errorMessage" class="health-education-alert" type="error" :closable="false" :title="errorMessage" />
    <div v-if="isLoading" class="health-education-state" role="status">正在加载健康教育目录</div>
    <div v-else class="health-education-body">
      <aside class="health-education-tree" aria-label="健康教育目录树">
        <ElTree
          :data="treeData"
          node-key="itemNo"
          default-expand-all
          highlight-current
          :current-node-key="selectedParentNo"
          :props="{label: 'label', children: 'children'}"
          @node-click="selectTreeNode"
        />
      </aside>
      <div class="health-education-table-wrap">
        <div v-if="errorMessage" class="health-education-state">
          <strong>目录加载失败</strong>
          <span>请查看上方错误信息后刷新。</span>
        </div>
        <div v-else-if="visibleItems.length === 0" class="health-education-state">
          <strong>暂无目录条目</strong>
          <span>当前节点下没有符合条件的健康教育条目。</span>
        </div>
        <ElTable v-else class="health-education-table" :data="visibleItems" row-key="itemId" stripe border>
          <ElTableColumn prop="itemNo" label="编号" min-width="110" />
          <ElTableColumn prop="itemName" label="名称" min-width="160" />
          <ElTableColumn prop="spellCode" label="拼音码" min-width="100" />
          <ElTableColumn prop="showOrder" label="排序" width="80" />
          <ElTableColumn label="状态" width="100">
            <template #default="scope">
              <ElTag :type="enableStateTag(itemFromRow(scope.row).enableState)" size="small">
                {{ enableStateLabel(itemFromRow(scope.row).enableState) }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn prop="content" label="内容" min-width="220" show-overflow-tooltip />
          <ElTableColumn prop="version" label="版本" width="80" />
          <ElTableColumn label="操作" width="210" fixed="right">
            <template #default="scope">
              <ElButton v-if="permissions.update" link type="primary" @click="openEditDialog(itemFromRow(scope.row))">编辑</ElButton>
              <ElButton v-if="permissions.update" link type="primary" @click="toggleEnable(itemFromRow(scope.row))">
                {{ itemFromRow(scope.row).enableState === 1 ? '停用' : '启用' }}
              </ElButton>
              <ElButton
                v-if="permissions.delete"
                link
                type="danger"
                :loading="deletingId === itemFromRow(scope.row).itemId"
                @click="removeItem(itemFromRow(scope.row))"
              >删除</ElButton>
            </template>
          </ElTableColumn>
        </ElTable>
      </div>
    </div>
    <EmisDialog v-model="dialogOpen" :title="dialogMode === 'edit' ? '编辑健康教育条目' : '新增健康教育条目'" width="560px" :close-on-click-modal="false">
      <ElAlert v-if="formError" type="error" :closable="false" :title="formError" />
      <ElForm label-position="top">
        <ElFormItem label="编号" required>
          <ElInput v-model="form.itemNo" maxlength="64" :disabled="dialogMode === 'edit'" />
        </ElFormItem>
        <ElFormItem label="上级条目" required>
          <ElSelect v-model="form.parentNo" filterable>
            <ElOption v-for="option in parentOptions" :key="option.value" v-bind="option" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="名称" required><ElInput v-model="form.itemName" maxlength="255" /></ElFormItem>
        <ElFormItem label="拼音码"><ElInput v-model="form.spellCode" maxlength="100" /></ElFormItem>
        <ElFormItem label="排序"><ElInput v-model.number="form.showOrder" type="number" step="1" /></ElFormItem>
        <ElFormItem label="启用状态" required>
          <ElSelect v-model="form.enableState">
            <ElOption label="启用" :value="1" />
            <ElOption label="停用" :value="0" />
            <ElOption label="状态 3" :value="3" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="内容"><ElInput v-model="form.content" type="textarea" :rows="4" maxlength="4000" /></ElFormItem>
        <ElFormItem label="备注"><ElInput v-model="form.remark" type="textarea" :rows="2" maxlength="2000" /></ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="closeDialog">取消</ElButton>
        <ElButton type="primary" :loading="isSaving" @click="saveItem">保存</ElButton>
      </template>
    </EmisDialog>
  </section>
</template>

<style scoped>
.health-education-page { display: flex; min-height: 100%; flex-direction: column; background: #f8fafc; color: #172033; }
.health-education-header { padding: 16px 22px 0; }
.health-education-header h1 { margin: 0; font-size: 18px; }
.health-education-header p { margin: 4px 0 0; color: #64748b; font-size: 12px; }
.health-education-toolbar { display: flex; flex-wrap: wrap; gap: 8px; padding: 12px 22px; }
.health-education-toolbar :deep(.el-input), .health-education-toolbar :deep(.el-select) { width: 220px; }
.health-education-alert { margin: 0 22px 12px; max-width: calc(100% - 44px); box-sizing: border-box; }
.health-education-body { display: grid; grid-template-columns: 240px minmax(0, 1fr); gap: 12px; padding: 0 22px 18px; min-height: 360px; }
.health-education-tree { padding: 12px; background: #fff; border: 1px solid #dbe3ec; border-radius: 8px; overflow: auto; }
.health-education-table-wrap { min-width: 0; }
.health-education-state { display: grid; min-height: 280px; place-items: center; align-content: center; gap: 8px; color: #64748b; text-align: center; }
.health-education-table { width: 100%; }
@media (max-width: 800px) {
  .health-education-header, .health-education-toolbar { padding-left: 12px; padding-right: 12px; }
  .health-education-alert { margin-left: 12px; margin-right: 12px; max-width: calc(100% - 24px); }
  .health-education-body { grid-template-columns: 1fr; padding-left: 12px; padding-right: 12px; }
  .health-education-toolbar :deep(.el-input), .health-education-toolbar :deep(.el-select) { width: 100%; }
}
</style>
