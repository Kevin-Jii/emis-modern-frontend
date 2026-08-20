<script setup lang="ts">
import {computed, onMounted, reactive, ref, watch} from 'vue';
import {
  ElButton, ElDatePicker, ElForm, ElFormItem, ElInput, ElInputNumber, ElMessage, ElOption,
  ElPagination, ElSelect, ElTable, ElTableColumn, ElTabs, ElTabPane, ElTag, ElTimePicker
} from 'element-plus';
import {Delete, Plus, Refresh, Search} from '@element-plus/icons-vue';
import {EmisDrawer} from '@emis/ui-vue';
import {
  formatMoney, listCatalogItems, normalizeMoneyInput, saveCatalogItem,
  type AestheticApiContext, type AestheticPermissions, type CatalogInput, type CatalogItem
} from '../api/aesthetic-api';
import {
  createPackageRecord, createWorkSchedule, listAllCatalogOptions, listAllEmployeeSchedules, listAllResourceOptions,
  listAllShiftDefinitions, listAllStores, listPackageRecords, listWorkSchedules, type AestheticStore,
  type CatalogOption, type EmployeeSchedule, type PackageInput, type PackageItemInput, type PackageRecord, type ResourceOption,
  type ShiftDefinition, type WorkSchedule, type WorkScheduleInput
} from '../api/operations-api';
import {searchProjectDirectoryUsers, type ProjectDirectoryUser} from '../api/platform-directory-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';
import {shanghaiBusinessDate, shanghaiLocalDateTime} from '../business-date';
import {isSelectedId} from '../form-selection';

type CatalogTab = 'TREATMENT_ITEM' | 'PACKAGE' | 'RESOURCE' | 'SCHEDULE';
type PackageItemDraft = Omit<PackageItemInput, 'catalogItemId'> & {catalogItemId?: number};
type PackageDraft = Omit<PackageInput, 'items'> & {items: PackageItemDraft[]};
type WorkScheduleDraft = Omit<WorkScheduleInput, 'resourceId'> & {resourceId?: number};

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const activeTab = ref<CatalogTab>('TREATMENT_ITEM');
const keyword = ref('');
const rows = ref<CatalogItem[]>([]);
const packageRows = ref<PackageRecord[]>([]);
const scheduleRows = ref<WorkSchedule[]>([]);
const resourceOptions = ref<ResourceOption[]>([]);
const catalogOptions = ref<CatalogOption[]>([]);
const storeOptions = ref<AestheticStore[]>([]);
const shiftOptions = ref<ShiftDefinition[]>([]);
const employeeScheduleOptions = ref<EmployeeSchedule[]>([]);
const userOptions = ref<ProjectDirectoryUser[]>([]);
const usersLoading = ref(false);
const userOptionsError = ref('');
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<AestheticPermissions | null>(null);
const drawerOpen = ref(false);
const drawerMode = ref<'CATALOG' | 'PACKAGE' | 'SCHEDULE'>('CATALOG');
const form = reactive<CatalogInput>({resourceType: 'TREATMENT_ITEM', code: '', name: '', category: '', price: '0.00', unit: '', durationMinutes: 30, externalUserId: undefined, departmentId: undefined, aestheticStoreId: undefined, status: 'ACTIVE', version: 1});
const packageForm = reactive<PackageDraft>({packageCode: '', name: '', price: '0.00', status: 'ACTIVE', items: []});
const scheduleForm = reactive<WorkScheduleDraft>({resourceId: undefined, aestheticStoreId: undefined, shiftDefinitionId: undefined, employeeScheduleId: undefined, scheduleDate: shanghaiBusinessDate(), startTime: '09:00', endTime: '18:00', capacity: 1});
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();
const apiContext = computed<AestheticApiContext>(() => props);
const drawerTitle = computed(() => ({CATALOG: '新增目录资源', PACKAGE: '新建项目套餐', SCHEDULE: '新增资源排班'}[drawerMode.value]));
const packageItemTotal = computed(() => packageForm.items.reduce((sum, item) => sum + Number(item.unitPrice || 0) * item.quantity, 0).toFixed(2));
const activeStores = computed(() => storeOptions.value.filter(item => item.status === 'ACTIVE'));
const selectedDirectoryUser = computed(() => userOptions.value.find(item => item.userId === form.externalUserId));
const selectedScheduleResource = computed(() => resourceOptions.value.find(item => item.resourceId === scheduleForm.resourceId));
const availableScheduleShifts = computed(() => shiftOptions.value.filter(item => item.status === 'ACTIVE' && item.aestheticStoreId === scheduleForm.aestheticStoreId));
function employeeScheduleWindow(item: EmployeeSchedule) {
  const start = shanghaiLocalDateTime(item.scheduledStart);
  const end = shanghaiLocalDateTime(item.scheduledEnd);
  return {start, end, sameDay: start.slice(0, 10) === end.slice(0, 10), startTime: start.slice(11, 16), endTime: end.slice(11, 16)};
}
const availableEmployeeSchedules = computed(() => {
  const resource = selectedScheduleResource.value;
  if (!resource || resource.type !== 'STAFF') return [];
  return employeeScheduleOptions.value.filter(item => item.status === 'SCHEDULED'
    && item.scheduleDate === scheduleForm.scheduleDate
    && item.aestheticStoreId === resource.aestheticStoreId
    && item.externalEmployeeUserId === resource.externalUserId
    && (!resource.departmentId || item.externalDepartmentId === resource.departmentId)
    && employeeScheduleWindow(item).sameDay
    && employeeScheduleWindow(item).endTime > employeeScheduleWindow(item).startTime);
});

