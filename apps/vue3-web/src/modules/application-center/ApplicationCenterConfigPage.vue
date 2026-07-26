<script setup lang="ts">
import {computed, onMounted, reactive, ref} from 'vue';
import {
  Delete,
  Edit,
  Plus,
  Refresh
} from '@element-plus/icons-vue';
import {
  ElButton,
  ElColorPicker,
  ElDialog,
  ElEmpty,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElSegmented,
  ElSelect,
  ElSwitch,
  ElTable,
  ElTableColumn,
  ElTag,
  ElTooltip
} from 'element-plus';
import {EmisLoadingOverlay, useEmisLoading} from '@emis/ui-vue';
import {
  applicationComponentOptions,
  applicationIcon,
  applicationIconOptions
} from '../../application-registry';
import {
  createApplication,
  createApplicationMenu,
  deleteApplication,
  deleteApplicationMenu,
  listApplicationConfigurations,
  updateApplication,
  updateApplicationMenu,
  type ApplicationCenterContext,
  type ApplicationConfiguration,
  type ApplicationInput,
  type ApplicationMenuConfiguration,
  type ApplicationMenuInput
} from './application-center-api';
import {
  EXTERNAL_MENU_COMPONENT_KEY,
  externalMenuConfigured,
  externalMenuParameterSourceOptions,
  externalMenuTarget,
  isExternalMenuComponent,
  parseExternalMenuPath,
  serializeExternalMenuPath,
  type ExternalMenuParameter
} from './external-menu';

const props = defineProps<{
  projectId: string;
  apiBaseUrl: string;
  accessToken?: string;
}>();
const loadingService = useEmisLoading();
const loadingScope = 'application-config';

const context = computed<ApplicationCenterContext>(() => ({
  projectId: props.projectId,
  apiBaseUrl: props.apiBaseUrl,
  accessToken: props.accessToken
}));
const applications = ref<ApplicationConfiguration[]>([]);
const selectedApplicationId = ref(0);
const loading = computed(() => loadingService.state(loadingScope).pending > 0);
const saving = ref(false);
const applicationDialogVisible = ref(false);
const applicationDialogMode = ref<'create' | 'edit'>('create');
const menuDialogVisible = ref(false);
const menuDialogMode = ref<'create' | 'edit'>('create');
const menuEntryType = ref<'internal' | 'external'>('internal');
const externalTargetUrl = ref('');
const externalParameters = ref<ExternalMenuParameter[]>([]);

const applicationForm = reactive<ApplicationInput>({
  applicationKey: '', name: '', shortName: '', description: '', iconKey: 'grid',
  color: '#2878D0', softColor: '#EAF3FC', orderNum: 10, enabled: true, defaultPath: ''
});
const menuForm = reactive<ApplicationMenuInput>({
  menuKey: '', title: '', path: '', componentKey: '', iconKey: 'list', groupName: '功能菜单',
  permissionModule: '', orderNum: 10, enabled: true, navigationVisible: true,
  patientContextRequired: false
});

const selectedApplication = computed(() => applications.value.find(item => item.applicationId === selectedApplicationId.value));
const selectedMenus = computed(() => selectedApplication.value?.menus || []);
const standardMenuGroups = ['功能菜单', '患者管理', '护理业务', '患者护理单', '医嘱管理', '费用管理', '文书管理', '统计查询', '扩展功能', '应用中心'];
const menuGroupOptions = computed(() => {
  const existingGroups = applications.value.flatMap(application => application.menus.map(menu => String(menu.groupName || '').trim())).filter(Boolean);
  return [...new Set([...standardMenuGroups, ...existingGroups])];
});
const menuEntryTypeOptions = [
  {label: '内部页面', value: 'internal'},
  {label: '外部系统', value: 'external'}
];

async function loadConfigurations(preserveSelection = true) {
  try {
    const rows = await loadingService.track(
      () => listApplicationConfigurations(context.value),
      {
        mode: 'local',
        scope: loadingScope,
        message: '正在加载应用配置...',
        description: '正在同步应用与菜单数据',
        animation: 'dots'
      }
    );
    applications.value = rows;
    if (!preserveSelection || !rows.some(item => item.applicationId === selectedApplicationId.value)) {
      selectedApplicationId.value = rows[0]?.applicationId || 0;
    }
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '应用配置加载失败');
  }
}

