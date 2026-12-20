<script setup lang="ts">
import {computed, onMounted, ref, watch} from 'vue';
import {
  ElAlert,
  ElButton,
  ElMessage,
  ElMessageBox,
  ElTable,
  ElTableColumn,
  ElTag
} from 'element-plus';
import KnowledgeBaseDepartmentGrant from './KnowledgeBaseDepartmentGrant.vue';
import KnowledgeBaseLibraryDialog from './KnowledgeBaseLibraryDialog.vue';
import KnowledgeBaseNodeDialog from './KnowledgeBaseNodeDialog.vue';
import {
  KnowledgeBaseManageApiError,
  createKnowledgeBaseLibrary,
  createKnowledgeBaseNode,
  deleteKnowledgeBaseLibrary,
  deleteKnowledgeBaseNode,
  exportKnowledgeBaseLibrary,
  exportKnowledgeBaseNodeOptions,
  getKnowledgeBaseNode,
  importKnowledgeBaseExcel,
  listKnowledgeBaseNodes,
  loadDepartmentKnowledgeBaseIds,
  loadKnowledgeBaseWorkspace,
  saveDepartmentKnowledgeBaseIds,
  updateKnowledgeBaseLibrary,
  updateKnowledgeBaseNode,
  type KnowledgeBaseDepartment,
  type KnowledgeBaseLibrary,
  type KnowledgeBaseLibraryInput,
  type KnowledgeBaseManageApiContext,
  type KnowledgeBaseNode,
  type KnowledgeBaseNodeInput,
  type KnowledgeBasePermissions
} from './knowledge-base-manage-api';
import {knowledgeBaseValueTypeLabel} from './knowledge-base-value-types';

const props = defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
}>();

const libraries = ref<KnowledgeBaseLibrary[]>([]);
const departments = ref<KnowledgeBaseDepartment[]>([]);
const dictionaryTypes = ref<string[]>([]);
const permissions = ref<KnowledgeBasePermissions>({read: false, create: false, update: false, delete: false});
const selectedLibrary = ref<KnowledgeBaseLibrary | null>(null);
const nodes = ref<KnowledgeBaseNode[]>([]);
const optionEditLimit = ref(200);
const isLoading = ref(false);
const isLoadingNodes = ref(false);
const errorMessage = ref('');
const libraryDialogOpen = ref(false);
const editingLibrary = ref<KnowledgeBaseLibrary | null>(null);
const nodeDialogOpen = ref(false);
const editingNode = ref<KnowledgeBaseNode | null>(null);
const isSaving = ref(false);
const formError = ref('');
const deletingLibraryId = ref<number | null>(null);
const deletingNodeId = ref<number | null>(null);
const grantDepartmentId = ref<number | null>(null);
const grantIds = ref<number[]>([]);
const grantError = ref('');
const isSavingGrant = ref(false);
const isImporting = ref(false);
const importInput = ref<HTMLInputElement | null>(null);

const apiContext = computed<KnowledgeBaseManageApiContext>(() => ({
  apiBaseUrl: props.apiBaseUrl,
  projectId: props.projectId,
  accessToken: props.accessToken
}));
const parentOptions = computed(() => [
  {label: '无上级节点', value: 0},
  ...nodes.value
    .filter(node => node.nodeId !== editingNode.value?.nodeId)
    .map(node => ({label: `${node.name}（${node.code}）`, value: node.nodeId}))
]);

function errorText(error: unknown, fallback: string) {
  if (error instanceof KnowledgeBaseManageApiError && error.status === 403) return error.message || '当前账号没有知识库管理权限';
  if (error instanceof KnowledgeBaseManageApiError && error.status === 409) return '数据已被其他用户修改，请刷新后重试';
  return error instanceof Error ? error.message : fallback;
}

function libraryFromRow(row: unknown) {
  return row as KnowledgeBaseLibrary;
}

function nodeFromRow(row: unknown) {
  return row as KnowledgeBaseNode;
}

