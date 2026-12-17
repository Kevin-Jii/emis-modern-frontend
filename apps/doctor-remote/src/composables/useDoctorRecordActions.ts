import {computed, reactive, ref, type ComputedRef, type Ref} from 'vue';
import {ElMessage} from 'element-plus';
import type {DoctorWorkstationPageContract} from '@emis/runtime-contract';
import {
  transitionDoctorRecord,
  type DoctorPermissionSet, type DoctorWorkstationApiContext
} from '../doctor-workstation-api';
import {nowText, numeric, type DisplayRow} from './doctor-workstation-shared';

export interface DoctorRecordActionsDeps {
  context: ComputedRef<DoctorWorkstationApiContext>;
  currentPage: ComputedRef<DoctorWorkstationPageContract>;
  permissions: Ref<DoctorPermissionSet>;
  selectedRevocations: Ref<DisplayRow[]>;
  loadRows: () => Promise<void>;
}

export function useDoctorRecordActions({context, currentPage, permissions, selectedRevocations, loadRows}: DoctorRecordActionsDeps) {
  const actionDialogVisible = ref(false);
  const actionSaving = ref(false);
  const actionKind = ref<'stop' | 'revoke' | 'cancel'>('stop');
  const actionTargets = ref<DisplayRow[]>([]);
  const actionForm = reactive({reason: '', stopTime: nowText()});

  const actionDialogTitle = computed(() => ({stop: '停止医嘱', revoke: '撤销医嘱', cancel: '撤销费用'}[actionKind.value]));

  function openAction(kind: 'stop' | 'revoke' | 'cancel', sources: unknown[]) {
    const targets = sources as DisplayRow[];
    if (!targets.length) {
      ElMessage.warning('请选择需要操作的记录');
      return;
    }
    actionKind.value = kind;
    actionTargets.value = targets;
    actionForm.reason = '';
    actionForm.stopTime = nowText();
    actionDialogVisible.value = true;
  }

  async function submitAction() {
    if (!actionForm.reason.trim()) {
      ElMessage.warning(`请填写${actionKind.value === 'stop' ? '停止' : '撤销'}原因`);
      return;
    }
    actionSaving.value = true;
    let completed = 0;
    try {
      for (const row of actionTargets.value) {
        const fields = actionKind.value === 'stop'
          ? {stopReason: actionForm.reason.trim(), stopTime: actionForm.stopTime}
          : actionKind.value === 'revoke'
            ? {revokeReason: actionForm.reason.trim()}
            : {cancelReason: actionForm.reason.trim()};
        await transitionDoctorRecord(
          context.value, currentPage.value.permissionModule, currentPage.value.resource,
          row.recordId, actionKind.value, row.version, fields
        );
        completed += 1;
      }
      ElMessage.success(actionTargets.value.length > 1 ? `已完成 ${completed} 条记录` : `${actionDialogTitle.value}成功`);
      actionDialogVisible.value = false;
      await loadRows();
    } catch (error) {
      const prefix = completed ? `已完成 ${completed} 条，` : '';
      ElMessage.error(`${prefix}${error instanceof Error ? error.message : `${actionDialogTitle.value}失败`}`);
      await loadRows();
    } finally {
      actionSaving.value = false;
    }
  }

  function handleRevocationSelection(value: DisplayRow[]) {
    selectedRevocations.value = value;
  }

  function selectableForRevocation(source: unknown) {
    return canRevoke(source);
  }

  function canEdit(source: unknown) { const row = source as DisplayRow; return permissions.value.update && ['PENDING', 'ACTIVE'].includes(row.state); }
  function canDelete(source: unknown) { const row = source as DisplayRow; return permissions.value.delete && ['PENDING', 'ACTIVE'].includes(row.state); }
  function canStop(source: unknown) { const row = source as DisplayRow; return permissions.value.update && ['PENDING', 'ACTIVE', 'SPLIT'].includes(row.state); }
  function canRevoke(source: unknown) { const row = source as DisplayRow; return permissions.value.update && ['PENDING', 'ACTIVE', 'SPLIT'].includes(row.state); }
  function canCancelCharge(source: unknown) {
    const row = source as DisplayRow;
    return permissions.value.update && ['PENDING', 'ACTIVE', 'CHARGED'].includes(row.state)
      && numeric(row.fypb) <= 0 && numeric(row.sfbz) <= 0;
  }

  return {
    actionDialogVisible, actionSaving, actionKind, actionTargets, actionForm, actionDialogTitle,
    openAction, submitAction, handleRevocationSelection, selectableForRevocation,
    canEdit, canDelete, canStop, canRevoke, canCancelCharge
  };
}