function openCreateApplication() {
  applicationDialogMode.value = 'create';
  Object.assign(applicationForm, {
    applicationKey: '', name: '', shortName: '', description: '', iconKey: 'grid',
    color: '#2878D0', softColor: '#EAF3FC', orderNum: nextApplicationOrder(), enabled: true,
    defaultPath: '', version: undefined
  });
  applicationDialogVisible.value = true;
}

function openEditApplication(application: ApplicationConfiguration) {
  applicationDialogMode.value = 'edit';
  Object.assign(applicationForm, {
    applicationKey: application.applicationKey,
    name: application.name,
    shortName: application.shortName,
    description: application.description,
    iconKey: application.iconKey,
    color: application.color,
    softColor: application.softColor,
    orderNum: application.orderNum,
    enabled: application.enabled,
    defaultPath: application.defaultPath,
    version: application.version
  });
  applicationDialogVisible.value = true;
}

async function saveApplication() {
  const error = validateApplicationForm();
  if (error) {
    ElMessage.warning(error);
    return;
  }
  saving.value = true;
  try {
    const saved = applicationDialogMode.value === 'create'
      ? await createApplication(context.value, {...applicationForm})
      : await updateApplication(context.value, selectedApplicationId.value, {...applicationForm});
    applicationDialogVisible.value = false;
    selectedApplicationId.value = saved.applicationId;
    await loadConfigurations();
    notifyCatalogChanged();
    ElMessage.success(applicationDialogMode.value === 'create' ? '应用创建成功' : '应用保存成功');
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '应用保存失败');
  } finally {
    saving.value = false;
  }
}

async function removeApplication(application: ApplicationConfiguration) {
  try {
    await ElMessageBox.confirm(`删除“${application.name}”后，其菜单配置也会一并删除。`, '删除应用', {type: 'warning'});
    await deleteApplication(context.value, application.applicationId);
    await loadConfigurations(false);
    notifyCatalogChanged();
    ElMessage.success('应用已删除');
  } catch (error) {
    if (error === 'cancel' || error === 'close') return;
    ElMessage.error(error instanceof Error ? error.message : '应用删除失败');
  }
}

function openCreateMenu() {
  if (!selectedApplication.value) return;
  menuDialogMode.value = 'create';
  Object.assign(menuForm, {
    menuKey: '', title: '', path: '', componentKey: '', iconKey: 'list', groupName: '功能菜单',
    permissionModule: '', orderNum: nextMenuOrder(), enabled: true, navigationVisible: true,
    patientContextRequired: false, version: undefined
  });
  menuEntryType.value = 'internal';
  externalTargetUrl.value = '';
  externalParameters.value = [];
  menuDialogVisible.value = true;
}

function openEditMenu(row: unknown) {
  const menu = row as ApplicationMenuConfiguration;
  menuDialogMode.value = 'edit';
  Object.assign(menuForm, {
    menuKey: menu.menuKey,
    title: menu.title,
    path: menu.path,
    componentKey: menu.componentKey,
    iconKey: menu.iconKey,
    groupName: menu.groupName,
    permissionModule: menu.permissionModule,
    orderNum: menu.orderNum,
    enabled: menu.enabled,
    navigationVisible: menu.navigationVisible ?? true,
    patientContextRequired: menu.patientContextRequired ?? false,
    version: menu.version
  });
  menuEntryType.value = isExternalMenuComponent(menu.componentKey) ? 'external' : 'internal';
  const externalConfiguration = parseExternalMenuPath(menu.path);
  externalTargetUrl.value = externalConfiguration.targetUrl;
  externalParameters.value = externalConfiguration.parameters.map(parameter => ({...parameter}));
  menuDialogVisible.value = true;
}

function selectComponent(key: string) {
  const option = applicationComponentOptions.find(item => item.key === key);
  if (option && !menuForm.permissionModule) menuForm.permissionModule = option.permissionModule;
}

function changeMenuEntryType(value: string | number | boolean) {
  menuEntryType.value = value === 'external' ? 'external' : 'internal';
  menuForm.path = '';
  if (menuEntryType.value === 'external') {
    menuForm.componentKey = EXTERNAL_MENU_COMPONENT_KEY;
    menuForm.patientContextRequired = false;
    if (menuForm.groupName === '功能菜单') menuForm.groupName = '扩展功能';
    return;
  }
  menuForm.componentKey = '';
}

function addExternalParameter() {
  externalParameters.value.push({name: '', source: 'fixed', value: ''});
}

