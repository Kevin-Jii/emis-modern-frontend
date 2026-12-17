import {computed, ref, type ComputedRef, type Ref} from 'vue';
import type {RouteLocationNormalizedLoaded, Router} from 'vue-router';
import {ElMessage, ElMessageBox} from 'element-plus';
import {
  createDoctorOrder,
  deleteDoctorOrder,
  getDoctorOrderEntryPatient,
  listDoctorRecords,
  transitionDoctorRecord,
  updateDoctorOrder,
  type DoctorPatient,
  type DoctorPermissionSet,
  type DoctorRecordInput,
  type DoctorWorkstationApiContext
} from '../doctor-workstation-api';
import {flattenDoctorOrder, textValue} from '../doctor-order-entry';
import {
  currentStates,
  nowText,
  orderField,
  patientFallback,
  stateLabel,
  type DisplayOrder,
  type OrderEntryForm
} from './doctor-order-shared';

export interface DoctorOrderListDeps {
  context: ComputedRef<DoctorWorkstationApiContext>;
  emgSeq: ComputedRef<number>;
  route: RouteLocationNormalizedLoaded;
  router: Router;
  form: OrderEntryForm;
  editingOrder: Ref<DisplayOrder | undefined>;
  resetForm: () => void;
  loadParentOrders: (condition?: string) => Promise<void>;
  orderInput: (source: DoctorPatient, query: Record<string, unknown>) => DoctorRecordInput;
}