async function loadWorkspace() {
  isLoading.value = true;
  errorMessage.value = '';
  try {
    const workspace = await loadKnowledgeBaseWorkspace(apiContext.value);
    libraries.value = workspace.libraries;
    departments.value = workspace.departments;
    dictionaryTypes.value = workspace.dictionaryTypes;
    permissions.value = workspace.permissions;
    if (selectedLibrary.value) {
      selectedLibrary.value = libraries.value.find(item => item.knowledgeBaseId === selectedLibrary.value?.knowledgeBaseId) || null;
    }
    if (!selectedLibrary.value && libraries.value[0]) selectedLibrary.value = libraries.value[0];
    if (selectedLibrary.value) await loadNodes(selectedLibrary.value.knowledgeBaseId);
    else nodes.value = [];
  } catch (error) {
    libraries.value = [];
    nodes.value = [];
    errorMessage.value = errorText(error, '知识库加载失败');
  } finally {
    isLoading.value = false;
  }
}

async function loadNodes(knowledgeBaseId: number) {
  isLoadingNodes.value = true;
  try {
    const result = await listKnowledgeBaseNodes(apiContext.value, knowledgeBaseId);
    nodes.value = result.nodes;
    optionEditLimit.value = result.optionEditLimit;
  } catch (error) {
    nodes.value = [];
    errorMessage.value = errorText(error, '知识库节点加载失败');
  } finally {
    isLoadingNodes.value = false;
  }
}

function selectLibrary(library: KnowledgeBaseLibrary) {
  selectedLibrary.value = library;
  void loadNodes(library.knowledgeBaseId);
}

function openCreateLibrary() {
  editingLibrary.value = null;
  formError.value = '';
  libraryDialogOpen.value = true;
}

function openEditLibrary(library: KnowledgeBaseLibrary) {
  editingLibrary.value = library;
  formError.value = '';
  libraryDialogOpen.value = true;
}

async function saveLibrary(input: KnowledgeBaseLibraryInput) {
  if (!input.code || !input.name) {
    formError.value = '知识库编码和名称不能为空';
    return;
  }
  isSaving.value = true;
  formError.value = '';
  try {
    if (editingLibrary.value) {
      await updateKnowledgeBaseLibrary(apiContext.value, editingLibrary.value.knowledgeBaseId, {
        ...input,
        version: editingLibrary.value.version
      });
      ElMessage.success('知识库已更新');
    } else {
      await createKnowledgeBaseLibrary(apiContext.value, input);
      ElMessage.success('知识库已新增');
    }
    libraryDialogOpen.value = false;
    await loadWorkspace();
  } catch (error) {
    formError.value = errorText(error, '知识库保存失败');
  } finally {
    isSaving.value = false;
  }
}

function isMessageBoxCancel(error: unknown) {
  return error === 'cancel' || error === 'close';
}

async function removeLibrary(library: KnowledgeBaseLibrary) {
  if (deletingLibraryId.value !== null) return;
  try {
    await ElMessageBox.confirm(`确认删除知识库“${library.name}（${library.code}）”吗？`, '删除知识库', {
      type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消'
    });
  } catch (error) {
    if (!isMessageBoxCancel(error)) errorMessage.value = errorText(error, '删除确认失败');
    return;
  }
  deletingLibraryId.value = library.knowledgeBaseId;
  try {
    await deleteKnowledgeBaseLibrary(apiContext.value, library.knowledgeBaseId);
    ElMessage.success('知识库已删除');
    if (selectedLibrary.value?.knowledgeBaseId === library.knowledgeBaseId) selectedLibrary.value = null;
    await loadWorkspace();
  } catch (error) {
    errorMessage.value = errorText(error, '知识库删除失败');
  } finally {
    deletingLibraryId.value = null;
  }
}

function openCreateNode() {
  if (!selectedLibrary.value) return;
  editingNode.value = null;
  formError.value = '';
  nodeDialogOpen.value = true;
}

