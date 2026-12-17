import {computed, ref, type ComputedRef, type Ref} from 'vue';
import {ElMessage, ElMessageBox} from 'element-plus';
import {listProjectRoles, updateTemplatePermissions, type DocumentCenterContext, type DocumentCenterRole, type DocumentTemplate, type DocumentTemplatePermission} from '../document-center-api';
import {errorText, permissionOptions, type PermissionAction, type Props} from './document-platform-shared';

type Deps = {context: ComputedRef<DocumentCenterContext>; props: Props; selectedTemplateId: Ref<number | undefined>; templates: Ref<DocumentTemplate[]>; templateDraft: Partial<DocumentTemplate>};

export function useTemplatePermissions(deps: Deps) {
  const {context, props, selectedTemplateId, templates, templateDraft} = deps;

const permissionDrawerVisible = ref(false);
const permissionSaving = ref(false);
const permissionError = ref('');
const roleLoading = ref(false);
const roleError = ref('');
const roles = ref<DocumentCenterRole[]>([]);
const templatePermissions = ref<DocumentTemplatePermission[]>([]);
const permissionRoleId = ref<number>();
const permissionActions = ref<PermissionAction[]>([]);
const permissionBaseMask = ref('0000000');
  let roleRequestSequence = 0;
const permissionMaskPreview = computed(() => permissionMaskForActions(permissionBaseMask.value, permissionActions.value));
const permissionRoleOptions = computed(() => roles.value.filter(role => (
  role.status === '0' || templatePermissions.value.some(permission => permission.roleId === role.roleId)
)));
const missingPermissionRoles = computed(() => templatePermissions.value.filter(permission => (
  !roles.value.some(role => role.roleId === permission.roleId)
)));
function normalizedPermissionMask(value?: string) {
  const mask = String(value || '').trim();
  return (/^[01]{4,64}$/.test(mask) ? mask : '0000000').padStart(7, '0');
}
function permissionActionsFromMask(mask: string) {
  const normalized = normalizedPermissionMask(mask);
  return permissionOptions.filter(option => normalized.at(-1 - option.bit) === '1').map(option => option.key);
}
function permissionMaskForActions(baseMask: string, actions: PermissionAction[]) {
  const characters = normalizedPermissionMask(baseMask).split('');
  const enabled = new Set(actions);
  permissionOptions.forEach(option => {
    characters[characters.length - 1 - option.bit] = enabled.has(option.key) ? '1' : '0';
  });
  return characters.join('');
}
function roleLabel(roleId: number) {
  const role = roles.value.find(item => item.roleId === roleId);
  return role ? `${role.roleName || '未命名角色'}${role.roleKey ? ` · ${role.roleKey}` : ''}${role.status === '0' ? '' : '（停用）'}` : `角色 #${roleId}`;
}
function selectPermissionRole(value?: number) {
  permissionRoleId.value = value;
  const existing = templatePermissions.value.find(item => item.roleId === value);
  permissionBaseMask.value = normalizedPermissionMask(existing?.permissionMask);
  permissionActions.value = permissionActionsFromMask(permissionBaseMask.value);
}
async function loadRoles() {
  const sequence = ++roleRequestSequence;
  const projectId = props.projectId;
  roleLoading.value = true;
  roleError.value = '';
  try {
    const result = await listProjectRoles(context.value);
    if (sequence !== roleRequestSequence || props.projectId !== projectId) return;
    roles.value = result;
  } catch (error) {
    if (sequence !== roleRequestSequence || props.projectId !== projectId) return;
    roles.value = [];
    roleError.value = errorText(error, '角色列表加载失败');
  } finally {
    if (sequence === roleRequestSequence) roleLoading.value = false;
  }
}
async function openPermissionDrawer() {
  if (!selectedTemplateId.value) {
    ElMessage.warning('请先保存并选择一个模板。');
    return;
  }
  permissionDrawerVisible.value = true;
  permissionError.value = '';
  if (!roles.value.length) await loadRoles();
  const firstRoleId = templatePermissions.value[0]?.roleId || roles.value.find(role => role.status === '0')?.roleId;
  selectPermissionRole(firstRoleId);
}
function applySavedPermissions(permissions: DocumentTemplatePermission[]) {
  const saved = permissions.map(permission => ({...permission}));
  templatePermissions.value = saved;
  templateDraft.permissions = saved;
  const index = templates.value.findIndex(template => template.id === selectedTemplateId.value);
  if (index >= 0) templates.value[index] = {...templates.value[index], permissions: saved};
}
async function persistPermissions(permissions: DocumentTemplatePermission[], successMessage: string) {
  if (!selectedTemplateId.value) return false;
  permissionSaving.value = true;
  permissionError.value = '';
  try {
    const saved = await updateTemplatePermissions(context.value, selectedTemplateId.value, permissions);
    applySavedPermissions(saved);
    ElMessage.success(successMessage);
    return true;
  } catch (error) {
    permissionError.value = errorText(error, '模板权限保存失败');
    ElMessage.error(permissionError.value);
    return false;
  } finally {
    permissionSaving.value = false;
  }
}
async function savePermissions() {
  if (!selectedTemplateId.value) { ElMessage.warning('请先选择已保存的模板。'); return; }
  if (!permissionRoleId.value) { ElMessage.warning('请选择角色。'); return; }
  const nextPermission = {roleId: permissionRoleId.value, permissionMask: permissionMaskPreview.value};
  const nextPermissions = [
    ...templatePermissions.value.filter(permission => permission.roleId !== nextPermission.roleId),
    nextPermission
  ].sort((left, right) => left.roleId - right.roleId);
  if (await persistPermissions(nextPermissions, '模板权限已保存')) {
    selectPermissionRole(nextPermission.roleId);
  }
}
async function removePermission(roleId: number) {
  try {
    await ElMessageBox.confirm(`确认移除“${roleLabel(roleId)}”的模板权限？`, '移除角色权限', {
      type: 'warning',
      confirmButtonText: '移除',
      cancelButtonText: '取消'
    });
  } catch {
    return;
  }
  const nextPermissions = templatePermissions.value.filter(permission => permission.roleId !== roleId);
  if (!await persistPermissions(nextPermissions, '角色权限已移除')) return;
  selectPermissionRole(nextPermissions[0]?.roleId || roles.value.find(role => role.status === '0')?.roleId);
}
  function invalidateRoleRequests() { roleRequestSequence += 1; }
  return {normalizedPermissionMask, invalidateRoleRequests, permissionDrawerVisible, permissionSaving, permissionError, roleLoading, roleError, roles, templatePermissions, permissionRoleId, permissionActions, permissionBaseMask, permissionMaskPreview, permissionRoleOptions, missingPermissionRoles, roleLabel, selectPermissionRole, loadRoles, openPermissionDrawer, applySavedPermissions, persistPermissions, savePermissions, removePermission};
}
