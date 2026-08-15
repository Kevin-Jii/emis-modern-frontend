<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {ElButton, ElForm, ElFormItem, ElInput, ElInputNumber, ElMessage, ElOption, ElPagination, ElSelect, ElTable, ElTableColumn, ElTag} from 'element-plus';
import {EditPen, Plus, Refresh, Search} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {type AestheticApiContext, type AestheticPermissions} from '../api/aesthetic-api';
import {listStores, saveStore, type AestheticStore, type AestheticStoreInput} from '../api/operations-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const rows = ref<AestheticStore[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<AestheticPermissions | null>(null);
const keyword = ref('');
const status = ref('ACTIVE');
const drawerOpen = ref(false);
const editing = ref<AestheticStore | null>(null);
const form = reactive<AestheticStoreInput>({storeCode: '', storeName: '', externalStoreId: 0, externalOrgId: undefined, externalDepartmentId: undefined, timezone: 'Asia/Shanghai', status: 'ACTIVE'});
const apiContext = computed<AestheticApiContext>(() => props);
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();

async function loadStores() {
  begin();
  try {
    const result = await listStores(apiContext.value, {q: keyword.value.trim() || undefined, status: status.value || undefined, page: pageNum.value, pageSize: pageSize.value});
    rows.value = result.items;
    total.value = result.total;
    permissions.value = result.permissions;
  } catch (error) {
    rows.value = [];
    total.value = 0;
    fail(error, '门店列表加载失败');
  } finally {
    finish();
  }
}

function openCreate() {
  editing.value = null;
  Object.assign(form, {storeCode: '', storeName: '', externalStoreId: 0, externalOrgId: undefined, externalDepartmentId: undefined, timezone: 'Asia/Shanghai', status: 'ACTIVE'});
  drawerOpen.value = true;
}

function openEdit(row: unknown) {
  const store = row as AestheticStore;
  editing.value = store;
  Object.assign(form, {
    storeCode: store.storeCode, storeName: store.storeName, externalStoreId: store.externalStoreId,
    externalOrgId: store.externalOrgId, externalDepartmentId: store.externalDepartmentId,
    timezone: store.timezone, status: store.status
  });
  drawerOpen.value = true;
}

async function submitStore() {
  if (!form.storeCode.trim() || !form.storeName.trim() || !form.externalStoreId || !form.timezone.trim()) {
    ElMessage.warning('请填写门店编码、名称、平台门店 ID 和时区');
    return;
  }
  isSubmitting.value = true;
  try {
    await saveStore(apiContext.value, {...form, storeCode: form.storeCode.trim(), storeName: form.storeName.trim(), timezone: form.timezone.trim()}, editing.value || undefined);
    ElMessage.success(editing.value ? '门店资料已更新' : '门店已创建');
    drawerOpen.value = false;
    await loadStores();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '门店保存失败');
  } finally {
    isSubmitting.value = false;
  }
}

function search() {
  pageNum.value = 1;
  void loadStores();
}

onMounted(loadStores);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="门店管理" description="维护医美服务内的门店投影及平台组织映射，不直接修改平台身份数据。" :meta="`${total} 家门店`">
      <template #actions><ElButton :icon="Refresh" circle title="刷新门店" @click="loadStores" /><ElButton v-if="permissions?.create" type="primary" :icon="Plus" @click="openCreate">新增门店</ElButton></template>
    </PageHeader>
    <section class="filter-bar"><ElInput v-model="keyword" clearable placeholder="门店编码、名称或平台 ID" :prefix-icon="Search" @keyup.enter="search" /><ElSelect v-model="status" clearable placeholder="门店状态" @change="search"><ElOption label="营业中" value="ACTIVE" /><ElOption label="已停用" value="INACTIVE" /></ElSelect><div class="filter-actions"><ElButton type="primary" @click="search">查询</ElButton></div></section>
    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="!rows.length" empty-title="暂无门店" empty-description="创建门店投影后可配置客户归属和门店排班。" @retry="loadStores">
      <section class="workspace-section table-section"><div class="table-scroll"><ElTable :data="rows" row-key="aestheticStoreId" stripe>
        <ElTableColumn prop="storeCode" label="门店编码" min-width="130" /><ElTableColumn prop="storeName" label="门店名称" min-width="180" />
        <ElTableColumn label="平台映射" min-width="220"><template #default="scope"><strong>门店 #{{ scope.row.externalStoreId }}</strong><small class="cell-secondary">机构 #{{ scope.row.externalOrgId || '—' }} · 部门 #{{ scope.row.externalDepartmentId || '—' }}</small></template></ElTableColumn>
        <ElTableColumn prop="timezone" label="时区" min-width="130" /><ElTableColumn label="状态" width="96"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'ACTIVE' ? 'success' : 'info'">{{ scope.row.status === 'ACTIVE' ? '营业中' : '已停用' }}</ElTag></template></ElTableColumn>
        <ElTableColumn v-if="permissions?.update" label="操作" width="90" fixed="right"><template #default="scope"><ElButton link type="primary" :icon="EditPen" @click="openEdit(scope.row)">编辑</ElButton></template></ElTableColumn>
      </ElTable></div><footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" :page-sizes="[20, 50, 100]" layout="total, sizes, prev, pager, next" @change="loadStores" /></footer></section>
    </RequestState>

    <EmisDrawer v-model="drawerOpen" :title="editing ? '编辑门店' : '新增门店'" width="560px">
      <ElForm label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem label="门店编码" required><ElInput v-model="form.storeCode" maxlength="64" /></ElFormItem><ElFormItem label="门店名称" required><ElInput v-model="form.storeName" maxlength="120" /></ElFormItem>
        <ElFormItem label="平台门店 ID" required><ElInputNumber v-model="form.externalStoreId" :min="1" controls-position="right" /></ElFormItem><ElFormItem label="平台机构 ID"><ElInputNumber v-model="form.externalOrgId" :min="1" controls-position="right" /></ElFormItem>
        <ElFormItem label="平台部门 ID"><ElInputNumber v-model="form.externalDepartmentId" :min="1" controls-position="right" /></ElFormItem><ElFormItem label="时区" required><ElInput v-model="form.timezone" /></ElFormItem>
        <ElFormItem label="门店状态"><ElSelect v-model="form.status"><ElOption label="营业中" value="ACTIVE" /><ElOption label="已停用" value="INACTIVE" /></ElSelect></ElFormItem>
      </div></ElForm>
      <template #footer><ElButton @click="drawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submitStore">保存门店</ElButton></template>
    </EmisDrawer>
  </section>
</template>