export function useDoctorOrderList({context, emgSeq, route, router, form, editingOrder, resetForm, loadParentOrders, orderInput}: DoctorOrderListDeps) {
  const saving = ref(false);
  const batchSaving = ref(false);
  const patient = ref<DoctorPatient>();
  const orders = ref<DisplayOrder[]>([]);
  const permissions = ref<DoctorPermissionSet>({query: false, create: false, update: false, delete: false, export: false});
  const selectedOrders = ref<DisplayOrder[]>([]);
  const orderView = ref<'current' | 'history'>('current');

  const visibleOrders = computed(() => orders.value.filter(order => (
    orderView.value === 'current' ? currentStates.has(order.state) : !currentStates.has(order.state)
  )));
  const canSubmitSelection = computed(() => selectedOrders.value.some(order => order.state === 'PENDING'));
  const canStopSelection = computed(() => selectedOrders.value.some(order => ['PENDING', 'ACTIVE', 'SPLIT'].includes(order.state)));
  const canDeleteSelection = computed(() => selectedOrders.value.some(order => order.state === 'PENDING'));
  const hasDiagnosis = computed(() => Boolean(textValue(patient.value?.jbzdDes || patient.value?.hisYsZd || patient.value?.preDgnCod).trim()));

  function patientSex() {
    return patient.value?.cstSexCodName || patient.value?.sexNam || ({'0': '男', '1': '女'} as Record<string, string>)[textValue(patient.value?.cstSexCod)] || '-';
  }

  function patientAge() {
    return textValue(patient.value?.age) || `${textValue(patient.value?.cstAge)}${textValue(patient.value?.cstAgeCodeNam)}` || '-';
  }

  function patientBed() {
    const source = patient.value;
    return textValue(source?.bedNum || source?.bedNumber || source?.lqBedNam || source?.lgBedNam || source?.fssBedNam || source?.frlgBedNam || source?.cyBed) || '-';
  }

  async function loadPatient() {
    patient.value = patientFallback(emgSeq.value, route.query);
    patient.value = await getDoctorOrderEntryPatient(context.value, emgSeq.value);
  }

  async function loadOrders() {
    const result = await listDoctorRecords(context.value, 'DOCTOR_ORDER', 'orders', {
      emgSeq: emgSeq.value,
      pageNum: 1,
      pageSize: 100
    });
    orders.value = result.rows.map(flattenDoctorOrder);
    permissions.value = result.permissions;
    selectedOrders.value = [];
  }

  async function saveOrder() {
    if (!permissions.value.create && !editingOrder.value) {
      ElMessage.warning('当前账号没有开设医嘱权限');
      return;
    }
    if (!form.orderName.trim()) {
      ElMessage.warning('请输入或选择医嘱名称');
      return;
    }
    if (!hasDiagnosis.value) {
      ElMessage.warning('患者尚未记录诊断，请先完成病历或诊断');
      return;
    }
    if (form.orderKind !== 'TEXT' && !form.itemCode) {
      ElMessage.warning('请从医嘱项目目录中选择项目');
      return;
    }
    if (!form.startTime) {
      ElMessage.warning('请选择开始时间');
      return;
    }
    if (form.orderKind === 'MEDICATION' && (form.dosage <= 0 || !form.dosageUnit)) {
      ElMessage.warning('请填写有效的单次剂量和单位');
      return;
    }
    saving.value = true;
    try {
      if (editingOrder.value) {
        await updateDoctorOrder(context.value, editingOrder.value.recordId, orderInput(patient.value || patientFallback(emgSeq.value, route.query), route.query));
        ElMessage.success('医嘱修改成功');
      } else {
        await createDoctorOrder(context.value, orderInput(patient.value || patientFallback(emgSeq.value, route.query), route.query));
        ElMessage.success('医嘱已暂存');
      }
      resetForm();
      await Promise.all([loadOrders(), loadParentOrders()]);
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '医嘱保存失败');
    } finally {
      saving.value = false;
    }
  }

  function selectionChanged(rows: DisplayOrder[]) {
    selectedOrders.value = rows;
  }

  async function submitSelected() {
    const targets = selectedOrders.value.filter(order => order.state === 'PENDING');
    if (!targets.length) return;
    await runBatch(targets, 'confirm', {}, '医嘱提交成功');
  }

  async function stopSelected() {
    const targets = selectedOrders.value.filter(order => ['PENDING', 'ACTIVE', 'SPLIT'].includes(order.state));
    if (!targets.length) return;
    try {
      const result = await ElMessageBox.prompt('请输入停止原因', '停止医嘱', {
        confirmButtonText: '确认停止',
        cancelButtonText: '取消',
        inputValidator: value => Boolean(value?.trim()) || '停止原因不能为空'
      });
      await runBatch(targets, 'stop', {stopReason: result.value.trim(), stopTime: nowText()}, '医嘱停止成功');
    } catch (error) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error instanceof Error ? error.message : '停止医嘱失败');
    }
  }

  async function runBatch(targets: DisplayOrder[], action: 'confirm' | 'stop', fields: Record<string, unknown>, success: string) {
    batchSaving.value = true;
    let completed = 0;
    try {
      for (const order of targets) {
        await transitionDoctorRecord(context.value, 'DOCTOR_ORDER', 'orders', order.recordId, action, order.version, fields);
        completed += 1;
      }
      ElMessage.success(targets.length === 1 ? success : `已完成 ${completed} 条医嘱`);
    } catch (error) {
      ElMessage.error(`${completed ? `已完成 ${completed} 条，` : ''}${error instanceof Error ? error.message : '批量操作失败'}`);
    } finally {
      batchSaving.value = false;
      await Promise.all([loadOrders(), loadParentOrders()]);
    }
  }

  async function deleteSelected() {
    const targets = selectedOrders.value.filter(order => order.state === 'PENDING');
    if (!targets.length) return;
    try {
      await ElMessageBox.confirm(`确认删除选中的 ${targets.length} 条暂存医嘱吗？`, '删除医嘱', {
        type: 'warning',
        confirmButtonText: '确认删除',
        cancelButtonText: '取消'
      });
      batchSaving.value = true;
      for (const order of targets) await deleteDoctorOrder(context.value, order.recordId, order.version);
      ElMessage.success('医嘱删除成功');
      await Promise.all([loadOrders(), loadParentOrders()]);
    } catch (error) {
      if (error !== 'cancel' && error !== 'close') ElMessage.error(error instanceof Error ? error.message : '医嘱删除失败');
    } finally {
      batchSaving.value = false;
    }
  }

  function printOrders() {
    if (!visibleOrders.value.length || !patient.value) {
      ElMessage.warning('当前没有可打印的医嘱');
      return;
    }
    const popup = window.open('', '_blank', 'noopener,noreferrer,width=1080,height=760');
    if (!popup) {
      ElMessage.warning('浏览器阻止了打印窗口，请允许弹窗后重试');
      return;
    }
    const escape = (value: unknown) => textValue(value).replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character] || character));
    const body = visibleOrders.value.map(order => `<tr><td>${escape(orderField(order, 'startTime', 'occurredAt'))}</td><td>${escape(orderField(order, 'orderName', 'mc'))}</td><td>${escape(orderField(order, 'spec', 'ypgg'))}</td><td>${escape(orderField(order, 'dosage', 'drugQuan', 'smallSl'))} ${escape(orderField(order, 'dosageUnit', 'zxdw', 'smallDw'))}</td><td>${escape(orderField(order, 'frequencyName', 'frequName'))}</td><td>${escape(orderField(order, 'routeName', 'supplyName'))}</td><td>${escape(stateLabel(order.state))}</td></tr>`).join('');
    popup.document.write(`<title>患者医嘱单</title><style>body{font:13px/1.5 sans-serif;padding:24px;color:#202a35}h1{text-align:center;font-size:20px}p{margin:4px 0 18px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #555;padding:6px;text-align:left}th{background:#f1f3f5}</style><h1>患者医嘱单</h1><p>姓名：${escape(patient.value.cstNam)}　就诊卡：${escape(patient.value.vstCad)}　科室：${escape(patient.value.emgFkCodName)}　床位：${escape(patientBed())}</p><table><thead><tr><th>开始时间</th><th>医嘱内容</th><th>规格</th><th>剂量</th><th>频次</th><th>给药方式</th><th>状态</th></tr></thead><tbody>${body}</tbody></table>`);
    popup.document.close();
    popup.focus();
    popup.print();
  }

  function openPatientDocument() {
    void router.push({
      path: '/documents/records',
      query: {
        ...route.query,
        mode: 'edit',
        emgSeq: String(emgSeq.value),
        patientId: patient.value?.patientId ? String(patient.value.patientId) : route.query.patientId,
        patientName: patient.value?.cstNam || route.query.patientName,
        vstCad: patient.value?.vstCad || route.query.vstCad,
        returnTo: route.path
      }
    });
  }

  return {
    saving, batchSaving, patient, orders, permissions, selectedOrders, orderView,
    visibleOrders, canSubmitSelection, canStopSelection, canDeleteSelection, hasDiagnosis,
    patientSex, patientAge, patientBed, loadPatient, loadOrders, saveOrder,
    selectionChanged, submitSelected, stopSelected, deleteSelected,
    printOrders, openPatientDocument
  };
}