async function openEditNode(node: KnowledgeBaseNode) {
  if (!selectedLibrary.value) return;
  formError.value = '';
  try {
    editingNode.value = node.optionsTruncated
      ? await getKnowledgeBaseNode(apiContext.value, selectedLibrary.value.knowledgeBaseId, node.nodeId)
      : node;
    if (editingNode.value.optionsTruncated) {
      ElMessage.warning(`该节点选项超过 ${optionEditLimit.value} 条，请导出后用 Excel 维护选项`);
    }
    nodeDialogOpen.value = true;
  } catch (error) {
    errorMessage.value = errorText(error, '知识库节点加载失败');
  }
}

async function saveNode(input: KnowledgeBaseNodeInput) {
  if (!selectedLibrary.value) return;
  if (!input.code || !input.name) {
    formError.value = '节点编码和名称不能为空';
    return;
  }
  if (editingNode.value?.optionsTruncated) {
    delete input.options;
  }
  isSaving.value = true;
  formError.value = '';
  try {
    if (editingNode.value) {
      await updateKnowledgeBaseNode(apiContext.value, selectedLibrary.value.knowledgeBaseId, editingNode.value.nodeId, {
        ...input,
        version: editingNode.value.version
      });
      ElMessage.success('节点已更新');
    } else {
      await createKnowledgeBaseNode(apiContext.value, selectedLibrary.value.knowledgeBaseId, input);
      ElMessage.success('节点已新增');
    }
    nodeDialogOpen.value = false;
    await loadNodes(selectedLibrary.value.knowledgeBaseId);
  } catch (error) {
    formError.value = errorText(error, '节点保存失败');
  } finally {
    isSaving.value = false;
  }
}

async function removeNode(node: KnowledgeBaseNode) {
  if (!selectedLibrary.value || deletingNodeId.value !== null) return;
  try {
    await ElMessageBox.confirm(`确认删除节点“${node.name}（${node.code}）”吗？`, '删除节点', {
      type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消'
    });
  } catch (error) {
    if (!isMessageBoxCancel(error)) errorMessage.value = errorText(error, '删除确认失败');
    return;
  }
  deletingNodeId.value = node.nodeId;
  try {
    await deleteKnowledgeBaseNode(apiContext.value, selectedLibrary.value.knowledgeBaseId, node.nodeId);
    ElMessage.success('节点已删除');
    await loadNodes(selectedLibrary.value.knowledgeBaseId);
  } catch (error) {
    errorMessage.value = errorText(error, '节点删除失败');
  } finally {
    deletingNodeId.value = null;
  }
}

async function downloadLibrary() {
  if (!selectedLibrary.value) return;
  try {
    const blob = await exportKnowledgeBaseLibrary(apiContext.value, selectedLibrary.value.knowledgeBaseId);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selectedLibrary.value.code || 'knowledge-base'}.xlsx`;
    link.click();
    URL.revokeObjectURL(url);
  } catch (error) {
    errorMessage.value = errorText(error, '知识库导出失败');
  }
}

async function downloadNodeOptions(node: KnowledgeBaseNode) {
  if (!selectedLibrary.value) return;
  try {
    const blob = await exportKnowledgeBaseNodeOptions(apiContext.value, selectedLibrary.value.knowledgeBaseId, node.nodeId);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${node.code || 'node'}-options.xlsx`;
    link.click();
    URL.revokeObjectURL(url);
  } catch (error) {
    errorMessage.value = errorText(error, '节点选项导出失败');
  }
}

function openImport() {
  importInput.value?.click();
}

async function importFiles(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files || []);
  input.value = '';
  if (files.length === 0) return;
  isImporting.value = true;
  try {
    const message = await importKnowledgeBaseExcel(apiContext.value, files, {
      knowledgeBaseId: selectedLibrary.value?.knowledgeBaseId
    });
    ElMessage.success(message);
    await loadWorkspace();
  } catch (error) {
    errorMessage.value = errorText(error, '知识库导入失败');
  } finally {
    isImporting.value = false;
  }
}

