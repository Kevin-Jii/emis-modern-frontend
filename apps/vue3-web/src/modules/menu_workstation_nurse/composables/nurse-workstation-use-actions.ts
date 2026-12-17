import type {ComputedRef, Ref} from 'vue';
import type {RouteLocationNormalizedLoaded, Router} from 'vue-router';
import {ElMessage, ElMessageBox} from 'element-plus';
import {
  deleteNurseRecord, transitionNurseRecord,
  type NursePatient, type NursePermissionSet, type NurseWorkstationApiContext
} from '../nurse-workstation-api';
import type {NurseAction, NurseWorkstationPageContract} from '../nurse-workstation-contract';
import type {DisplayRow} from './nurse-workstation-shared';

export interface NurseWorkstationActionsDeps {
  context: ComputedRef<NurseWorkstationApiContext>;
  currentPage: ComputedRef<NurseWorkstationPageContract>;
  permissions: Ref<NursePermissionSet>;
  selectedPatient: ComputedRef<NursePatient | undefined>;
  loadRows: () => Promise<void>;
  route: RouteLocationNormalizedLoaded;
  router: Router;
}

export function useNurseWorkstationActions({
  context, currentPage, permissions, selectedPatient, loadRows, route, router
}: NurseWorkstationActionsDeps) {
  /** 从当前选中的在床患者进入护理单，并强制携带患者就诊序号。 */
  function openNursingSheet(path: string) {
    const patient = selectedPatient.value;
    const emgSeq = patient?.emgSeq ? String(patient.emgSeq).trim() : '';
    if (!patient || !emgSeq) {
      ElMessage.warning('请先选择患者');
      return;
    }
    void router.push({
      path,
      query: {
        ...route.query,
        emgSeq,
        patientName: patient.cstNam || undefined,
        vstCad: patient.vstCad || undefined
      }
    });
  }

  async function runAction(row: DisplayRow, action: NurseAction) {
    if (!row.recordId || !row.version) return;
    try {
      await ElMessageBox.confirm(`确认对当前记录执行“${action.label}”吗？`, '操作确认', {
        type: action.danger ? 'warning' : 'info', confirmButtonText: '确认', cancelButtonText: '取消'
      });
      await transitionNurseRecord(
        context.value, currentPage.value.permissionModule, currentPage.value.resource,
        row.recordId, action.key, row.version
      );
      ElMessage.success(`${action.label}成功`);
      await loadRows();
    } catch (error) {
      if (error === 'cancel' || error === 'close') return;
      ElMessage.error(error instanceof Error ? error.message : `${action.label}失败`);
    }
  }

  async function removeRecord(row: DisplayRow) {
    if (!row.recordId || !row.version) return;
    try {
      await ElMessageBox.confirm('删除后不可恢复，确认继续吗？', '删除记录', {type: 'warning'});
      await deleteNurseRecord(context.value, currentPage.value.permissionModule, currentPage.value.resource, row.recordId, row.version);
      ElMessage.success('删除成功');
      await loadRows();
    } catch (error) {
      if (error === 'cancel' || error === 'close') return;
      ElMessage.error(error instanceof Error ? error.message : '删除失败');
    }
  }

  function actionDisabled(row: DisplayRow, action: NurseAction) {
    const state = String(row.state || 'ACTIVE');
    const allowed: Record<NurseAction['key'], string[]> = {
      execute: ['PENDING', 'ACTIVE', 'SPLIT'], split: ['PENDING', 'ACTIVE'],
      cancel: ['PENDING', 'ACTIVE', 'SPLIT', 'CHARGED'], verify: ['PENDING', 'ACTIVE', 'CHARGED'],
      complete: ['PENDING', 'ACTIVE']
    };
    return !permissions.value.update || !allowed[action.key].includes(state);
  }

  return {openNursingSheet, runAction, removeRecord, actionDisabled};
}