function removeExternalParameter(index: number) {
  externalParameters.value.splice(index, 1);
}

function changeExternalParameterSource(parameter: ExternalMenuParameter) {
  parameter.value = '';
}

function prepareMenuPath() {
  if (menuEntryType.value !== 'external') return '';
  try {
    menuForm.componentKey = EXTERNAL_MENU_COMPONENT_KEY;
    menuForm.path = serializeExternalMenuPath(menuForm.menuKey, {
      targetUrl: externalTargetUrl.value,
      parameters: externalParameters.value
    });
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : '外部系统配置无效';
  }
}

function menuPathLabel(row: unknown) {
  const menu = row as ApplicationMenuConfiguration;
  return isExternalMenuComponent(menu.componentKey) ? externalMenuTarget(menu.path) || '未配置' : menu.path;
}

function menuComponentLabel(row: unknown) {
  const menu = row as ApplicationMenuConfiguration;
  return isExternalMenuComponent(menu.componentKey) ? '外部系统 · 新页面' : menu.componentKey;
}

async function saveMenu() {
  const application = selectedApplication.value;
  if (!application) return;
  const error = prepareMenuPath() || validateMenuForm();
  if (error) {
    ElMessage.warning(error);
    return;
  }
  saving.value = true;
  try {
    if (menuDialogMode.value === 'create') {
      await createApplicationMenu(context.value, application.applicationId, {...menuForm});
    } else {
      const menu = selectedMenus.value.find(item => item.menuKey === menuForm.menuKey);
      if (!menu) throw new Error('菜单不存在，请刷新后重试');
      await updateApplicationMenu(context.value, application.applicationId, menu.menuId, {...menuForm});
    }
    menuDialogVisible.value = false;
    await loadConfigurations();
    notifyCatalogChanged();
    ElMessage.success(menuDialogMode.value === 'create' ? '菜单创建成功' : '菜单保存成功');
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '菜单保存失败');
  } finally {
    saving.value = false;
  }
}

async function removeMenu(row: unknown) {
  const menu = row as ApplicationMenuConfiguration;
  const application = selectedApplication.value;
  if (!application) return;
  try {
    await ElMessageBox.confirm(`确认删除菜单“${menu.title}”吗？`, '删除菜单', {type: 'warning'});
    await deleteApplicationMenu(context.value, application.applicationId, menu.menuId);
    await loadConfigurations();
    notifyCatalogChanged();
    ElMessage.success('菜单已删除');
  } catch (error) {
    if (error === 'cancel' || error === 'close') return;
    ElMessage.error(error instanceof Error ? error.message : '菜单删除失败');
  }
}