function resourceName(resourceId: number) {
  const resource = resourceOptions.value.find((item) => item.resourceId === resourceId);
  return resource ? `${resource.name} · ${resource.resourceCode}` : `资源 #${resourceId}`;
}

function storeName(storeId?: number) {
  if (!storeId) return '未关联门店';
  return storeOptions.value.find(item => item.aestheticStoreId === storeId)?.storeName || `门店 #${storeId}`;
}

function shiftName(shiftId?: number) {
  if (!shiftId) return '未关联班次';
  return shiftOptions.value.find(item => item.shiftDefinitionId === shiftId)?.shiftName || `班次 #${shiftId}`;
}

async function searchUsers(query = '') {
  usersLoading.value = true;
  userOptionsError.value = '';
  try {
    userOptions.value = await searchProjectDirectoryUsers(apiContext.value, query);
  } catch (error) {
    userOptions.value = [];
    userOptionsError.value = error instanceof Error ? error.message : '平台人员加载失败';
  } finally {
    usersLoading.value = false;
  }
}

async function loadStoresAndUsers() {
  const stores = await listAllStores(apiContext.value);
  storeOptions.value = stores.items;
  await searchUsers();
}

async function loadScheduleAssociations() {
  const [stores, shifts, employeeSchedules] = await Promise.all([
    listAllStores(apiContext.value),
    listAllShiftDefinitions(apiContext.value),
    listAllEmployeeSchedules(apiContext.value, {status: 'SCHEDULED'})
  ]);
  storeOptions.value = stores.items;
  shiftOptions.value = shifts.items;
  employeeScheduleOptions.value = employeeSchedules.items;
}

async function loadActiveTab() {
  begin();
  try {
    if (activeTab.value === 'PACKAGE') {
      const result = await listPackageRecords(apiContext.value, {q: keyword.value.trim() || undefined, page: pageNum.value, pageSize: pageSize.value});
      packageRows.value = result.items;
      total.value = result.total;
      permissions.value = result.permissions;
      return;
    }
    if (activeTab.value === 'SCHEDULE') {
      const [result, resources] = await Promise.all([
        listWorkSchedules(apiContext.value, {q: keyword.value.trim() || undefined, page: pageNum.value, pageSize: pageSize.value}),
        listAllResourceOptions(apiContext.value, {status: 'ACTIVE'}),
        loadScheduleAssociations()
      ]);
      scheduleRows.value = result.items;
      resourceOptions.value = resources.items;
      total.value = result.total;
      permissions.value = result.permissions;
      return;
    }
    const result = await listCatalogItems(apiContext.value, {
      resourceType: activeTab.value, keyword: keyword.value.trim() || undefined, page: pageNum.value, pageSize: pageSize.value
    });
    rows.value = result.items;
    total.value = result.total;
    permissions.value = result.permissions;
  } catch (error) {
    rows.value = [];
    packageRows.value = [];
    scheduleRows.value = [];
    total.value = 0;
    fail(error, '目录与资源加载失败');
  } finally {
    finish();
  }
}

