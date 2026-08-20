<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {ElButton, ElForm, ElFormItem, ElInput, ElMessage, ElOption, ElPagination, ElSelect, ElTable, ElTableColumn, ElTag} from 'element-plus';
import {EditPen, Plus, Refresh, Search} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {type AestheticApiContext, type AestheticPermissions} from '../api/aesthetic-api';
import {
  listAllPlatformStoreMappings,
  listAllStores,
  listPlatformStoreMappings,
  savePlatformStoreMapping,
  type AestheticStore,
  type PlatformStoreMapping,
  type PlatformStoreMappingInput
} from '../api/operations-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';

type MappingForm = {
  aestheticStoreId?: number;
  platformStoreId: string;
  platformOrgId: string;
  platformDepartmentId: string;
  status: PlatformStoreMapping['status'];
};

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const rows = ref<PlatformStoreMapping[]>([]);
const mappingCatalog = ref<PlatformStoreMapping[]>([]);
const stores = ref<AestheticStore[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<AestheticPermissions | null>(null);
const keyword = ref('');
const status = ref('ACTIVE');
const drawerOpen = ref(false);
const editing = ref<PlatformStoreMapping | null>(null);
const form = reactive<MappingForm>({
  aestheticStoreId: undefined,
  platformStoreId: '',
  platformOrgId: '',
  platformDepartmentId: '',
  status: 'ACTIVE'
});
const apiContext = computed<AestheticApiContext>(() => props);
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();

function uniqueMappingIds(field: 'platformStoreId' | 'platformOrgId' | 'platformDepartmentId') {
  return [...new Set(mappingCatalog.value
    .map(item => item[field])
    .filter((value): value is number => Number.isInteger(value) && Number(value) > 0))]
    .sort((left, right) => left - right);
}

const platformStoreOptions = computed(() => uniqueMappingIds('platformStoreId'));
const platformOrgOptions = computed(() => uniqueMappingIds('platformOrgId'));
const platformDepartmentOptions = computed(() => uniqueMappingIds('platformDepartmentId'));
const mappedStoreIds = computed(() => new Set(mappingCatalog.value
  .filter(item => item.platformStoreMappingId !== editing.value?.platformStoreMappingId)
  .map(item => item.aestheticStoreId)));

function storeLabel(storeId: number) {
  const store = stores.value.find(item => item.aestheticStoreId === storeId);
  return store ? `${store.storeName} · ${store.storeCode}` : `门店 #${storeId}`;
}

function positiveId(value: string, label: string) {
  const normalized = Number(value.trim());
  if (!Number.isInteger(normalized) || normalized <= 0) {
    ElMessage.warning(`请选择有效的${label}`);
    return undefined;
  }
  return normalized;
}

function optionalId(value: string, label: string) {
  if (!value.trim()) return 0;
  return positiveId(value, label);
}

async function loadMappings() {
  begin();
  try {
    const [mappingPage, mappings, storePage] = await Promise.all([
      listPlatformStoreMappings(apiContext.value, {
        q: keyword.value.trim() || undefined,
        status: status.value || undefined,
        page: pageNum.value,
        pageSize: pageSize.value
      }),
      listAllPlatformStoreMappings(apiContext.value),
      listAllStores(apiContext.value)
    ]);
    rows.value = mappingPage.items;
    mappingCatalog.value = mappings.items;
    stores.value = storePage.items;
    total.value = mappingPage.total;
    permissions.value = mappingPage.permissions;
  } catch (error) {
    rows.value = [];
    mappingCatalog.value = [];
    stores.value = [];
    total.value = 0;
    fail(error, '平台与机构映射加载失败');
  } finally {
    finish();
  }
}

function openCreate() {
  editing.value = null;
  Object.assign(form, {
    aestheticStoreId: undefined,
    platformStoreId: '',
    platformOrgId: '',
    platformDepartmentId: '',
    status: 'ACTIVE'
  });
  drawerOpen.value = true;
}

function openEdit(row: unknown) {
  const mapping = row as PlatformStoreMapping;
  editing.value = mapping;
  Object.assign(form, {
    aestheticStoreId: mapping.aestheticStoreId,
    platformStoreId: String(mapping.platformStoreId),
    platformOrgId: mapping.platformOrgId ? String(mapping.platformOrgId) : '',
    platformDepartmentId: mapping.platformDepartmentId ? String(mapping.platformDepartmentId) : '',
    status: mapping.status
  });
  drawerOpen.value = true;
}

async function submitMapping() {
  if (!form.aestheticStoreId) {
    ElMessage.warning('请选择本地门店');
    return;
  }
  const platformStoreId = positiveId(form.platformStoreId, '平台门店');
  const platformOrgId = optionalId(form.platformOrgId, '平台机构');
  const platformDepartmentId = optionalId(form.platformDepartmentId, '平台部门');
  if (!platformStoreId || platformOrgId === undefined || platformDepartmentId === undefined) return;

  const input: PlatformStoreMappingInput = {
    aestheticStoreId: form.aestheticStoreId,
    platformStoreId,
    platformOrgId,
    platformDepartmentId,
    status: form.status
  };
  isSubmitting.value = true;
  try {
    await savePlatformStoreMapping(apiContext.value, input, editing.value || undefined);
    ElMessage.success(editing.value ? '平台映射已更新' : '平台映射已创建');
    drawerOpen.value = false;
    await loadMappings();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '平台映射保存失败');
  } finally {
    isSubmitting.value = false;
  }
}

