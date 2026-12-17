import {reactive, ref, type ComputedRef, type Ref} from 'vue';
import {ElMessage, ElMessageBox} from 'element-plus';
import {
  createApplication,
  deleteApplication,
  updateApplication,
  type ApplicationCenterContext,
  type ApplicationConfiguration,
  type ApplicationInput
} from '../application-center-api';
import {notifyCatalogChanged} from './application-center-shared';

export interface ApplicationEditorDeps {
  context: ComputedRef<ApplicationCenterContext>;
  selectedApplicationId: Ref<number>;
  saving: Ref<boolean>;
  loadConfigurations: (preserveSelection?: boolean) => Promise<void>;
  nextApplicationOrder: () => number;
}

export function useApplicationEditor(deps: ApplicationEditorDeps) {
  const {context, selectedApplicationId, saving, loadConfigurations, nextApplicationOrder} = deps;
  const applicationDialogVisible = ref(false);
  const applicationDialogMode = ref<'create' | 'edit'>('create');
  const applicationForm = reactive<ApplicationInput>({
    applicationKey: '', name: '', shortName: '', description: '', iconKey: 'grid',
    color: '#2878D0', softColor: '#EAF3FC', orderNum: 10, enabled: true, defaultPath: ''
  });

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

  function validateApplicationForm() {
    if (!/^[a-z][a-z0-9-]{1,63}$/.test(applicationForm.applicationKey)) return '应用标识必须使用小写字母、数字和连字符';
    if (!applicationForm.name.trim()) return '请填写应用名称';
    if (!applicationForm.iconKey) return '请选择应用图标';
    if (!/^#[0-9a-f]{6}$/i.test(applicationForm.color) || !/^#[0-9a-f]{6}$/i.test(applicationForm.softColor)) return '请选择有效的应用颜色';
    if (applicationForm.defaultPath && !applicationForm.defaultPath.startsWith('/')) return '默认入口必须以 / 开头';
    return '';
  }

  return {
    applicationDialogVisible, applicationDialogMode, applicationForm,
    openCreateApplication, openEditApplication, saveApplication, removeApplication
  };
}