async function openCreate() {
  if (activeTab.value === 'PACKAGE') {
    drawerMode.value = 'PACKAGE';
    Object.assign(packageForm, {packageCode: '', name: '', price: '0.00', status: 'ACTIVE', items: []});
    try {
      const catalog = await listAllCatalogOptions(apiContext.value, {status: 'ACTIVE'});
      catalogOptions.value = catalog.items;
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '治疗项目加载失败');
      return;
    }
    addPackageItem();
  } else if (activeTab.value === 'SCHEDULE') {
    drawerMode.value = 'SCHEDULE';
    Object.assign(scheduleForm, {resourceId: undefined, aestheticStoreId: undefined, shiftDefinitionId: undefined, employeeScheduleId: undefined, scheduleDate: shanghaiBusinessDate(), startTime: '09:00', endTime: '18:00', capacity: 1});
    try {
      if (!resourceOptions.value.length) {
        const resources = await listAllResourceOptions(apiContext.value, {status: 'ACTIVE'});
        resourceOptions.value = resources.items;
      }
      await loadScheduleAssociations();
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '资源关联选项加载失败');
      return;
    }
  } else {
    drawerMode.value = 'CATALOG';
    Object.assign(form, {resourceId: undefined, resourceType: activeTab.value === 'RESOURCE' ? 'ROOM' : 'TREATMENT_ITEM', code: '', name: '', category: '', price: '0.00', unit: '', durationMinutes: 30, externalUserId: undefined, departmentId: undefined, aestheticStoreId: undefined, status: 'ACTIVE', version: 1});
    if (activeTab.value === 'RESOURCE') {
      try {
        await loadStoresAndUsers();
      } catch (error) {
        ElMessage.error(error instanceof Error ? error.message : '人员资源选项加载失败');
        return;
      }
    }
  }
  drawerOpen.value = true;
}

function addPackageItem() {
  packageForm.items.push({catalogItemId: undefined, quantity: 1, unitPrice: '0.00'});
}

function removePackageItem(index: number) {
  if (packageForm.items.length > 1) packageForm.items.splice(index, 1);
}

function selectPackageCatalog(index: number, catalogItemId?: number) {
  const item = catalogOptions.value.find((option) => option.catalogItemId === catalogItemId);
  if (item) packageForm.items[index]!.unitPrice = item.price;
}

function selectDirectoryUser(userId: number) {
  const user = userOptions.value.find(item => item.userId === userId);
  form.departmentId = user?.departmentId || undefined;
}

function selectResourceType(resourceType: string) {
  if (resourceType === 'STAFF') return;
  form.externalUserId = undefined;
  form.departmentId = undefined;
}

function selectScheduleResource(resourceId?: number) {
  const resource = resourceOptions.value.find(item => item.resourceId === resourceId);
  scheduleForm.shiftDefinitionId = undefined;
  scheduleForm.employeeScheduleId = undefined;
  scheduleForm.aestheticStoreId = resource?.aestheticStoreId;
}

function selectEmployeeSchedule(employeeScheduleId: number) {
  const schedule = employeeScheduleOptions.value.find(item => item.employeeScheduleId === employeeScheduleId);
  if (!schedule) return;
  const window = employeeScheduleWindow(schedule);
  scheduleForm.aestheticStoreId = schedule.aestheticStoreId;
  scheduleForm.shiftDefinitionId = schedule.shiftDefinitionId;
  scheduleForm.startTime = window.startTime;
  scheduleForm.endTime = window.endTime;
}