async function changeGrantDepartment(departmentId: number | null) {
  grantDepartmentId.value = departmentId;
  grantError.value = '';
  grantIds.value = [];
  if (!departmentId) return;
  try {
    grantIds.value = await loadDepartmentKnowledgeBaseIds(apiContext.value, departmentId);
  } catch (error) {
    grantError.value = errorText(error, '部门知识库权限加载失败');
  }
}

async function saveGrant() {
  if (!grantDepartmentId.value) return;
  isSavingGrant.value = true;
  grantError.value = '';
  try {
    await saveDepartmentKnowledgeBaseIds(apiContext.value, grantDepartmentId.value, grantIds.value);
    ElMessage.success('部门知识库权限已保存');
  } catch (error) {
    grantError.value = errorText(error, '部门知识库权限保存失败');
  } finally {
    isSavingGrant.value = false;
  }
}

watch(() => props.projectId, () => {
  void loadWorkspace();
});

onMounted(() => {
  void loadWorkspace();
});
</script>

<template>
  <section class="knowledge-base-page">
    <header class="knowledge-base-header">
      <h1>知识库管理</h1>
      <p>维护项目知识库目录、节点选项和部门使用范围，数据来自知识库管理接口。</p>
    </header>
    <section class="knowledge-base-toolbar" aria-label="知识库操作">
      <ElButton type="primary" @click="loadWorkspace">刷新</ElButton>
      <ElButton type="primary" :disabled="!permissions.create" @click="openCreateLibrary">新增知识库</ElButton>
      <ElButton :disabled="!selectedLibrary" @click="downloadLibrary">导出当前知识库</ElButton>
      <ElButton :disabled="!permissions.update" :loading="isImporting" @click="openImport">导入 Excel</ElButton>
      <input ref="importInput" class="hidden-input" type="file" accept=".xlsx" multiple @change="importFiles">
    </section>
    <ElAlert v-if="errorMessage" class="knowledge-base-alert" type="error" :closable="false" :title="errorMessage" />
    <div v-if="isLoading" class="knowledge-base-state" role="status">正在加载知识库</div>
    <div v-else class="knowledge-base-layout">
      <section>
        <h2>知识库目录</h2>
        <div v-if="libraries.length === 0" class="knowledge-base-state">
          <strong>暂无知识库</strong>
          <span>当前项目还没有知识库目录，可由有权用户新增真实目录。</span>
        </div>
        <ElTable v-else :data="libraries" row-key="knowledgeBaseId" stripe border highlight-current-row @row-click="selectLibrary">
          <ElTableColumn prop="code" label="编码" min-width="110" />
          <ElTableColumn prop="name" label="名称" min-width="140" />
          <ElTableColumn label="状态" width="80">
            <template #default="scope">
              <ElTag size="small" :type="libraryFromRow(scope.row).status === '1' ? 'info' : 'success'">
                {{ libraryFromRow(scope.row).status === '1' ? '停用' : '启用' }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn label="操作" width="140" fixed="right">
            <template #default="scope">
              <ElButton link type="primary" :disabled="!permissions.update" @click.stop="openEditLibrary(libraryFromRow(scope.row))">编辑</ElButton>
              <ElButton link type="danger" :disabled="!permissions.delete" :loading="deletingLibraryId === libraryFromRow(scope.row).knowledgeBaseId" @click.stop="removeLibrary(libraryFromRow(scope.row))">删除</ElButton>
            </template>
          </ElTableColumn>
        </ElTable>
      </section>
      <section>
        <div class="node-header">
          <h2>{{ selectedLibrary ? `${selectedLibrary.name} 节点` : '节点' }}</h2>
          <ElButton type="primary" :disabled="!selectedLibrary || !permissions.create" @click="openCreateNode">新增节点</ElButton>
        </div>
        <div v-if="isLoadingNodes" class="knowledge-base-state" role="status">正在加载节点</div>
        <div v-else-if="!selectedLibrary" class="knowledge-base-state">请选择左侧知识库后查看节点。</div>
        <div v-else-if="nodes.length === 0" class="knowledge-base-state">
          <strong>暂无节点</strong>
          <span>当前知识库还没有节点。</span>
        </div>
        <ElTable v-else :data="nodes" row-key="nodeId" stripe border>
          <ElTableColumn prop="code" label="编码" min-width="110" />
          <ElTableColumn prop="name" label="名称" min-width="140" />
          <ElTableColumn label="类型" width="100">
            <template #default="scope">{{ knowledgeBaseValueTypeLabel(nodeFromRow(scope.row).valueType) }}</template>
          </ElTableColumn>
          <ElTableColumn prop="optionCount" label="选项数" width="80" />
          <ElTableColumn label="状态" width="80">
            <template #default="scope">{{ nodeFromRow(scope.row).status === '1' ? '停用' : '启用' }}</template>
          </ElTableColumn>
          <ElTableColumn label="操作" width="200" fixed="right">
            <template #default="scope">
              <ElButton link type="primary" :disabled="!permissions.update" @click="openEditNode(nodeFromRow(scope.row))">编辑</ElButton>
              <ElButton link type="primary" @click="downloadNodeOptions(nodeFromRow(scope.row))">导出选项</ElButton>
              <ElButton link type="danger" :disabled="!permissions.delete" :loading="deletingNodeId === nodeFromRow(scope.row).nodeId" @click="removeNode(nodeFromRow(scope.row))">删除</ElButton>
            </template>
          </ElTableColumn>
        </ElTable>
      </section>
    </div>
    <KnowledgeBaseDepartmentGrant
      :departments="departments"
      :libraries="libraries"
      :department-id="grantDepartmentId"
      :selected-ids="grantIds"
      :saving="isSavingGrant"
      :error-message="grantError"
      :can-update="permissions.update"
      @update:department-id="changeGrantDepartment"
      @update:selected-ids="grantIds = $event"
      @save="saveGrant"
    />
    <KnowledgeBaseLibraryDialog
      v-model="libraryDialogOpen"
      :library="editingLibrary"
      :saving="isSaving"
      :error-message="formError"
      @save="saveLibrary"
    />
    <KnowledgeBaseNodeDialog
      v-model="nodeDialogOpen"
      :node="editingNode"
      :parent-options="parentOptions"
      :dictionary-types="dictionaryTypes"
      :saving="isSaving"
      :error-message="formError"
      @save="saveNode"
    />
  </section>
</template>

<style scoped>
.knowledge-base-page { display: flex; min-height: 100%; flex-direction: column; background: #f8fafc; color: #172033; }
.knowledge-base-header { padding: 16px 22px 0; }
.knowledge-base-header h1 { margin: 0; font-size: 18px; }
.knowledge-base-header p { margin: 4px 0 0; color: #64748b; font-size: 12px; }
.knowledge-base-toolbar { display: flex; flex-wrap: wrap; gap: 8px; padding: 12px 22px; }
.knowledge-base-alert { margin: 0 22px 12px; }
.knowledge-base-layout { display: grid; grid-template-columns: minmax(320px, 1fr) minmax(420px, 1.4fr); gap: 16px; padding: 0 22px; }
.knowledge-base-layout h2, .node-header h2 { margin: 0 0 8px; font-size: 15px; }
.node-header { display: flex; justify-content: space-between; align-items: center; }
.knowledge-base-state { display: grid; min-height: 180px; place-items: center; align-content: center; gap: 8px; color: #64748b; text-align: center; }
.hidden-input { display: none; }
@media (max-width: 960px) { .knowledge-base-layout { grid-template-columns: 1fr; } }
</style>