function search() {
  pageNum.value = 1;
  void loadMappings();
}

onMounted(loadMappings);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="平台与机构" description="维护医美门店与平台门店、机构及部门之间的业务映射。" :meta="`${total} 条映射`">
      <template #actions>
        <ElButton :icon="Refresh" circle title="刷新平台映射" @click="loadMappings" />
        <ElButton v-if="permissions?.create" type="primary" :icon="Plus" @click="openCreate">新增映射</ElButton>
      </template>
    </PageHeader>

    <section class="filter-bar">
      <ElInput v-model="keyword" clearable placeholder="门店名称或平台标识" :prefix-icon="Search" @keyup.enter="search" />
      <ElSelect v-model="status" clearable placeholder="映射状态" @change="search">
        <ElOption label="生效中" value="ACTIVE" />
        <ElOption label="已停用" value="INACTIVE" />
      </ElSelect>
      <div class="filter-actions"><ElButton type="primary" @click="search">查询</ElButton></div>
    </section>

    <RequestState
      :loading="isLoading"
      :forbidden="isForbidden"
      :error="accessError"
      :empty="!rows.length"
      empty-title="暂无平台映射"
      empty-description="为本地门店建立平台与机构映射后，可在跨系统业务中使用统一组织标识。"
      @retry="loadMappings"
    >
      <section class="workspace-section table-section">
        <div class="table-scroll">
          <ElTable :data="rows" row-key="platformStoreMappingId" stripe>
            <ElTableColumn label="本地门店" min-width="210"><template #default="scope"><strong>{{ storeLabel(scope.row.aestheticStoreId) }}</strong></template></ElTableColumn>
            <ElTableColumn label="平台门店 ID" min-width="140"><template #default="scope">#{{ scope.row.platformStoreId }}</template></ElTableColumn>
            <ElTableColumn label="机构与部门" min-width="220"><template #default="scope"><strong>{{ scope.row.platformOrgId ? `机构 #${scope.row.platformOrgId}` : '未关联机构' }}</strong><small class="cell-secondary">{{ scope.row.platformDepartmentId ? `部门 #${scope.row.platformDepartmentId}` : '未关联部门' }}</small></template></ElTableColumn>
            <ElTableColumn label="状态" width="96"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'ACTIVE' ? 'success' : 'info'">{{ scope.row.status === 'ACTIVE' ? '生效中' : '已停用' }}</ElTag></template></ElTableColumn>
            <ElTableColumn v-if="permissions?.update" label="操作" width="90" fixed="right"><template #default="scope"><ElButton link type="primary" :icon="EditPen" @click="openEdit(scope.row)">编辑</ElButton></template></ElTableColumn>
          </ElTable>
        </div>
        <footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" :page-sizes="[20, 50, 100]" layout="total, sizes, prev, pager, next" @change="loadMappings" /></footer>
      </section>
    </RequestState>

    <EmisDrawer v-model="drawerOpen" :title="editing ? '编辑平台映射' : '新增平台映射'" width="560px">
      <ElForm label-position="top" class="drawer-form">
        <div class="form-grid">
          <ElFormItem label="本地门店" required class="form-span">
            <ElSelect v-model="form.aestheticStoreId" filterable :disabled="Boolean(editing)" placeholder="选择本地门店">
              <ElOption
                v-for="store in stores"
                :key="store.aestheticStoreId"
                :label="`${store.storeName} · ${store.storeCode}`"
                :value="store.aestheticStoreId"
                :disabled="store.status !== 'ACTIVE' || mappedStoreIds.has(store.aestheticStoreId)"
              />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="平台门店 ID" required>
            <ElSelect v-model="form.platformStoreId" filterable allow-create default-first-option placeholder="选择或录入平台门店 ID">
              <ElOption v-for="id in platformStoreOptions" :key="id" :label="`平台门店 #${id}`" :value="String(id)" />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="平台机构 ID">
            <ElSelect v-model="form.platformOrgId" filterable allow-create default-first-option placeholder="选择或录入平台机构 ID">
              <ElOption v-for="id in platformOrgOptions" :key="id" :label="`平台机构 #${id}`" :value="String(id)" />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="平台部门 ID">
            <ElSelect v-model="form.platformDepartmentId" filterable allow-create default-first-option placeholder="选择或录入平台部门 ID">
              <ElOption v-for="id in platformDepartmentOptions" :key="id" :label="`平台部门 #${id}`" :value="String(id)" />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label="映射状态">
            <ElSelect v-model="form.status"><ElOption label="生效中" value="ACTIVE" /><ElOption label="已停用" value="INACTIVE" /></ElSelect>
          </ElFormItem>
        </div>
      </ElForm>
      <template #footer>
        <ElButton @click="drawerOpen = false">取消</ElButton>
        <ElButton type="primary" :loading="isSubmitting" @click="submitMapping">保存映射</ElButton>
      </template>
    </EmisDrawer>
  </section>
</template>
