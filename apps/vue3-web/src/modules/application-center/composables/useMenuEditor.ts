import {computed, reactive, ref, type ComputedRef, type Ref} from 'vue';
import {ElMessage, ElMessageBox} from 'element-plus';
import {applicationComponentOptions} from '../../../application-registry';
import {normalizeMenuLayout} from '../../../menu-layout';
import {
  createApplicationMenu,
  deleteApplicationMenu,
  updateApplicationMenu,
  type ApplicationCenterContext,
  type ApplicationConfiguration,
  type ApplicationMenuButtonPermission,
  type ApplicationMenuConfiguration,
  type ApplicationMenuInput
} from '../application-center-api';
import {
  EXTERNAL_MENU_COMPONENT_KEY,
  externalMenuTarget,
  isExternalMenuComponent,
  parseExternalMenuPath,
  serializeExternalMenuPath,
  type ExternalMenuParameter
} from '../external-menu';
import {
  fixedPermissionOptions,
  menuEntryTypeOptions,
  menuNodeTypeOptions,
  notifyCatalogChanged
} from './application-center-shared';

export interface MenuEditorDeps {
  context: ComputedRef<ApplicationCenterContext>;
  saving: Ref<boolean>;
  selectedApplication: ComputedRef<ApplicationConfiguration | undefined>;
  selectedMenus: ComputedRef<ApplicationMenuConfiguration[]>;
  directoryOptions: ComputedRef<ApplicationMenuConfiguration[]>;
  loadConfigurations: (preserveSelection?: boolean) => Promise<void>;
  nextMenuOrder: () => number;
}