async function submitCatalog() {
  if (!form.code.trim() || !form.name.trim()) {
    ElMessage.warning('请填写资源编码和名称');
    return;
  }
  if (!form.durationMinutes || form.durationMinutes <= 0) {
    ElMessage.warning('标准时长必须大于 0 分钟');
    return;
  }
  const price = form.price === undefined ? undefined : normalizeMoneyInput(form.price);
  if (form.price !== undefined && !price) {
    ElMessage.warning('标准价格必须是最多两位小数的金额');
    return;
  }
  if (activeTab.value === 'RESOURCE' && !form.aestheticStoreId) {
    ElMessage.warning('预约资源必须归属医美门店');
    return;
  }
  if (form.resourceType === 'STAFF' && (!form.externalUserId || !form.departmentId)) {
    ElMessage.warning('人员资源必须关联平台用户、部门和医美门店');
    return;
  }
  await saveCatalogItem(apiContext.value, {...form, code: form.code.trim(), name: form.name.trim(), price: price || undefined});
}

async function submitPackage() {
  const price = normalizeMoneyInput(packageForm.price);
  const itemDrafts = packageForm.items.map((item) => ({...item, unitPrice: normalizeMoneyInput(item.unitPrice) || ''}));
  if (!packageForm.packageCode.trim() || !packageForm.name.trim() || !price || !itemDrafts.length || itemDrafts.some((item) => !isSelectedId(item.catalogItemId) || item.quantity <= 0 || !item.unitPrice)) {
    throw new Error('请完整填写套餐编码、名称、价格和每一条套餐明细');
  }
  const items: PackageItemInput[] = itemDrafts.map((item) => {
    if (!isSelectedId(item.catalogItemId)) throw new Error('套餐明细缺少治疗项目');
    return {...item, catalogItemId: item.catalogItemId, unitPrice: item.unitPrice};
  });
  await createPackageRecord(apiContext.value, {...packageForm, packageCode: packageForm.packageCode.trim(), name: packageForm.name.trim(), price, items});
}

async function submitSchedule() {
  const {resourceId} = scheduleForm;
  if (!isSelectedId(resourceId) || !scheduleForm.aestheticStoreId || !scheduleForm.scheduleDate || !scheduleForm.startTime || !scheduleForm.endTime || scheduleForm.startTime >= scheduleForm.endTime || scheduleForm.capacity <= 0) {
    throw new Error('请填写有效的资源、归属门店、日期、起止时间和容量');
  }
  const resource = resourceOptions.value.find((item) => item.resourceId === resourceId);
  if (!resource || resource.aestheticStoreId !== scheduleForm.aestheticStoreId) {
    throw new Error('资源排班门店必须与资源归属门店一致');
  }
  if (resource?.type === 'STAFF' && (!scheduleForm.aestheticStoreId || !scheduleForm.shiftDefinitionId || !scheduleForm.employeeScheduleId)) {
    throw new Error('人员资源必须关联门店、班次定义和员工排班');
  }
  if (resource?.type === 'STAFF' && !availableEmployeeSchedules.value.some(item => item.employeeScheduleId === scheduleForm.employeeScheduleId)) {
    throw new Error('请选择与人员、部门、门店和排班日期匹配的有效员工排班');
  }
  const input: WorkScheduleInput = {...scheduleForm, resourceId};
  await createWorkSchedule(apiContext.value, input);
}

async function submitDrawer() {
  isSubmitting.value = true;
  try {
    if (drawerMode.value === 'PACKAGE') await submitPackage();
    else if (drawerMode.value === 'SCHEDULE') await submitSchedule();
    else await submitCatalog();
    ElMessage.success(drawerMode.value === 'PACKAGE' ? '套餐及明细已创建' : drawerMode.value === 'SCHEDULE' ? '资源排班已创建' : '目录资源已创建');
    drawerOpen.value = false;
    await loadActiveTab();
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '保存失败');
  } finally {
    isSubmitting.value = false;
  }
}

watch(activeTab, () => {
  keyword.value = '';
  pageNum.value = 1;
  void loadActiveTab();
});
watch(() => scheduleForm.scheduleDate, () => {
  if (selectedScheduleResource.value?.type !== 'STAFF') return;
  scheduleForm.shiftDefinitionId = undefined;
  scheduleForm.employeeScheduleId = undefined;
});
onMounted(loadActiveTab);
</script>

