import {computed, ref, watch, type ComputedRef} from 'vue';
import {ElMessage} from 'element-plus';
import {
  getDoctorOrderEntryOptions,
  listDoctorOrderEntryItems,
  listDoctorParentOrders,
  type DoctorOrderEntryItem,
  type DoctorPatient,
  type DoctorRecordInput,
  type DoctorWorkstationApiContext
} from '../doctor-workstation-api';
import {
  calculateOrderQuantity,
  normalizeOrderItem,
  normalizeOrderOptions,
  numberValue,
  textValue,
  type DoctorOrderKind,
  type NormalizedOrderOption
} from '../doctor-order-entry';
import {
  createOrderForm,
  itemIdentity,
  nowText,
  orderField,
  type DisplayOrder
} from './doctor-order-shared';

export interface OrderEntryFormDeps {
  context: ComputedRef<DoctorWorkstationApiContext>;
  emgSeq: ComputedRef<number>;
}

export function useOrderEntryForm({context, emgSeq}: OrderEntryFormDeps) {
  const catalogLoading = ref(false);
  const optionMessage = ref('');
  const editingOrder = ref<DisplayOrder>();
  const catalogItems = ref<DoctorOrderEntryItem[]>([]);
  const parentOrders = ref<DoctorOrderEntryItem[]>([]);
  let catalogTimer: ReturnType<typeof setTimeout> | undefined;

  const orderTypes = ref<NormalizedOrderOption[]>([]);
  const medicationSystems = ref<NormalizedOrderOption[]>([]);
  const dosageUnits = ref<NormalizedOrderOption[]>([]);
  const routes = ref<NormalizedOrderOption[]>([]);
  const frequencies = ref<NormalizedOrderOption[]>([]);
  const pickupFrequencies = ref<NormalizedOrderOption[]>([]);
  const physicianInstructions = ref<NormalizedOrderOption[]>([]);

  const form = createOrderForm();

  const selectedCatalogItem = computed(() => catalogItems.value.find(item => itemIdentity(item) === form.itemCode));
  const selectedFrequency = computed(() => frequencies.value.find(item => item.value === form.frequencyCode));

  async function loadOptions() {
    optionMessage.value = '';
    try {
      const result = await getDoctorOrderEntryOptions(context.value);
      orderTypes.value = normalizeOrderOptions(result.orderTypes);
      medicationSystems.value = normalizeOrderOptions(result.medicationSystems);
      dosageUnits.value = normalizeOrderOptions(result.dosageUnits);
      routes.value = normalizeOrderOptions(result.routes);
      frequencies.value = normalizeOrderOptions(result.frequencies);
      pickupFrequencies.value = normalizeOrderOptions(result.pickupFrequencies);
      physicianInstructions.value = normalizeOrderOptions(result.physicianInstructions);
      resetForm();
    } catch (error) {
      optionMessage.value = error instanceof Error ? error.message : '医嘱选项加载失败';
    }
  }

  async function loadParentOrders(condition = '') {
    if (!emgSeq.value) return;
    try {
      const result = await listDoctorParentOrders(context.value, {
        emgSeq: emgSeq.value,
        condition: condition.trim(),
        pageNum: 1,
        pageSize: 50
      });
      parentOrders.value = result.rows.map(normalizeOrderItem);
    } catch (error) {
      parentOrders.value = [];
      if (condition) ElMessage.error(error instanceof Error ? error.message : '父医嘱查询失败');
    }
  }

  function resetForm() {
    editingOrder.value = undefined;
    Object.assign(form, {
      orderKind: 'MEDICATION',
      itemCode: '',
      orderName: '',
      systemCode: medicationSystems.value[0]?.value || '',
      systemName: medicationSystems.value[0]?.label || '',
      orderType: orderTypes.value[0]?.value || '',
      spec: '',
      dosageForm: '',
      dosage: 1,
      dosageUnit: dosageUnits.value[0]?.value || '',
      quantity: 1,
      quantityUnit: dosageUnits.value[0]?.value || '',
      routeCode: routes.value[0]?.value || '',
      routeName: routes.value[0]?.label || '',
      frequencyCode: frequencies.value.find(item => item.value === 'ONCE')?.value || frequencies.value[0]?.value || '',
      frequencyName: frequencies.value.find(item => item.value === 'ONCE')?.label || frequencies.value[0]?.label || '',
      pickupFrequencyCode: pickupFrequencies.value.find(item => item.value === 'ST')?.value || pickupFrequencies.value[0]?.value || '',
      pickupFrequencyName: pickupFrequencies.value.find(item => item.value === 'ST')?.label || pickupFrequencies.value[0]?.label || '',
      days: 1,
      startTime: nowText(),
      parentOrderId: 0,
      parentOrderNo: '',
      parentOrderName: '',
      skinTest: false,
      infusionFee: false,
      forceSelfPay: false,
      description: '',
      physicianInstruction: ''
    });
    recalculateQuantity();
  }

  function changeKind(kind: string | number | boolean | undefined) {
    form.orderKind = String(kind || 'MEDICATION') as DoctorOrderKind;
    form.itemCode = '';
    form.orderName = '';
    form.spec = '';
    form.dosageForm = '';
    catalogItems.value = [];
    if (form.orderKind !== 'TEXT') void searchCatalogNow('');
  }

  function changeSystem(value: string) {
    form.systemName = medicationSystems.value.find(item => item.value === value)?.label || '';
    form.itemCode = '';
    form.orderName = '';
    void searchCatalogNow('');
  }

  function searchCatalog(condition: string) {
    if (catalogTimer) clearTimeout(catalogTimer);
    catalogTimer = setTimeout(() => void searchCatalogNow(condition), 220);
  }

  async function searchCatalogNow(condition: string) {
    if (form.orderKind === 'TEXT') return;
    catalogLoading.value = true;
    try {
      const result = await listDoctorOrderEntryItems(context.value, {
        kind: form.orderKind,
        condition: condition.trim(),
        systemCode: form.systemCode,
        pageNum: 1,
        pageSize: 50
      });
      catalogItems.value = result.rows.map(normalizeOrderItem);
    } catch (error) {
      catalogItems.value = [];
      ElMessage.error(error instanceof Error ? error.message : '医嘱项目检索失败');
    } finally {
      catalogLoading.value = false;
    }
  }

  function selectCatalogItem(value: string) {
    const item = catalogItems.value.find(candidate => itemIdentity(candidate) === value);
    if (!item) return;
    form.itemCode = itemIdentity(item);
    form.orderName = textValue(item.name);
    form.systemCode = textValue(item.systemCode || form.systemCode);
    form.systemName = textValue(item.systemName || medicationSystems.value.find(option => option.value === form.systemCode)?.label);
    form.spec = textValue(item.spec);
    form.dosageForm = textValue(item.dosageForm);
    form.dosage = numberValue(item.defaultDosage, 1) || 1;
    form.dosageUnit = textValue(item.dosageUnit || form.dosageUnit);
    form.quantityUnit = textValue(item.quantityUnit || form.quantityUnit);
    if (item.routeCode) changeRoute(textValue(item.routeCode));
    if (item.frequencyCode) changeFrequency(textValue(item.frequencyCode));
    if (item.pickupFrequencyCode) changePickupFrequency(textValue(item.pickupFrequencyCode));
    if (item.skinTestRequired) form.skinTest = true;
    recalculateQuantity();
  }

  function changeRoute(value: string) {
    form.routeName = routes.value.find(item => item.value === value)?.label || textValue(selectedCatalogItem.value?.routeName);
  }

  function changeFrequency(value: string) {
    form.frequencyName = frequencies.value.find(item => item.value === value)?.label || textValue(selectedCatalogItem.value?.frequencyName);
    recalculateQuantity();
  }

  function changePickupFrequency(value: string) {
    form.pickupFrequencyName = pickupFrequencies.value.find(item => item.value === value)?.label || textValue(selectedCatalogItem.value?.pickupFrequencyName);
  }

  function selectParent(value: string | number) {
    const item = parentOrders.value.find(candidate => itemIdentity(candidate) === String(value));
    form.parentOrderId = numberValue(item?.recordId ?? item?.id);
    form.parentOrderNo = textValue(item?.businessNo ?? item?.orderNo ?? value);
    form.parentOrderName = textValue(item?.name ?? item?.orderName);
    if (item?.routeCode) {
      form.routeCode = textValue(item.routeCode);
      form.routeName = textValue(item.routeName);
    }
    if (item?.frequencyCode) {
      form.frequencyCode = textValue(item.frequencyCode);
      form.frequencyName = textValue(item.frequencyName);
    }
  }

  function clearParent() {
    form.parentOrderId = 0;
    form.parentOrderNo = '';
    form.parentOrderName = '';
  }

  function recalculateQuantity() {
    form.quantity = calculateOrderQuantity(
      numberValue(form.dosage),
      numberValue(form.days, 1),
      selectedFrequency.value,
      numberValue(selectedCatalogItem.value?.conversionRatio, 1)
    );
  }

  function orderInput(source: DoctorPatient, query: Record<string, unknown>): DoctorRecordInput {
    const fields: Record<string, unknown> = {
      orderKind: form.orderKind,
      itemCode: form.itemCode,
      orderName: form.orderName.trim(),
      mc: form.orderName.trim(),
      systemCode: form.systemCode,
      systemName: form.systemName,
      xtxh: form.systemCode,
      orderType: form.orderType,
      yzlx: form.orderType,
      spec: form.spec,
      ypgg: form.spec,
      dosageForm: form.dosageForm,
      dosage: form.dosage,
      drugQuan: form.dosage,
      smallSl: form.dosage,
      dosageUnit: form.dosageUnit,
      zxdw: form.dosageUnit,
      smallDw: form.dosageUnit,
      quantity: form.quantity,
      bigSl: form.quantity,
      quantityUnit: form.quantityUnit,
      bigDw: form.quantityUnit,
      routeCode: form.routeCode,
      routeName: form.routeName,
      supplyCode: form.routeCode,
      supplyName: form.routeName,
      frequencyCode: form.frequencyCode,
      frequencyName: form.frequencyName,
      frequCode: form.frequencyCode,
      frequName: form.frequencyName,
      pickupFrequencyCode: form.pickupFrequencyCode,
      pickupFrequencyName: form.pickupFrequencyName,
      lypcCode: form.pickupFrequencyCode,
      lypcName: form.pickupFrequencyName,
      days: form.days,
      tianshu: form.days,
      startTime: form.startTime,
      orderTime: form.startTime,
      parentOrderId: form.parentOrderId,
      parentOrderNo: form.parentOrderNo,
      parentOrderName: form.parentOrderName,
      fuyzxh: form.parentOrderNo,
      fuyzmc: form.parentOrderName,
      skinTest: form.skinTest,
      psbz: form.skinTest ? 1 : 0,
      infusionFee: form.infusionFee,
      syzlFlag: form.infusionFee ? 1 : 0,
      forceSelfPay: form.forceSelfPay,
      sfkz: form.forceSelfPay ? 10 : 0,
      description: form.description.trim(),
      yizhums: form.description.trim(),
      physicianInstruction: form.physicianInstruction,
      orderFlag: '5',
      statusFlag: '0'
    };
    return {
      emgSeq: Number(source.emgSeq || emgSeq.value),
      patientId: numberValue(source.patientId || query.patientId),
      vstCad: textValue(source.vstCad || query.vstCad),
      patientName: textValue(source.cstNam || query.patientName),
      occurredAt: form.startTime,
      version: editingOrder.value?.version,
      fields
    };
  }

  function editOrder(source: unknown) {
    const order = source as DisplayOrder;
    editingOrder.value = order;
    const kind = textValue(orderField(order, 'orderKind')).toUpperCase();
    Object.assign(form, {
      orderKind: (['MEDICATION', 'SERVICE', 'TEXT'].includes(kind) ? kind : 'MEDICATION') as DoctorOrderKind,
      itemCode: textValue(orderField(order, 'itemCode')),
      orderName: textValue(orderField(order, 'orderName', 'mc')),
      systemCode: textValue(orderField(order, 'systemCode', 'xtxh')),
      systemName: textValue(orderField(order, 'systemName')),
      orderType: textValue(orderField(order, 'orderType', 'yzlx')),
      spec: textValue(orderField(order, 'spec', 'ypgg')),
      dosageForm: textValue(orderField(order, 'dosageForm')),
      dosage: numberValue(orderField(order, 'dosage', 'drugQuan', 'smallSl'), 1),
      dosageUnit: textValue(orderField(order, 'dosageUnit', 'zxdw', 'smallDw')),
      quantity: numberValue(orderField(order, 'quantity', 'bigSl'), 1),
      quantityUnit: textValue(orderField(order, 'quantityUnit', 'bigDw')),
      routeCode: textValue(orderField(order, 'routeCode', 'supplyCode')),
      routeName: textValue(orderField(order, 'routeName', 'supplyName')),
      frequencyCode: textValue(orderField(order, 'frequencyCode', 'frequCode')),
      frequencyName: textValue(orderField(order, 'frequencyName', 'frequName')),
      pickupFrequencyCode: textValue(orderField(order, 'pickupFrequencyCode', 'lypcCode')),
      pickupFrequencyName: textValue(orderField(order, 'pickupFrequencyName', 'lypcName')),
      days: numberValue(orderField(order, 'days', 'tianshu'), 1),
      startTime: textValue(orderField(order, 'startTime', 'orderTime', 'occurredAt')) || nowText(),
      parentOrderId: numberValue(orderField(order, 'parentOrderId')),
      parentOrderNo: textValue(orderField(order, 'parentOrderNo', 'fuyzxh')),
      parentOrderName: textValue(orderField(order, 'parentOrderName', 'fuyzmc')),
      skinTest: Boolean(orderField(order, 'skinTest')) || textValue(orderField(order, 'psbz')) === '1',
      infusionFee: Boolean(orderField(order, 'infusionFee')) || textValue(orderField(order, 'syzlFlag')) === '1',
      forceSelfPay: Boolean(orderField(order, 'forceSelfPay')) || textValue(orderField(order, 'sfkz')) === '10',
      description: textValue(orderField(order, 'description', 'yizhums')),
      physicianInstruction: textValue(orderField(order, 'physicianInstruction'))
    });
    if (form.orderKind !== 'TEXT') {
      const current = normalizeOrderItem({
        ...order,
        itemCode: form.itemCode,
        name: form.orderName,
        kind: form.orderKind,
        spec: form.spec,
        dosageForm: form.dosageForm,
        dosageUnit: form.dosageUnit,
        quantityUnit: form.quantityUnit
      });
      if (!catalogItems.value.some(item => itemIdentity(item) === itemIdentity(current))) catalogItems.value.unshift(current);
    }
  }

  function copyOrder(source: unknown) {
    const order = source as DisplayOrder;
    editOrder(order);
    editingOrder.value = undefined;
    form.startTime = nowText();
  }

  watch(() => [form.dosage, form.days, form.frequencyCode], recalculateQuantity);

  return {
    catalogLoading, optionMessage, editingOrder, catalogItems, parentOrders,
    orderTypes, medicationSystems, dosageUnits, routes, frequencies,
    pickupFrequencies, physicianInstructions, form,
    loadOptions, loadParentOrders, resetForm, changeKind, changeSystem,
    searchCatalog, searchCatalogNow, selectCatalogItem, changeRoute,
    changeFrequency, changePickupFrequency, selectParent, clearParent,
    orderInput, editOrder, copyOrder
  };
}
