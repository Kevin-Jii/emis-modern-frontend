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
  createPackageRecord, createWorkSchedule, listCatalogOptions, listPackageRecords, listResourceOptions,
  listWorkSchedules, type CatalogOption, type PackageInput, type PackageRecord, type ResourceOption,
  type WorkSchedule, type WorkScheduleInput
} from '../api/operations-api';
import PageHeader from '../components/PageHeader.vue';
import RequestState from '../components/RequestState.vue';
import {useRequestState} from '../composables/request-state';
import {shanghaiBusinessDate} from '../business-date';

type CatalogTab = 'TREATMENT_ITEM' | 'PACKAGE' | 'RESOURCE' | 'SCHEDULE';

const props = defineProps<{projectId: string; apiBaseUrl: string; accessToken?: string}>();
const activeTab = ref<CatalogTab>('TREATMENT_ITEM');
const keyword = ref('');
const rows = ref<CatalogItem[]>([]);
const packageRows = ref<PackageRecord[]>([]);
const scheduleRows = ref<WorkSchedule[]>([]);
const resourceOptions = ref<ResourceOption[]>([]);
const catalogOptions = ref<CatalogOption[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = ref(20);
const permissions = ref<AestheticPermissions | null>(null);
const drawerOpen = ref(false);
const drawerMode = ref<'CATALOG' | 'PACKAGE' | 'SCHEDULE'>('CATALOG');
const form = reactive<CatalogInput>({resourceType: 'TREATMENT_ITEM', code: '', name: '', category: '', price: '0.00', unit: '', durationMinutes: 30, externalUserId: undefined, departmentId: undefined, aestheticStoreId: undefined, status: 'ACTIVE', version: 1});
const packageForm = reactive<PackageInput>({packageCode: '', name: '', price: '0.00', status: 'ACTIVE', items: []});
const scheduleForm = reactive<WorkScheduleInput>({resourceId: 0, aestheticStoreId: undefined, shiftDefinitionId: undefined, employeeScheduleId: undefined, scheduleDate: shanghaiBusinessDate(), startTime: '09:00', endTime: '18:00', capacity: 1});
const {isLoading, isForbidden, isSubmitting, accessError, begin, fail, finish} = useRequestState();
const apiContext = computed<AestheticApiContext>(() => props);
const drawerTitle = computed(() => ({CATALOG: '新增目录资源', PACKAGE: '新建项目套餐', SCHEDULE: '新增资源排班'}[drawerMode.value]));
const packageItemTotal = computed(() => packageForm.items.reduce((sum, item) => sum + Number(item.unitPrice || 0) * item.quantity, 0).toFixed(2));

function resourceName(resourceId: number) {
  const resource = resourceOptions.value.find((item) => item.resourceId === resourceId);
  return resource ? `${resource.name} · ${resource.resourceCode}` : `资源 #${resourceId}`;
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
        listResourceOptions(apiContext.value, {status: 'ACTIVE', page: 1, pageSize: 500})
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
      const catalog = await listCatalogOptions(apiContext.value, {status: 'ACTIVE', page: 1, pageSize: 500});
      catalogOptions.value = catalog.items;
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '治疗项目加载失败');
      return;
    }
    addPackageItem();
  } else if (activeTab.value === 'SCHEDULE') {
    drawerMode.value = 'SCHEDULE';
    Object.assign(scheduleForm, {resourceId: 0, aestheticStoreId: undefined, shiftDefinitionId: undefined, employeeScheduleId: undefined, scheduleDate: shanghaiBusinessDate(), startTime: '09:00', endTime: '18:00', capacity: 1});
    if (!resourceOptions.value.length) {
      const resources = await listResourceOptions(apiContext.value, {status: 'ACTIVE', page: 1, pageSize: 500});
      resourceOptions.value = resources.items;
    }
  } else {
    drawerMode.value = 'CATALOG';
    Object.assign(form, {resourceId: undefined, resourceType: activeTab.value === 'RESOURCE' ? 'ROOM' : 'TREATMENT_ITEM', code: '', name: '', category: '', price: '0.00', unit: '', durationMinutes: 30, externalUserId: undefined, departmentId: undefined, aestheticStoreId: undefined, status: 'ACTIVE', version: 1});
  }
  drawerOpen.value = true;
}

function addPackageItem() {
  packageForm.items.push({catalogItemId: 0, quantity: 1, unitPrice: '0.00'});
}

function removePackageItem(index: number) {
  if (packageForm.items.length > 1) packageForm.items.splice(index, 1);
}

function selectPackageCatalog(index: number, catalogItemId: number) {
  const item = catalogOptions.value.find((option) => option.catalogItemId === catalogItemId);
  if (item) packageForm.items[index]!.unitPrice = item.price;
}

async function submitCatalog() {
  if (!form.code.trim() || !form.name.trim()) {
    ElMessage.warning('请填写资源编码和名称');
    return;
  }
  const price = form.price === undefined ? undefined : normalizeMoneyInput(form.price);
  if (form.price !== undefined && !price) {
    ElMessage.warning('标准价格必须是最多两位小数的金额');
    return;
  }
  if (form.resourceType === 'STAFF' && (!form.externalUserId || !form.departmentId || !form.aestheticStoreId)) {
    ElMessage.warning('人员资源必须关联平台用户、部门和医美门店');
    return;
  }
  await saveCatalogItem(apiContext.value, {...form, code: form.code.trim(), name: form.name.trim(), price: price || undefined});
}