export function useMenuEditor(deps: MenuEditorDeps) {
  const {context, saving, selectedApplication, selectedMenus, directoryOptions, loadConfigurations, nextMenuOrder} = deps;
  const menuDialogVisible = ref(false);
  const menuDialogMode = ref<'create' | 'edit'>('create');
  const menuNodeType = ref<'DIRECTORY' | 'PAGE'>('PAGE');
  const menuEntryType = ref<'internal' | 'external'>('internal');
  const externalTargetUrl = ref('');
  const externalParameters = ref<ExternalMenuParameter[]>([]);
  const menuForm = reactive<ApplicationMenuInput>({
    parentMenuId: null, nodeType: 'PAGE', menuKey: '', title: '', path: '', componentKey: '',
    iconKey: 'list', groupName: '', permissionModule: '', permissionMask: 0,
    buttonPermissions: [], orderNum: 10, enabled: true, navigationVisible: true,
    patientContextRequired: false, layout: 'standard'
  });
  const customButtonPermissions = ref<ApplicationMenuButtonPermission[]>([]);
  const selectedFixedPermissions = computed<number[]>({
    get: () => fixedPermissionOptions.filter(option => (menuForm.permissionMask & option.value) !== 0).map(option => option.value),
    set: values => { menuForm.permissionMask = values.reduce((mask, value) => mask | value, 0); }
  });
  const permissionMaskBinary = computed(() => menuForm.permissionMask.toString(2).padStart(6, '0'));

  function openCreateMenu() {
    if (!selectedApplication.value) return;
    menuDialogMode.value = 'create';
    Object.assign(menuForm, {
      parentMenuId: null, nodeType: 'PAGE', menuKey: '', title: '', path: '', componentKey: '',
      iconKey: 'list', groupName: '', permissionModule: '', permissionMask: 0,
      buttonPermissions: [], orderNum: nextMenuOrder(), enabled: true, navigationVisible: true,
      patientContextRequired: false, layout: 'standard', version: undefined
    });
    menuNodeType.value = 'PAGE';
    menuEntryType.value = 'internal';
    externalTargetUrl.value = '';
    externalParameters.value = [];
    customButtonPermissions.value = [];
    menuDialogVisible.value = true;
  }

  function openEditMenu(row: unknown) {
    const menu = row as ApplicationMenuConfiguration;
    menuDialogMode.value = 'edit';
    Object.assign(menuForm, {
      parentMenuId: menu.parentMenuId ?? null,
      nodeType: menu.nodeType || 'PAGE',
      menuKey: menu.menuKey,
      title: menu.title,
      path: menu.path,
      componentKey: menu.componentKey,
      iconKey: menu.iconKey,
      groupName: menu.groupName,
      permissionModule: menu.permissionModule,
      permissionMask: menu.permissionMask ?? 0,
      buttonPermissions: [],
      orderNum: menu.orderNum,
      enabled: menu.enabled,
      navigationVisible: menu.navigationVisible ?? true,
      patientContextRequired: menu.patientContextRequired ?? false,
      layout: normalizeMenuLayout(menu.layout, menu.componentKey),
      version: menu.version
    });
    menuNodeType.value = menu.nodeType || 'PAGE';
    menuEntryType.value = isExternalMenuComponent(menu.componentKey) ? 'external' : 'internal';
    const externalConfiguration = parseExternalMenuPath(menu.path);
    externalTargetUrl.value = externalConfiguration.targetUrl;
    externalParameters.value = externalConfiguration.parameters.map(parameter => ({...parameter}));
    customButtonPermissions.value = (menu.buttonPermissions || []).map(permission => ({...permission}));
    menuDialogVisible.value = true;
  }

  function changeMenuNodeType(value: string | number | boolean) {
    menuNodeType.value = value === 'DIRECTORY' ? 'DIRECTORY' : 'PAGE';
    menuForm.nodeType = menuNodeType.value;
    if (menuNodeType.value === 'DIRECTORY') {
      Object.assign(menuForm, {
        parentMenuId: null, path: '', componentKey: '', groupName: '', permissionModule: '',
        permissionMask: 0, patientContextRequired: false, layout: 'standard'
      });
      menuEntryType.value = 'internal';
      externalTargetUrl.value = '';
      externalParameters.value = [];
      customButtonPermissions.value = [];
    }
  }

  function changeParentDirectory(parentMenuId: number | null) {
    const directory = directoryOptions.value.find(item => item.menuId === parentMenuId);
    menuForm.groupName = directory?.title || '';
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
      menuForm.layout = 'standard';
      return;
    }
    menuForm.componentKey = '';
  }

  function addButtonPermission() {
    customButtonPermissions.value.push({buttonId: 0, code: '', name: ''});
  }

  function removeButtonPermission(index: number) {
    if (customButtonPermissions.value[index]?.buttonId) return;
    customButtonPermissions.value.splice(index, 1);
  }

  function normalizeButtonPermissionCode(permission: ApplicationMenuButtonPermission) {
    if (permission.buttonId) return;
    permission.code = permission.code.toUpperCase().replace(/[^A-Z0-9_]/g, '');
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
    if (menuNodeType.value === 'DIRECTORY' || menuEntryType.value !== 'external') return '';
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
    if (menu.nodeType === 'DIRECTORY') return '—';
    return isExternalMenuComponent(menu.componentKey) ? externalMenuTarget(menu.path) || '未配置' : menu.path;
  }

  function menuComponentLabel(row: unknown) {
    const menu = row as ApplicationMenuConfiguration;
    if (menu.nodeType === 'DIRECTORY') return '目录';
    return isExternalMenuComponent(menu.componentKey) ? '外部系统 · 新页面' : menu.componentKey;
  }

  function menuParentLabel(row: unknown) {
    const menu = row as ApplicationMenuConfiguration;
    if (menu.nodeType === 'DIRECTORY') return '—';
    return selectedMenus.value.find(item => item.menuId === menu.parentMenuId)?.title || menu.groupName || '根目录';
  }

  function permissionSummary(row: unknown) {
    const menu = row as ApplicationMenuConfiguration;
    if (menu.nodeType === 'DIRECTORY') return '—';
    const mask = (menu.permissionMask ?? 0).toString(2).padStart(6, '0');
    const customCount = menu.buttonPermissions?.length || 0;
    return customCount ? `${mask} · 自定义 ${customCount}` : mask;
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
      menuForm.nodeType = menuNodeType.value;
      menuForm.buttonPermissions = customButtonPermissions.value.map(permission => ({...permission}));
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

  function validateMenuForm() {
    if (!/^[a-z][a-z0-9-]{1,63}$/.test(menuForm.menuKey)) return '菜单标识必须使用小写字母、数字和连字符';
    if (!menuForm.title.trim()) return '请填写菜单名称';
    if (!menuForm.iconKey) return '请选择菜单图标';
    if (menuNodeType.value === 'DIRECTORY') return '';
    if (menuEntryType.value === 'internal' && !menuForm.path.startsWith('/')) return '菜单路径必须以 / 开头';
    if (!menuForm.componentKey) return '请选择页面组件';
    if (menuEntryType.value === 'internal' && !menuForm.permissionModule.trim()) return '请填写权限模块';
    const buttonCodes = new Set<string>();
    for (const permission of customButtonPermissions.value) {
      if (!permission.name.trim()) return '请填写按钮权限名称';
      if (!/^[A-Z][A-Z0-9_]{1,63}$/.test(permission.code.trim())) return '按钮权限编码必须由大写字母、数字和下划线组成';
      if (buttonCodes.has(permission.code.trim())) return '按钮权限编码不能重复';
      buttonCodes.add(permission.code.trim());
    }
    return '';
  }

  return {
    menuDialogVisible, menuDialogMode, menuNodeType, menuEntryType,
    externalTargetUrl, externalParameters, menuForm, customButtonPermissions,
    menuNodeTypeOptions, menuEntryTypeOptions, fixedPermissionOptions,
    selectedFixedPermissions, permissionMaskBinary,
    openCreateMenu, openEditMenu, changeMenuNodeType, changeParentDirectory,
    selectComponent, changeMenuEntryType, addButtonPermission, removeButtonPermission,
    normalizeButtonPermissionCode, addExternalParameter, removeExternalParameter,
    changeExternalParameterSource, menuPathLabel, menuComponentLabel, menuParentLabel,
    permissionSummary, saveMenu, removeMenu
  };
}