<template>
  <section class="workspace-page">
    <PageHeader title="目录与资源配置" description="维护治疗项目、套餐明细、预约资源及可用排班。" :meta="`${total} 条记录`">
      <template #actions>
        <ElButton :icon="Refresh" circle title="刷新目录" @click="loadActiveTab" />
        <ElButton v-if="permissions?.create" type="primary" :icon="Plus" @click="openCreate">{{ activeTab === 'PACKAGE' ? '新建套餐' : activeTab === 'SCHEDULE' ? '新增排班' : '新增资源' }}</ElButton>
      </template>
    </PageHeader>
    <ElTabs v-model="activeTab" class="resource-tabs">
      <ElTabPane label="治疗项目" name="TREATMENT_ITEM" /><ElTabPane label="套餐" name="PACKAGE" />
      <ElTabPane label="预约资源" name="RESOURCE" /><ElTabPane label="资源排班" name="SCHEDULE" />
    </ElTabs>
    <section class="filter-bar compact-filter">
      <ElInput v-model="keyword" clearable placeholder="编码、名称或业务标识" :prefix-icon="Search" @keyup.enter="loadActiveTab" />
      <div class="filter-actions"><ElButton type="primary" @click="loadActiveTab">查询</ElButton></div>
    </section>
    <RequestState :loading="isLoading" :forbidden="isForbidden" :error="accessError" :empty="total === 0" empty-title="当前目录暂无记录" empty-description="新增配置后才能用于预约、咨询和治疗执行。" @retry="loadActiveTab">
      <section class="workspace-section table-section">
        <div v-if="activeTab === 'PACKAGE'" class="table-scroll"><ElTable :data="packageRows" row-key="packageId" stripe>
          <ElTableColumn prop="packageCode" label="套餐编码" min-width="130" /><ElTableColumn prop="name" label="套餐名称" min-width="190" />
          <ElTableColumn label="套餐价" min-width="110" align="right"><template #default="scope">{{ formatMoney(scope.row.price) }}</template></ElTableColumn>
          <ElTableColumn label="明细" min-width="100" align="right"><template #default="scope">{{ scope.row.items?.length || '列表未展开' }}</template></ElTableColumn>
          <ElTableColumn label="状态" width="90"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'ACTIVE' ? 'success' : 'info'">{{ scope.row.status === 'ACTIVE' ? '启用' : '停用' }}</ElTag></template></ElTableColumn>
        </ElTable></div>
        <div v-else-if="activeTab === 'SCHEDULE'" class="table-scroll"><ElTable :data="scheduleRows" row-key="workScheduleId" stripe>
          <ElTableColumn label="预约资源" min-width="190"><template #default="scope">{{ resourceName(scope.row.resourceId) }}</template></ElTableColumn>
          <ElTableColumn prop="scheduleDate" label="日期" width="112" /><ElTableColumn label="可用时段" min-width="150"><template #default="scope">{{ scope.row.startTime.slice(0, 5) }} - {{ scope.row.endTime.slice(0, 5) }}</template></ElTableColumn>
          <ElTableColumn prop="capacity" label="容量" width="80" align="right" /><ElTableColumn label="关联" min-width="210"><template #default="scope">{{ storeName(scope.row.aestheticStoreId) }} · {{ shiftName(scope.row.shiftDefinitionId) }}</template></ElTableColumn>
          <ElTableColumn label="状态" width="100"><template #default="scope"><ElTag effect="plain" type="success">{{ scope.row.status === 'AVAILABLE' ? '可预约' : scope.row.status }}</ElTag></template></ElTableColumn>
        </ElTable></div>
        <div v-else class="table-scroll"><ElTable :data="rows" row-key="resourceId" stripe>
          <ElTableColumn prop="code" label="资源编码" min-width="130" /><ElTableColumn prop="name" label="资源名称" min-width="190" /><ElTableColumn prop="category" label="分类" min-width="120" />
          <ElTableColumn v-if="activeTab === 'RESOURCE'" prop="resourceType" label="资源类型" min-width="110" />
          <ElTableColumn label="价格" min-width="110" align="right"><template #default="scope">{{ formatMoney(scope.row.price) }}</template></ElTableColumn>
          <ElTableColumn prop="durationMinutes" label="时长(分)" width="100" align="right" /><ElTableColumn label="状态" width="90"><template #default="scope"><ElTag effect="plain" :type="scope.row.status === 'ACTIVE' ? 'success' : 'info'">{{ scope.row.status === 'ACTIVE' ? '启用' : '停用' }}</ElTag></template></ElTableColumn>
        </ElTable></div>
        <footer class="pagination-bar"><ElPagination v-model:current-page="pageNum" v-model:page-size="pageSize" :total="total" :page-sizes="[20, 50, 100]" layout="total, sizes, prev, pager, next" @change="loadActiveTab" /></footer>
      </section>
    </RequestState>

    <EmisDrawer v-model="drawerOpen" :title="drawerTitle" width="680px">
      <ElForm v-if="drawerMode === 'CATALOG'" label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem label="资源编码" required><ElInput v-model="form.code" maxlength="64" /></ElFormItem><ElFormItem label="资源名称" required><ElInput v-model="form.name" maxlength="120" /></ElFormItem>
        <ElFormItem v-if="activeTab === 'RESOURCE'" label="资源类型" required><ElSelect v-model="form.resourceType" @change="selectResourceType"><ElOption label="人员" value="STAFF" /><ElOption label="房间" value="ROOM" /><ElOption label="设备" value="EQUIPMENT" /></ElSelect></ElFormItem>
        <template v-if="activeTab === 'RESOURCE' && form.resourceType === 'STAFF'">
          <ElFormItem label="平台用户" required><ElSelect v-model="form.externalUserId" filterable remote reserve-keyword :remote-method="searchUsers" :loading="usersLoading" @change="selectDirectoryUser"><ElOption v-for="user in userOptions" :key="user.userId" :label="`${user.realName || user.userName} · ${user.employeeNo}`" :value="user.userId" /></ElSelect></ElFormItem>
          <ElFormItem label="平台部门" required><ElInput :model-value="selectedDirectoryUser?.departmentName || (form.departmentId ? `部门 #${form.departmentId}` : '')" disabled /></ElFormItem>
        </template>
        <ElFormItem v-if="activeTab === 'RESOURCE'" label="医美门店" required><ElSelect v-model="form.aestheticStoreId" filterable><ElOption v-for="store in activeStores" :key="store.aestheticStoreId" :label="`${store.storeName} · ${store.storeCode}`" :value="store.aestheticStoreId" /></ElSelect></ElFormItem>
        <ElFormItem label="资源分类"><ElInput v-model="form.category" maxlength="80" /></ElFormItem><ElFormItem label="状态"><ElSelect v-model="form.status"><ElOption label="启用" value="ACTIVE" /><ElOption label="停用" value="INACTIVE" /></ElSelect></ElFormItem>
        <ElFormItem label="标准价格"><ElInput v-model="form.price" inputmode="decimal" placeholder="0.00" /></ElFormItem><ElFormItem label="计价单位"><ElInput v-model="form.unit" maxlength="20" /></ElFormItem>
        <ElFormItem label="标准时长（分钟）"><ElInputNumber v-model="form.durationMinutes" :min="1" :step="5" /></ElFormItem>
      </div><p v-if="drawerMode === 'CATALOG' && activeTab === 'RESOURCE' && userOptionsError" class="form-hint">{{ userOptionsError }}</p></ElForm>

      <ElForm v-else-if="drawerMode === 'PACKAGE'" label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem label="套餐编码" required><ElInput v-model="packageForm.packageCode" maxlength="64" /></ElFormItem><ElFormItem label="套餐名称" required><ElInput v-model="packageForm.name" maxlength="120" /></ElFormItem>
        <ElFormItem label="套餐售价" required><ElInput v-model="packageForm.price" inputmode="decimal" /></ElFormItem><ElFormItem label="状态"><ElSelect v-model="packageForm.status"><ElOption label="启用" value="ACTIVE" /><ElOption label="停用" value="INACTIVE" /></ElSelect></ElFormItem>
      </div><section class="package-editor"><header><div><h3>套餐项目</h3><span>明细价合计 ¥{{ packageItemTotal }}</span></div><ElButton :icon="Plus" @click="addPackageItem">添加项目</ElButton></header>
        <div v-for="(item, index) in packageForm.items" :key="index" class="package-item-row">
          <ElSelect v-model="item.catalogItemId" filterable placeholder="选择治疗项目" @change="selectPackageCatalog(index, item.catalogItemId)"><ElOption v-for="option in catalogOptions" :key="option.catalogItemId" :label="`${option.name} · ${option.itemCode}`" :value="option.catalogItemId" /></ElSelect>
          <ElInputNumber v-model="item.quantity" :min="1" controls-position="right" /><ElInput v-model="item.unitPrice" inputmode="decimal"><template #prepend>¥</template></ElInput>
          <ElButton :icon="Delete" circle title="移除套餐项目" :disabled="packageForm.items.length === 1" @click="removePackageItem(index)" />
        </div>
      </section></ElForm>

      <ElForm v-else label-position="top" class="drawer-form"><div class="form-grid">
        <ElFormItem label="预约资源" required class="form-span"><ElSelect v-model="scheduleForm.resourceId" filterable @change="selectScheduleResource"><ElOption v-for="resource in resourceOptions" :key="resource.resourceId" :label="`${resource.name} · ${resource.type} · ${resource.resourceCode}`" :value="resource.resourceId" /></ElSelect></ElFormItem>
        <ElFormItem label="排班日期" required><ElDatePicker v-model="scheduleForm.scheduleDate" type="date" value-format="YYYY-MM-DD" /></ElFormItem><ElFormItem label="容量" required><ElInputNumber v-model="scheduleForm.capacity" :min="1" controls-position="right" /></ElFormItem>
        <ElFormItem label="开始时间" required><ElTimePicker v-model="scheduleForm.startTime" value-format="HH:mm" format="HH:mm" /></ElFormItem><ElFormItem label="结束时间" required><ElTimePicker v-model="scheduleForm.endTime" value-format="HH:mm" format="HH:mm" /></ElFormItem>
        <ElFormItem label="门店" required><ElSelect v-model="scheduleForm.aestheticStoreId" filterable disabled><ElOption v-for="store in activeStores" :key="store.aestheticStoreId" :label="`${store.storeName} · ${store.storeCode}`" :value="store.aestheticStoreId" /></ElSelect></ElFormItem><ElFormItem v-if="selectedScheduleResource?.type === 'STAFF'" label="班次" required><ElSelect v-model="scheduleForm.shiftDefinitionId" filterable disabled><ElOption v-for="shift in availableScheduleShifts" :key="shift.shiftDefinitionId" :label="`${shift.shiftName} · ${shift.startTime.slice(0, 5)}-${shift.endTime.slice(0, 5)}`" :value="shift.shiftDefinitionId" /></ElSelect></ElFormItem>
        <ElFormItem v-if="selectedScheduleResource?.type === 'STAFF'" label="员工排班" required class="form-span"><ElSelect v-model="scheduleForm.employeeScheduleId" filterable no-data-text="该日期没有匹配的员工排班" @change="selectEmployeeSchedule"><ElOption v-for="schedule in availableEmployeeSchedules" :key="schedule.employeeScheduleId" :label="`${schedule.scheduleDate} · ${employeeScheduleWindow(schedule).startTime}-${employeeScheduleWindow(schedule).endTime} · ${shiftName(schedule.shiftDefinitionId)}`" :value="schedule.employeeScheduleId" /></ElSelect></ElFormItem>
      </div><p class="form-hint">所有资源排班都继承资源归属门店；人员资源还必须关联班次定义和员工排班。</p></ElForm>
      <template #footer><ElButton @click="drawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submitDrawer">保存</ElButton></template>
    </EmisDrawer>
  </section>
</template>