async function submitPackage() {
  const price = normalizeMoneyInput(packageForm.price);
  const items = packageForm.items.map((item) => ({...item, unitPrice: normalizeMoneyInput(item.unitPrice) || ''}));
  if (!packageForm.packageCode.trim() || !packageForm.name.trim() || !price || !items.length || items.some((item) => !item.catalogItemId || item.quantity <= 0 || !item.unitPrice)) {
    throw new Error('请完整填写套餐编码、名称、价格和每一条套餐明细');
  }
  await createPackageRecord(apiContext.value, {...packageForm, packageCode: packageForm.packageCode.trim(), name: packageForm.name.trim(), price, items});
}

async function submitSchedule() {
  if (!scheduleForm.resourceId || !scheduleForm.scheduleDate || !scheduleForm.startTime || !scheduleForm.endTime || scheduleForm.startTime >= scheduleForm.endTime || scheduleForm.capacity <= 0) {
    throw new Error('请填写有效的资源、日期、起止时间和容量');
  }
  const resource = resourceOptions.value.find((item) => item.resourceId === scheduleForm.resourceId);
  if (resource?.type === 'STAFF' && (!scheduleForm.aestheticStoreId || !scheduleForm.shiftDefinitionId || !scheduleForm.employeeScheduleId)) {
    throw new Error('人员资源必须关联门店、班次定义和员工排班');
  }
  await createWorkSchedule(apiContext.value, {...scheduleForm});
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
          <ElTableColumn prop="capacity" label="容量" width="80" align="right" /><ElTableColumn label="关联" min-width="170"><template #default="scope">门店 #{{ scope.row.aestheticStoreId || '—' }} · 班次 #{{ scope.row.shiftDefinitionId || '—' }}</template></ElTableColumn>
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
        <ElFormItem v-if="activeTab === 'RESOURCE'" label="资源类型" required><ElSelect v-model="form.resourceType"><ElOption label="人员" value="STAFF" /><ElOption label="房间" value="ROOM" /><ElOption label="设备" value="EQUIPMENT" /></ElSelect></ElFormItem>
        <template v-if="activeTab === 'RESOURCE' && form.resourceType === 'STAFF'">
          <ElFormItem label="平台用户 ID" required><ElInputNumber v-model="form.externalUserId" :min="1" controls-position="right" /></ElFormItem>
          <ElFormItem label="平台部门 ID" required><ElInputNumber v-model="form.departmentId" :min="1" controls-position="right" /></ElFormItem>
          <ElFormItem label="医美门店 ID" required><ElInputNumber v-model="form.aestheticStoreId" :min="1" controls-position="right" /></ElFormItem>
        </template>
        <ElFormItem label="资源分类"><ElInput v-model="form.category" maxlength="80" /></ElFormItem><ElFormItem label="状态"><ElSelect v-model="form.status"><ElOption label="启用" value="ACTIVE" /><ElOption label="停用" value="INACTIVE" /></ElSelect></ElFormItem>
        <ElFormItem label="标准价格"><ElInput v-model="form.price" inputmode="decimal" placeholder="0.00" /></ElFormItem><ElFormItem label="计价单位"><ElInput v-model="form.unit" maxlength="20" /></ElFormItem>
        <ElFormItem label="标准时长（分钟）"><ElInputNumber v-model="form.durationMinutes" :min="0" :step="5" /></ElFormItem>
      </div></ElForm>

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
        <ElFormItem label="预约资源" required class="form-span"><ElSelect v-model="scheduleForm.resourceId" filterable><ElOption v-for="resource in resourceOptions" :key="resource.resourceId" :label="`${resource.name} · ${resource.type} · ${resource.resourceCode}`" :value="resource.resourceId" /></ElSelect></ElFormItem>
        <ElFormItem label="排班日期" required><ElDatePicker v-model="scheduleForm.scheduleDate" type="date" value-format="YYYY-MM-DD" /></ElFormItem><ElFormItem label="容量" required><ElInputNumber v-model="scheduleForm.capacity" :min="1" controls-position="right" /></ElFormItem>
        <ElFormItem label="开始时间" required><ElTimePicker v-model="scheduleForm.startTime" value-format="HH:mm" format="HH:mm" /></ElFormItem><ElFormItem label="结束时间" required><ElTimePicker v-model="scheduleForm.endTime" value-format="HH:mm" format="HH:mm" /></ElFormItem>
        <ElFormItem label="门店 ID"><ElInputNumber v-model="scheduleForm.aestheticStoreId" :min="1" controls-position="right" /></ElFormItem><ElFormItem label="班次定义 ID"><ElInputNumber v-model="scheduleForm.shiftDefinitionId" :min="1" controls-position="right" /></ElFormItem>
        <ElFormItem label="员工排班 ID"><ElInputNumber v-model="scheduleForm.employeeScheduleId" :min="1" controls-position="right" /></ElFormItem>
      </div><p class="form-hint">人员资源必须关联门店、班次定义和员工排班；房间与设备可只设置日期、时段和容量。</p></ElForm>
      <template #footer><ElButton @click="drawerOpen = false">取消</ElButton><ElButton type="primary" :loading="isSubmitting" @click="submitDrawer">保存</ElButton></template>
    </EmisDrawer>
  </section>
</template>