function validateApplicationForm() {
  if (!/^[a-z][a-z0-9-]{1,63}$/.test(applicationForm.applicationKey)) return '应用标识必须使用小写字母、数字和连字符';
  if (!applicationForm.name.trim()) return '请填写应用名称';
  if (!applicationForm.iconKey) return '请选择应用图标';
  if (!/^#[0-9a-f]{6}$/i.test(applicationForm.color) || !/^#[0-9a-f]{6}$/i.test(applicationForm.softColor)) return '请选择有效的应用颜色';
  if (applicationForm.defaultPath && !applicationForm.defaultPath.startsWith('/')) return '默认入口必须以 / 开头';
  return '';
}

function validateMenuForm() {
  if (!/^[a-z][a-z0-9-]{1,63}$/.test(menuForm.menuKey)) return '菜单标识必须使用小写字母、数字和连字符';
  if (!menuForm.title.trim()) return '请填写菜单名称';
  if (!menuForm.groupName.trim()) return '请选择业务分组';
  if (menuEntryType.value === 'internal' && !menuForm.path.startsWith('/')) return '菜单路径必须以 / 开头';
  if (!menuForm.componentKey) return '请选择页面组件';
  if (!menuForm.iconKey) return '请选择菜单图标';
  return '';
}

function nextApplicationOrder() {
  return applications.value.reduce((value, item) => Math.max(value, item.orderNum), 0) + 10;
}

function nextMenuOrder() {
  return selectedMenus.value.reduce((value, item) => Math.max(value, item.orderNum), 0) + 10;
}

function notifyCatalogChanged() {
  window.dispatchEvent(new CustomEvent('emis:application-catalog-changed'));
}

onMounted(() => void loadConfigurations(false));
</script>

<template>
  <section class="application-config-page">
    <EmisLoadingOverlay mode="local" :scope="loadingScope" />
    <header class="config-toolbar">
      <div>
        <h1>应用配置</h1>
        <span>{{ applications.length }} 个应用</span>
      </div>
      <div class="toolbar-actions">
        <ElTooltip content="刷新配置" placement="bottom">
          <ElButton :icon="Refresh" circle :loading="loading" aria-label="刷新配置" @click="loadConfigurations()" />
        </ElTooltip>
        <ElButton type="primary" :icon="Plus" @click="openCreateApplication">新增应用</ElButton>
      </div>
    </header>

    <div class="config-workspace">
      <aside class="application-list" aria-label="应用列表">
        <button
          v-for="application in applications"
          :key="application.applicationId"
          type="button"
          class="application-list-item"
          :class="{active: application.applicationId === selectedApplicationId}"
          @click="selectedApplicationId = application.applicationId"
        >
          <span class="list-app-icon" :style="{color: application.color, background: application.softColor}">
            <component :is="applicationIcon(application.iconKey)" />
          </span>
          <span class="list-app-copy">
            <strong>{{ application.name }}</strong>
            <small>{{ application.menus.length }} 个菜单</small>
          </span>
          <ElTag size="small" :type="application.enabled ? 'success' : 'info'" effect="plain">
            {{ application.enabled ? '启用' : '停用' }}
          </ElTag>
        </button>
        <ElEmpty v-if="!loading && !applications.length" description="暂无应用" :image-size="72" />
      </aside>

      <main class="menu-config">
        <template v-if="selectedApplication">
          <header class="menu-config-heading">
            <div>
              <span class="heading-icon" :style="{color: selectedApplication.color, background: selectedApplication.softColor}">
                <component :is="applicationIcon(selectedApplication.iconKey)" />
              </span>
              <span>
                <strong>{{ selectedApplication.name }}</strong>
                <small>{{ selectedApplication.applicationKey }}</small>
              </span>
            </div>
            <div class="heading-actions">
              <ElButton :icon="Edit" @click="openEditApplication(selectedApplication)">编辑应用</ElButton>
              <ElButton :icon="Delete" type="danger" plain @click="removeApplication(selectedApplication)">删除</ElButton>
              <ElButton :icon="Plus" type="primary" @click="openCreateMenu">新增菜单</ElButton>
            </div>
          </header>

          <ElTable :data="selectedMenus" row-key="menuId" height="100%" empty-text="暂无菜单配置">
            <ElTableColumn label="菜单" min-width="180">
              <template #default="{row}">
                <span class="menu-name-cell">
                  <component :is="applicationIcon(row.iconKey)" />
                  <span><strong>{{ row.title }}</strong><small>{{ row.menuKey }}</small></span>
                </span>
              </template>
            </ElTableColumn>
            <ElTableColumn prop="groupName" label="分组" min-width="110" show-overflow-tooltip />
            <ElTableColumn label="路由 / 目标地址" min-width="240" show-overflow-tooltip>
              <template #default="{row}">{{ menuPathLabel(row) }}</template>
            </ElTableColumn>
            <ElTableColumn label="页面类型" min-width="170" show-overflow-tooltip>
              <template #default="{row}">{{ menuComponentLabel(row) }}</template>
            </ElTableColumn>
            <ElTableColumn prop="permissionModule" label="权限模块" min-width="190" show-overflow-tooltip />
            <ElTableColumn prop="orderNum" label="排序" width="76" />
            <ElTableColumn label="入口类型" width="104">
              <template #default="{row}">
                <ElTag
                  v-if="isExternalMenuComponent(row.componentKey)"
                  size="small"
                  :type="externalMenuConfigured(row.path) ? 'success' : 'info'"
                  effect="plain"
                >{{ externalMenuConfigured(row.path) ? '外部系统' : '待配参数' }}</ElTag>
                <ElTag v-else-if="row.patientContextRequired" size="small" type="warning" effect="plain">患者入口</ElTag>
                <ElTag v-else-if="row.navigationVisible" size="small" effect="plain">应用菜单</ElTag>
                <ElTag v-else size="small" type="info" effect="plain">隐藏路由</ElTag>
              </template>
            </ElTableColumn>
            <ElTableColumn label="状态" width="80">
              <template #default="{row}"><ElTag size="small" :type="row.enabled ? 'success' : 'info'" effect="plain">{{ row.enabled ? '启用' : '停用' }}</ElTag></template>
            </ElTableColumn>
            <ElTableColumn label="操作" width="128" fixed="right">
              <template #default="{row}">
                <ElButton link type="primary" @click="openEditMenu(row)">编辑</ElButton>
                <ElButton link type="danger" @click="removeMenu(row)">删除</ElButton>
              </template>
            </ElTableColumn>
          </ElTable>
        </template>
        <ElEmpty v-else description="请选择应用" />
      </main>
    </div>

    <ElDialog v-model="applicationDialogVisible" :title="applicationDialogMode === 'create' ? '新增应用' : '编辑应用'" width="min(720px, calc(100vw - 32px))" destroy-on-close align-center>
      <ElForm label-position="top" class="config-form" @submit.prevent="saveApplication">
        <ElFormItem label="应用名称" required><ElInput v-model="applicationForm.name" maxlength="80" /></ElFormItem>
        <ElFormItem label="应用标识" required><ElInput v-model="applicationForm.applicationKey" :disabled="applicationDialogMode === 'edit'" maxlength="64" /></ElFormItem>
        <ElFormItem label="应用简称"><ElInput v-model="applicationForm.shortName" maxlength="30" /></ElFormItem>
        <ElFormItem label="应用图标" required>
          <ElSelect v-model="applicationForm.iconKey" filterable>
            <ElOption v-for="option in applicationIconOptions" :key="option.key" :label="option.label" :value="option.key">
              <span class="icon-option"><component :is="applicationIcon(option.key)" />{{ option.label }}</span>
            </ElOption>
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="应用颜色" required><ElColorPicker v-model="applicationForm.color" /><ElInput v-model="applicationForm.color" /></ElFormItem>
        <ElFormItem label="图标底色" required><ElColorPicker v-model="applicationForm.softColor" /><ElInput v-model="applicationForm.softColor" /></ElFormItem>
        <ElFormItem label="排序"><ElInputNumber v-model="applicationForm.orderNum" :min="0" :max="9999" controls-position="right" /></ElFormItem>
        <ElFormItem label="启用状态"><ElSwitch v-model="applicationForm.enabled" /></ElFormItem>
        <ElFormItem label="应用描述" class="form-wide"><ElInput v-model="applicationForm.description" type="textarea" :rows="3" maxlength="300" show-word-limit /></ElFormItem>
        <ElFormItem label="默认入口" class="form-wide">
          <ElSelect v-model="applicationForm.defaultPath" filterable allow-create clearable>
            <ElOption v-for="menu in selectedMenus" :key="menu.menuId" :label="`${menu.title} · ${menu.path}`" :value="menu.path" />
          </ElSelect>
        </ElFormItem>
      </ElForm>
      <template #footer><ElButton @click="applicationDialogVisible = false">取消</ElButton><ElButton type="primary" :loading="saving" @click="saveApplication">保存</ElButton></template>
    </ElDialog>

    <ElDialog v-model="menuDialogVisible" :title="menuDialogMode === 'create' ? '新增菜单' : '编辑菜单'" width="min(900px, calc(100vw - 32px))" destroy-on-close align-center>
      <ElForm label-position="top" class="config-form" @submit.prevent="saveMenu">
        <ElFormItem label="菜单名称" required><ElInput v-model="menuForm.title" maxlength="80" /></ElFormItem>
        <ElFormItem label="菜单标识" required><ElInput v-model="menuForm.menuKey" :disabled="menuDialogMode === 'edit'" maxlength="64" /></ElFormItem>
        <ElFormItem label="入口功能" required class="form-wide">
          <ElSegmented :model-value="menuEntryType" :options="menuEntryTypeOptions" @change="changeMenuEntryType" />
        </ElFormItem>
        <ElFormItem v-if="menuEntryType === 'internal'" label="页面组件" required>
          <ElSelect v-model="menuForm.componentKey" filterable @change="selectComponent">
            <ElOption v-for="option in applicationComponentOptions" :key="option.key" :label="option.label" :value="option.key" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="菜单图标" required>
          <ElSelect v-model="menuForm.iconKey" filterable>
            <ElOption v-for="option in applicationIconOptions" :key="option.key" :label="option.label" :value="option.key">
              <span class="icon-option"><component :is="applicationIcon(option.key)" />{{ option.label }}</span>
            </ElOption>
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="业务分组" required>
          <ElSelect v-model="menuForm.groupName" filterable>
            <ElOption v-for="group in menuGroupOptions" :key="group" :label="group" :value="group" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="排序"><ElInputNumber v-model="menuForm.orderNum" :min="0" :max="9999" controls-position="right" /></ElFormItem>
        <ElFormItem v-if="menuEntryType === 'internal'" label="菜单路径" required class="form-wide"><ElInput v-model="menuForm.path" maxlength="180" /></ElFormItem>
        <ElFormItem v-else label="目标地址" required class="form-wide">
          <ElInput v-model="externalTargetUrl" maxlength="500" placeholder="https://partner.example.com/page" />
        </ElFormItem>
        <ElFormItem v-if="menuEntryType === 'external'" label="跳转参数" class="form-wide external-parameters-form">
          <div class="external-parameters">
            <div class="external-parameters-toolbar">
              <span>{{ externalParameters.length }} 个参数</span>
              <ElButton :icon="Plus" size="small" @click="addExternalParameter">新增参数</ElButton>
            </div>
            <div v-for="(parameter, index) in externalParameters" :key="index" class="external-parameter-row">
              <ElInput v-model="parameter.name" maxlength="100" placeholder="参数名" aria-label="参数名" />
              <ElSelect v-model="parameter.source" aria-label="参数来源" @change="changeExternalParameterSource(parameter)">
                <ElOption v-for="option in externalMenuParameterSourceOptions" :key="option.value" :label="option.label" :value="option.value" />
              </ElSelect>
              <ElInput
                v-if="parameter.source === 'fixed' || parameter.source === 'route-query'"
                v-model="parameter.value"
                maxlength="200"
                :placeholder="parameter.source === 'fixed' ? '参数值' : '页面参数名'"
                :aria-label="parameter.source === 'fixed' ? '固定参数值' : '页面参数名'"
              />
              <span v-else class="runtime-parameter-value">运行时获取</span>
              <ElTooltip content="删除参数" placement="top">
                <ElButton :icon="Delete" circle aria-label="删除参数" @click="removeExternalParameter(index)" />
              </ElTooltip>
            </div>
            <ElEmpty v-if="!externalParameters.length" description="暂无跳转参数" :image-size="52" />
          </div>
        </ElFormItem>
        <ElFormItem label="权限模块" class="form-wide"><ElInput v-model="menuForm.permissionModule" maxlength="64" /></ElFormItem>
        <ElFormItem label="启用状态"><ElSwitch v-model="menuForm.enabled" /></ElFormItem>
        <ElFormItem label="显示在应用菜单"><ElSwitch v-model="menuForm.navigationVisible" /></ElFormItem>
        <ElFormItem v-if="menuEntryType === 'internal'" label="需要患者上下文" class="form-wide"><ElSwitch v-model="menuForm.patientContextRequired" /></ElFormItem>
      </ElForm>
      <template #footer><ElButton @click="menuDialogVisible = false">取消</ElButton><ElButton type="primary" :loading="saving" @click="saveMenu">保存</ElButton></template>
    </ElDialog>
  </section>
</template>

<style scoped>
.application-config-page { position: relative; display: grid; height: 100%; min-height: 0; grid-template-rows: auto minmax(0, 1fr); color: #273541; background: #fff; isolation: isolate; }
.config-toolbar { display: flex; min-height: 68px; align-items: center; justify-content: space-between; gap: 16px; padding: 0 22px; border-bottom: 1px solid #e4e9ee; }
.config-toolbar > div:first-child { display: flex; align-items: baseline; gap: 10px; }
.config-toolbar h1 { margin: 0; font-size: 18px; letter-spacing: 0; }
.config-toolbar span { color: #85919d; font-size: 12px; }
.toolbar-actions, .heading-actions { display: flex; align-items: center; gap: 8px; }
.config-workspace { display: grid; min-height: 0; grid-template-columns: 250px minmax(0, 1fr); }
.application-list { min-height: 0; overflow: auto; border-right: 1px solid #e4e9ee; background: #f8fafb; }
.application-list-item { display: grid; width: 100%; min-height: 68px; grid-template-columns: 38px minmax(0, 1fr) auto; align-items: center; gap: 10px; padding: 10px 13px; border: 0; border-bottom: 1px solid #edf0f3; color: inherit; background: transparent; cursor: pointer; font: inherit; text-align: left; }
.application-list-item:hover { background: #f1f5f8; }
.application-list-item.active { background: #eaf3fb; box-shadow: inset 3px 0 #2878d0; }
.list-app-icon, .heading-icon { display: grid; width: 38px; height: 38px; flex: 0 0 auto; place-items: center; border-radius: 7px; }
.list-app-icon svg { width: 20px; height: 20px; }
.list-app-copy, .menu-name-cell > span, .menu-config-heading > div:first-child > span:last-child { display: grid; min-width: 0; gap: 3px; }
.list-app-copy strong, .list-app-copy small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.list-app-copy strong { font-size: 13px; }
.list-app-copy small { color: #87929d; font-size: 11px; }
.menu-config { display: grid; min-width: 0; min-height: 0; grid-template-rows: auto minmax(0, 1fr); }
.menu-config-heading { display: flex; min-height: 66px; align-items: center; justify-content: space-between; gap: 14px; padding: 9px 16px; border-bottom: 1px solid #e8ecf0; }
.menu-config-heading > div:first-child { display: flex; min-width: 0; align-items: center; gap: 10px; }
.heading-icon { width: 40px; height: 40px; }
.heading-icon svg { width: 22px; height: 22px; }
.menu-config-heading strong { font-size: 14px; }
.menu-config-heading small { color: #8b96a1; font-size: 11px; }
.menu-name-cell { display: flex; align-items: center; gap: 9px; }
.menu-name-cell > svg { width: 17px; height: 17px; flex: 0 0 auto; color: #617384; }
.menu-name-cell strong { font-size: 12px; }
.menu-name-cell small { color: #909aa4; font-size: 10px; }
.config-form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 18px; }
.config-form :deep(.el-select), .config-form :deep(.el-input-number) { width: 100%; }
.config-form :deep(.el-form-item:has(.el-color-picker)) .el-form-item__content { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 8px; }
.form-wide { grid-column: 1 / -1; }
.icon-option { display: flex; align-items: center; gap: 8px; }
.icon-option svg { width: 17px; height: 17px; }
.external-parameters-form :deep(.el-form-item__content) { display: block; }
.external-parameters { overflow: hidden; border: 1px solid #dfe5eb; border-radius: 6px; background: #fff; }
.external-parameters-toolbar { display: flex; min-height: 44px; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 10px; border-bottom: 1px solid #e8edf1; background: #f7f9fb; }
.external-parameters-toolbar span { color: #74818d; font-size: 12px; }
.external-parameter-row { display: grid; min-height: 50px; grid-template-columns: minmax(110px, 0.8fr) minmax(150px, 0.9fr) minmax(180px, 1.2fr) 32px; align-items: center; gap: 8px; padding: 8px 10px; border-bottom: 1px solid #edf1f4; }
.external-parameter-row:last-child { border-bottom: 0; }
.runtime-parameter-value { display: flex; min-width: 0; min-height: 32px; align-items: center; padding: 0 11px; border: 1px solid #e4e7ed; border-radius: 4px; color: #909399; background: #f5f7fa; font-size: 12px; }
@media (max-width: 900px) { .config-workspace { grid-template-columns: 210px minmax(0, 1fr); } .heading-actions .el-button { padding-inline: 9px; } }
@media (max-width: 700px) {
  .config-toolbar { min-height: 0; align-items: stretch; flex-direction: column; padding: 12px; }
  .config-toolbar > div:first-child { min-height: 28px; }
  .config-toolbar h1 { white-space: nowrap; }
  .toolbar-actions { width: 100%; justify-content: flex-end; }
  .config-workspace { grid-template-columns: 1fr; grid-template-rows: auto minmax(0, 1fr); }
  .application-list { display: flex; max-height: 86px; overflow-x: auto; overflow-y: hidden; border-right: 0; border-bottom: 1px solid #e4e9ee; }
  .application-list-item { min-width: 210px; border-right: 1px solid #edf0f3; }
  .menu-config-heading { align-items: flex-start; flex-direction: column; }
  .heading-actions { width: 100%; overflow-x: auto; padding-bottom: 2px; }
  .heading-actions .el-button { flex: 0 0 auto; }
  .config-form { grid-template-columns: 1fr; }
  .form-wide { grid-column: auto; }
  .external-parameter-row { grid-template-columns: minmax(0, 1fr); }
  .external-parameter-row > :deep(.el-button) { justify-self: end; }
}
</style>
