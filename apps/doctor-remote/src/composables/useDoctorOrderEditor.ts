import {computed, reactive, ref, type ComputedRef} from 'vue';
import type {RouteLocationNormalizedLoaded, Router} from 'vue-router';
import {ElMessage, ElMessageBox} from 'element-plus';
import {
  createDoctorOrder, deleteDoctorOrder, getDoctorDictionaries, updateDoctorOrder,
  type DoctorDictionaryItem, type DoctorPatient, type DoctorRecordInput, type DoctorWorkstationApiContext
} from '../doctor-workstation-api';
import {
  nowText, numeric, supplyDictionaryCode, text, type DisplayRow
} from './doctor-workstation-shared';

export interface DoctorOrderEditorDeps {
  context: ComputedRef<DoctorWorkstationApiContext>;
  selectedPatient: ComputedRef<DoctorPatient | undefined>;
  loadRows: () => Promise<void>;
  route: RouteLocationNormalizedLoaded;
  router: Router;
}

export function useDoctorOrderEditor({context, selectedPatient, loadRows, route, router}: DoctorOrderEditorDeps) {
  const orderDialogVisible = ref(false);
  const orderSaving = ref(false);
  const orderMode = ref<'create' | 'edit'>('create');
  const editingOrder = ref<DisplayRow>();
  const orderForm = reactive({
    orderName: '', orderFlag: '5', yzlx: '0', ypgg: '', drugQuan: 1, zxdw: '',
    frequName: '', supplyCode: '', supplyName: '', tianshu: 1, startTime: nowText(), yizhums: '', physicianInstruction: ''
  });
  const supplyOptions = ref<Array<{value: string; label: string}>>([]);
  const supplyLoading = ref(false);
  const supplyDictionaryError = ref('');
  const supplySelectionError = ref('');
  const supplyFieldError = computed(() => supplyDictionaryError.value || supplySelectionError.value);
  const supplySelectDisabled = computed(() => (
    supplyLoading.value || Boolean(supplyDictionaryError.value) || !supplyOptions.value.length
  ));
  let supplyDictionaryRequestId = 0;

  function normalizeSupplyOptions(items: DoctorDictionaryItem[] | undefined) {
    const seen = new Set<string>();
    return (Array.isArray(items) ? items : []).flatMap(item => {
      const value = text(item.infocode ?? item.value).trim();
      const label = text(item.info ?? item.label ?? value).trim();
      if (!value || !label || seen.has(value)) return [];
      seen.add(value);
      return [{value, label}];
    });
  }

  function hydrateSupplySelection(row: DisplayRow) {
    const savedCode = text(row.supplyCode).trim();
    const savedName = text(row.supplyName).trim();
    const option = savedCode
      ? supplyOptions.value.find(item => item.value === savedCode)
      : supplyOptions.value.find(item => item.label === savedName);
    if (option) {
      orderForm.supplyCode = option.value;
      orderForm.supplyName = option.label;
      supplySelectionError.value = '';
      return;
    }
    orderForm.supplyCode = '';
    orderForm.supplyName = '';
    supplySelectionError.value = savedCode || savedName
      ? `原给药方式“${savedName || savedCode}”不在字典 ${supplyDictionaryCode} 中，请重新选择`
      : '';
  }

  async function loadSupplyDictionary() {
    const requestId = ++supplyDictionaryRequestId;
    supplyLoading.value = true;
    supplyDictionaryError.value = '';
    supplyOptions.value = [];
    try {
      const groups = await getDoctorDictionaries(context.value, [supplyDictionaryCode]);
      if (requestId !== supplyDictionaryRequestId) return;
      supplyOptions.value = normalizeSupplyOptions(groups[supplyDictionaryCode]);
      if (!supplyOptions.value.length) {
        supplyDictionaryError.value = `项目字典 ${supplyDictionaryCode} 未配置有效数据`;
        return;
      }
      if (orderDialogVisible.value && orderMode.value === 'edit' && editingOrder.value) {
        hydrateSupplySelection(editingOrder.value);
      }
    } catch (error) {
      if (requestId !== supplyDictionaryRequestId) return;
      supplyDictionaryError.value = error instanceof Error
        ? `给药方式字典加载失败：${error.message}`
        : '给药方式字典加载失败';
    } finally {
      if (requestId === supplyDictionaryRequestId) supplyLoading.value = false;
    }
  }

  function changeSupplyCode(value: string) {
    const option = supplyOptions.value.find(item => item.value === value);
    orderForm.supplyName = option?.label || '';
    supplySelectionError.value = option ? '' : `请选择字典 ${supplyDictionaryCode} 中的给药方式`;
  }

  function openCreateOrder() {
    const patient = selectedPatient.value;
    if (!patient?.emgSeq) {
      ElMessage.warning('请先选择患者');
      return;
    }
    const href = router.resolve({
      path: '/doctor/order-entry',
      query: {
        ...route.query,
        emgSeq: String(patient.emgSeq),
        patientId: patient.patientId === undefined ? undefined : String(patient.patientId),
        patientName: patient.cstNam || undefined,
        vstCad: patient.vstCad || undefined,
        returnTo: route.path
      }
    }).href;
    window.open(href, '_blank', 'noopener,noreferrer');
  }

  function openEditOrder(source: unknown) {
    const row = source as DisplayRow;
    orderMode.value = 'edit';
    editingOrder.value = row;
    Object.assign(orderForm, {
      orderName: text(row.orderName), orderFlag: text(row.orderFlag || '5'), yzlx: text(row.yzlx || '0'),
      ypgg: text(row.ypgg), drugQuan: numeric(row.drugQuan, 1), zxdw: text(row.zxdw),
      frequName: text(row.frequName), supplyCode: '', supplyName: '', tianshu: numeric(row.tianshu, 1),
      startTime: text(row.startTime || row.occurredAt || nowText()), yizhums: text(row.yizhums),
      physicianInstruction: text(row.physicianInstruction)
    });
    supplySelectionError.value = '';
    orderDialogVisible.value = true;
    if (supplyOptions.value.length) hydrateSupplySelection(row);
    else if (!supplyLoading.value) void loadSupplyDictionary();
  }

  function orderInput(): DoctorRecordInput {
    const patient = selectedPatient.value;
    const editing = editingOrder.value;
    return {
      emgSeq: editing?.emgSeq || (patient?.emgSeq ? Number(patient.emgSeq) : undefined),
      patientId: editing?.patientId || (patient?.patientId ? Number(patient.patientId) : undefined),
      vstCad: editing?.vstCad || text(patient?.vstCad),
      patientName: editing?.patientName || text(patient?.cstNam),
      occurredAt: editing?.occurredAt || nowText(),
      version: editing?.version,
      fields: {
        orderName: orderForm.orderName.trim(), orderFlag: orderForm.orderFlag, yzlx: orderForm.yzlx,
        ypgg: orderForm.ypgg.trim(), drugQuan: orderForm.drugQuan, zxdw: orderForm.zxdw.trim(),
        frequName: orderForm.frequName.trim(), supplyCode: orderForm.supplyCode,
        supplyName: orderForm.supplyName.trim(), tianshu: orderForm.tianshu,
        startTime: orderForm.startTime, yizhums: orderForm.yizhums.trim(),
        physicianInstruction: orderForm.physicianInstruction.trim()
      }
    };
  }

  async function saveOrder() {
    if (!orderForm.orderName.trim()) {
      ElMessage.warning('请填写医嘱名称');
      return;
    }
    if (!orderForm.startTime) {
      ElMessage.warning('请选择开始时间');
      return;
    }
    if (supplyLoading.value) {
      ElMessage.warning('给药方式字典正在加载，请稍后保存');
      return;
    }
    if (supplyDictionaryError.value || !supplyOptions.value.length) {
      ElMessage.error(supplyDictionaryError.value || `项目字典 ${supplyDictionaryCode} 未配置有效数据`);
      return;
    }
    if (supplySelectionError.value) {
      ElMessage.warning(supplySelectionError.value);
      return;
    }
    if (orderForm.supplyCode) {
      const option = supplyOptions.value.find(item => item.value === orderForm.supplyCode);
      if (!option) {
        supplySelectionError.value = `请选择字典 ${supplyDictionaryCode} 中的给药方式`;
        ElMessage.warning(supplySelectionError.value);
        return;
      }
      orderForm.supplyName = option.label;
    } else {
      orderForm.supplyName = '';
    }
    orderSaving.value = true;
    try {
      if (orderMode.value === 'edit' && editingOrder.value) {
        await updateDoctorOrder(context.value, editingOrder.value.recordId, orderInput());
        ElMessage.success('医嘱保存成功');
      } else {
        await createDoctorOrder(context.value, orderInput());
        ElMessage.success('医嘱开立成功');
      }
      orderDialogVisible.value = false;
      await loadRows();
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '医嘱保存失败');
    } finally {
      orderSaving.value = false;
    }
  }

  async function removeOrder(source: unknown) {
    const row = source as DisplayRow;
    try {
      await ElMessageBox.confirm(`确认删除医嘱“${text(row.orderName)}”吗？`, '删除医嘱', {
        type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消'
      });
      await deleteDoctorOrder(context.value, row.recordId, row.version);
      ElMessage.success('医嘱删除成功');
      await loadRows();
    } catch (error) {
      if (error === 'cancel' || error === 'close') return;
      ElMessage.error(error instanceof Error ? error.message : '医嘱删除失败');
    }
  }

  return {
    orderDialogVisible, orderSaving, orderMode, editingOrder, orderForm,
    supplyOptions, supplyLoading, supplyDictionaryError, supplySelectionError,
    supplyFieldError, supplySelectDisabled,
    loadSupplyDictionary, changeSupplyCode, openCreateOrder, openEditOrder, saveOrder, removeOrder
  };
}
