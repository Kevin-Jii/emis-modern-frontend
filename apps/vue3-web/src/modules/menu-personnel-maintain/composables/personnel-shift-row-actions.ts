import {ref, type ComputedRef, type Ref} from 'vue';
import {ElMessage, ElMessageBox} from 'element-plus';
import {
  PersonnelMaintainApiError,
  type PersonnelMaintainApiContext
} from '../personnel-maintain-api';
import {
  deletePersonnelShift,
  reorderPersonnelShifts,
  setPersonnelShiftState,
  type PersonnelShift
} from '../personnel-shift-maintenance-api';
import {shiftErrorText, type PersonnelShiftMoveDirection} from './personnel-shift-shared';

export type PersonnelShiftRowActionsDeps = {
  context: ComputedRef<PersonnelMaintainApiContext>;
  canUpdate: ComputedRef<boolean>;
  canDelete: ComputedRef<boolean>;
  isLoading: Ref<boolean>;
  orderRows: Ref<PersonnelShift[]>;
  shifts: Ref<PersonnelShift[]>;
  pageNum: Ref<number>;
  errorMessage: Ref<string>;
  loadShifts: () => Promise<void>;
};

export function usePersonnelShiftRowActions(deps: PersonnelShiftRowActionsDeps) {
  const {context, canUpdate, canDelete, isLoading, orderRows, shifts, pageNum, errorMessage, loadShifts} = deps;

  const busyShiftIds = ref<number[]>([]);

  function isRowBusy(banciId: number) {
    return busyShiftIds.value.includes(banciId);
  }

  function markRowsBusy(ids: number[], busy: boolean) {
    const next = new Set(busyShiftIds.value);
    ids.forEach(id => busy ? next.add(id) : next.delete(id));
    busyShiftIds.value = [...next];
  }

  function orderIndex(row: PersonnelShift) {
    return orderRows.value.findIndex(candidate => candidate.banciId === row.banciId);
  }

  function moveTarget(row: PersonnelShift, direction: PersonnelShiftMoveDirection) {
    const index = orderIndex(row);
    if (index < 0) return null;
    const targetIndex = direction === 'top'
      ? 0
      : direction === 'bottom'
        ? orderRows.value.length - 1
        : index + (direction === 'up' ? -1 : 1);
    if (targetIndex < 0 || targetIndex >= orderRows.value.length || targetIndex === index) return null;
    return orderRows.value[targetIndex] || null;
  }

  function canMove(row: PersonnelShift, direction: PersonnelShiftMoveDirection) {
    return canUpdate.value && !isLoading.value && !busyShiftIds.value.length && Boolean(moveTarget(row, direction));
  }

  async function moveShift(row: PersonnelShift, direction: PersonnelShiftMoveDirection) {
    const target = moveTarget(row, direction);
    if (!target || !canMove(row, direction)) return;
    markRowsBusy([row.banciId, target.banciId], true);
    try {
      await reorderPersonnelShifts(context.value, row, target);
      ElMessage.success('班次顺序已更新');
      await loadShifts();
    } catch (error) {
      const message = shiftErrorText(error, '班次顺序更新失败');
      ElMessage.error(message);
      if (error instanceof PersonnelMaintainApiError && error.status === 409) await loadShifts();
      else errorMessage.value = message;
    } finally {
      markRowsBusy([row.banciId, target.banciId], false);
    }
  }

  async function toggleShiftState(row: PersonnelShift, value: unknown) {
    if (!canUpdate.value || isRowBusy(row.banciId)) return;
    const nextUseFlag: 0 | 1 = value ? 1 : 0;
    if (nextUseFlag === row.useflag) return;
    markRowsBusy([row.banciId], true);
    try {
      await setPersonnelShiftState(context.value, {
        banciId: row.banciId,
        useflag: nextUseFlag,
        version: row.version
      });
      ElMessage.success(nextUseFlag === 1 ? '班次已启用' : '班次已停用');
      await loadShifts();
    } catch (error) {
      const message = shiftErrorText(error, '班次状态更新失败');
      ElMessage.error(message);
      if (error instanceof PersonnelMaintainApiError && error.status === 409) await loadShifts();
      else errorMessage.value = message;
    } finally {
      markRowsBusy([row.banciId], false);
    }
  }

  function isMessageBoxCancel(error: unknown) {
    return error === 'cancel' || error === 'close';
  }

  async function removeShift(row: PersonnelShift) {
    if (!canDelete.value || row.useflag === 1 || isRowBusy(row.banciId)) return;
    try {
      await ElMessageBox.confirm(
        `删除“${row.banciName}”后，该班次会从既有周排班中清除，且无法恢复。确认继续吗？`,
        '删除班次',
        {
          type: 'error',
          confirmButtonText: '确认删除',
          cancelButtonText: '取消',
          confirmButtonClass: 'el-button--danger'
        }
      );
    } catch (error) {
      if (!isMessageBoxCancel(error)) ElMessage.error(shiftErrorText(error, '删除确认失败'));
      return;
    }

    markRowsBusy([row.banciId], true);
    try {
      await deletePersonnelShift(context.value, row.banciId, row.version);
      ElMessage.success('班次已删除');
      if (shifts.value.length === 1 && pageNum.value > 1) pageNum.value -= 1;
      await loadShifts();
    } catch (error) {
      const message = shiftErrorText(error, '班次删除失败');
      ElMessage.error(message);
      if (error instanceof PersonnelMaintainApiError && error.status === 409) await loadShifts();
      else errorMessage.value = message;
    } finally {
      markRowsBusy([row.banciId], false);
    }
  }

  return {
    busyShiftIds,
    isRowBusy,
    canMove,
    moveShift,
    toggleShiftState,
    removeShift
  };
}
