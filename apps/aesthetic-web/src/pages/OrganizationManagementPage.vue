<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {ElButton, ElForm, ElFormItem, ElInput, ElMessage, ElOption, ElPagination, ElSelect, ElTable, ElTableColumn, ElTag} from 'element-plus';
import {EditPen, Plus, Refresh, Search} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {type AestheticApiContext, type AestheticPermissions} from '../api/aesthetic-api';
import {listAllOrganizations, listOrganizations, saveOrganization, type AestheticOrganization, type AestheticOrganizationInput} from '../api/operations-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const rows = ref<AestheticOrganization[]>([]);
const organizationOptions = ref<AestheticOrganization[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const keyword = ref('');
const status = ref('ACTIVE');
const permissions = ref<AestheticPermissions | null>(null);
const drawerOpen = ref(false);
const editing = ref<AestheticOrganization | null>(null);
const form = reactive<AestheticOrganizationInput>({parentOrganizationId: undefined, organizationName: '', organizationType: 'BRAND', status: 'ACTIVE'});
const apiContext = computed<AestheticApiContext>(() => props);
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();
const typeLabels: Record<AestheticOrganization['organizationType'], string> = {GROUP: '集团', BRAND: '机构 / 品牌', HEADQUARTERS: '总部'};
const availableParents = computed(() => organizationOptions.value.filter(item => item.status === 'ACTIVE' && item.organizationId !== editing.value?.organizationId));

function organizationName(id?: number) {
  return id ? organizationOptions.value.find(item => item.organizationId === id)?.organizationName || `机构 #${id}` : '根组织';
}

async function loadRows() {
  begin();
  try {
    const [result, optionPage] = await Promise.all([
      listOrganizations(apiContext.value, {q: keyword.value.trim() || undefined, status: status.value || undefined, page: pageNum.value, pageSize: pageSize.value}),
      listAllOrganizations(apiContext.value)
    ]);
    rows.value = result.items;
    organizationOptions.value = optionPage.items;
    total.value = result.total;
    permissions.value = result.permissions;
  } catch (error) {
    rows.value = [];
    total.value = 0;
    fail(error, '机构列表加载失败');
  } finally {
    finish();
  }
}

function openCreate() {
  editing.value = null;
  Object.assign(form, {parentOrganizationId: undefined, organizationName: '', organizationType: 'BRAND', status: 'ACTIVE'});
  drawerOpen.value = true;
}

function openEdit(value: unknown) {
  const row = value as AestheticOrganization;
  editing.value = row;
  Object.assign(form, {parentOrganizationId: row.parentOrganizationId || undefined, organizationName: row.organizationName, organizationType: row.organizationType, status: row.status});
  drawerOpen.value = true;
}

async function submit() {
  if (!form.organizationName.trim()) {
    ElMessage.warning('请填写机构名称');
    return;
  }
  isSubmitting.value = true;
  try {
    await saveOrganization(apiContext.value, {...form, parentOrganizationId: form.parentOrganizationId || undefined, organizationName: form.organizationName.trim()}, editing.value || undefined);
    ElMessage.success(editing.value ? '机构资料已更新' : '机构已创建');
    drawerOpen.value = false;
    await loadRows();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '机构保存失败');
  } finally {
    isSubmitting.value = false;
  }
}

function search() {
  pageNum.value = 1;
  void loadRows();
}

onMounted(loadRows);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="机构管理" description="维护集团、品牌机构和总部，是门店、部门及员工的组织根节点。" :meta="`${total} 个组织节点`">
      <template #actions><ElButton :icon="Refresh" circle title="刷新机构" @click="loadRows" /><ElButton v-if="permissions?.create" type="primary" :icon="Plus" @click="openCreate">新增机构</ElButton></template>
    </PageHeader>
    <section class="filter-bar compact-filter"><ElInput v-model="keyword" clearable placeholder="机构编码或名称" :prefix-icon="Search" @keyup.enter="search" /><div class="filter-actions"><ElSelect v-model="status" clearable placeholder="机构状态" @change="search"><ElOption label="启用" value="ACTIVE" /><ElOption label="停用" value="INACTIVE" /></ElSelect><ElButton type="primary" @click="search">查询</ElButton></div></section>
    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="!rows.length" empty-title="暂无机构" empty-description="创建机构后即可继续配置门店、部门和员工。" @retry="loadRows">
      <section class="workspace-section table-section"><div class="table-scroll"><ElTable :data="rows" row-key="organizationId" stripe>
        <ElTableColumn prop="organizationCode" label="机构编码" min-width="150" /><ElTableColumn prop="organizationName" label="机构名称" min-width="190" /><ElTableColumn label="上级机构" min-width="160"><template #default="scope">{{ organizationName(scope.row.parentOrganizationId) }}</template></ElTableColumn><ElTableColumn label="组织类型" min-width="130"><template #default="scope">{{ typeLabels[scope.row.organizationType as AestheticOrganization['organizationType']] }}</template></ElTableColumn>
        <ElTableColumn label="状态" width="96"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'ACTIVE' ? 'success' : 'info'">{{ scope.row.status === 'ACTIVE' ? '启用' : '停用' }}</ElTag></template></ElTableColumn>
        <ElTableColumn v-if="permissions?.update" label="操作" width="90" fixed="right"><template #default="scope"><ElButton link type="primary" :icon="EditPen" @click="openEdit(scope.row)">编辑</ElButton></template></ElTableColumn>
      </ElTable></div><footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" :page-sizes="[20, 50, 100]" layout="total, sizes, prev, pager, next" @change="loadRows" /></footer></section>
    </RequestState>
    <EmisDrawer v-model="drawerOpen" :title="editing ? '编辑机构' : '新增机构'" width="520px">
      <ElForm label-position="top" class="drawer-form"><div class="form-grid"><ElFormItem label="机构名称" required><ElInput v-model="form.organizationName" maxlength="120" /></ElFormItem><ElFormItem label="组织类型" required><ElSelect v-model="form.organizationType"><ElOption label="集团" value="GROUP" /><ElOption label="机构 / 品牌" value="BRAND" /><ElOption label="总部" value="HEADQUARTERS" /></ElSelect></ElFormItem><ElFormItem label="上级机构"><ElSelect v-model="form.parentOrganizationId" clearable filterable placeholder="不选择则为根组织"><ElOption v-for="item in availableParents" :key="item.organizationId" :label="`${item.organizationName} · ${item.organizationCode}`" :value="item.organizationId" /></ElSelect></ElFormItem><ElFormItem label="状态"><ElSelect v-model="form.status"><ElOption label="启用" value="ACTIVE" /><ElOption label="停用" value="INACTIVE" /></ElSelect></ElFormItem></div></ElForm>
      <template #footer><ElButton @click="drawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submit">保存机构</ElButton></template>
    </EmisDrawer>
  </section>
</template>
