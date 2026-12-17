import {computed, reactive, ref, type ComputedRef} from 'vue';
import {useRoute, useRouter} from 'vue-router';
import {ElMessage, ElMessageBox} from 'element-plus';
import {
  WorkstationPatientOperations,
  type BedCardDropDetail,
  type BedCardRecord,
  type WorkstationPatientDirectoryRow
} from '@emis/ui-vue';
import {
  clearObservationBed,
  createObservationBed,
  deleteObservationBed,
  listLatestObservationVitalSign,
  listObservationBeds,
  moveObservationPatient,
  observationBedWithLatestVitalSign,
  updateObservationBed,
  type ObservationBed,
  type ObservationBedInput,
  type ObservationRoomApiContext
} from '../observation-room-api';
import {
  bedDisplayLabel,
  bedIsOccupied,
  bedKey,
  errorText,
  roomMeta,
  type BedOperation,
  type BedViewMode,
  type RoomKey
} from './observation-room-shared';

export function useObservationBeds(apiContext: ComputedRef<ObservationRoomApiContext>) {
  const route = useRoute();
  const router = useRouter();

  const roomKey = ref<RoomKey>('observation');
  const inBed = ref('2');
  const bedSearch = ref('');
  const bedViewMode = ref<BedViewMode>('cards');
  const beds = ref<ObservationBed[]>([]);
  const selectedBed = ref<ObservationBed | null>(null);
  const bedError = ref('');
  const isLoadingBeds = ref(false);
  const isUpdatingBed = ref(false);
  const bedDialogVisible = ref(false);
  const bedDialogMode = ref<'create' | 'edit'>('create');
  const isSavingBed = ref(false);
  const patientOperationsRef = ref<InstanceType<typeof WorkstationPatientOperations>>();
  const bedForm = reactive<Required<ObservationBedInput>>({
    bedNum: '',
    bedPlace: '',
    type: '290',
    orderNum: 10,
    version: 0
  });

  let bedRequestSequence = 0;

  const roomBeds = computed(() => beds.value.filter(bed => String(bed.type || '') === roomMeta[roomKey.value].bedType));
  const occupiedBeds = computed(() => roomBeds.value.filter(bed => String(bed.emgSeq || '').trim() !== '').length);
  const bedCount = computed(() => roomBeds.value.length);
  const filteredRoomBeds = computed(() => {
    const query = bedSearch.value.trim().toLocaleLowerCase();
    if (!query) return roomBeds.value;
    return roomBeds.value.filter(bed => ['bedNum', 'bedPlace', 'cstNam', 'vstCad', 'sqlInpatientNum', 'binganhao']
      .some(field => String(bed[field] ?? '').toLocaleLowerCase().includes(query)));
  });

  const selectedBedId = computed(() => selectedBed.value ? bedKey(selectedBed.value) : '');

  const bedDialogTitle = computed(() => bedDialogMode.value === 'create' ? '新增床位' : '编辑床位');
  const selectedBedOccupied = computed(() => Boolean(String(selectedBed.value?.emgSeq || '').trim()));
  const selectedPatient = computed<WorkstationPatientDirectoryRow | undefined>(() => {
    if (!selectedBed.value || !selectedBedOccupied.value) return undefined;
    return {
      ...selectedBed.value,
      version: Number(selectedBed.value.patientVersion || 0)
    } as WorkstationPatientDirectoryRow;
  });

  function bedStayLabel(bed: ObservationBed) {
    const value = String(bed.timeHour ?? '').trim();
    if (!value) return '未记录';
    return `${value} ${roomMeta[roomKey.value].type === 'observation' ? '小时' : '分钟'}`;
  }

  async function loadBeds() {
    const requestId = ++bedRequestSequence;
    isLoadingBeds.value = true;
    bedError.value = '';
    try {
      const loadedBeds = await listObservationBeds(apiContext.value, inBed.value);
      if (requestId !== bedRequestSequence) return;
      beds.value = loadedBeds;
      if (selectedBed.value) selectedBed.value = beds.value.find(bed => bedKey(bed) === selectedBedId.value) || null;
      void loadLatestBedVitals(loadedBeds, requestId);
    } catch (error) {
      if (requestId !== bedRequestSequence) return;
      beds.value = [];
      selectedBed.value = null;
      bedError.value = errorText(error, '床位接口请求失败');
    } finally {
      if (requestId === bedRequestSequence) isLoadingBeds.value = false;
    }
  }

  async function loadLatestBedVitals(loadedBeds: ObservationBed[], requestId: number) {
    const patientSequences = Array.from(new Set(loadedBeds
      .map(bed => String(bed.emgSeq ?? '').trim())
      .filter(sequence => /^\d+$/.test(sequence) && !/^0+$/.test(sequence))));
    if (!patientSequences.length) return;

    const latestByPatient = new Map<string, Awaited<ReturnType<typeof listLatestObservationVitalSign>>>();
    const batchSize = 8;
    for (let start = 0; start < patientSequences.length; start += batchSize) {
      const batch = patientSequences.slice(start, start + batchSize);
      const results = await Promise.allSettled(batch.map(sequence => (
        listLatestObservationVitalSign(apiContext.value, sequence)
      )));
      if (requestId !== bedRequestSequence) return;
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') latestByPatient.set(batch[index], result.value);
      });
    }

    if (requestId !== bedRequestSequence) return;
    const selectedKey = selectedBedId.value;
    beds.value = beds.value.map(bed => {
      const sequence = String(bed.emgSeq ?? '').trim();
      return latestByPatient.has(sequence)
        ? observationBedWithLatestVitalSign(bed, latestByPatient.get(sequence))
        : bed;
    });
    if (selectedKey) selectedBed.value = beds.value.find(bed => bedKey(bed) === selectedKey) || null;
  }

  function selectRoom(value: string) {
    if (!(value in roomMeta) || roomKey.value === value) return;
    roomKey.value = value as RoomKey;
    selectedBed.value = null;
  }

  function selectBed(detail: {bed: BedCardRecord}) {
    selectedBed.value = detail.bed as ObservationBed;
  }

  function selectBedRow(row: ObservationBed) {
    selectedBed.value = row;
  }

  function bedRowClassName({row}: {row: ObservationBed}) {
    return bedKey(row) === selectedBedId.value ? 'is-selected-bed' : '';
  }

  function resetBedSearch() {
    bedSearch.value = '';
  }

  function operationButtonTitle(action: BedOperation) {
    if (!selectedBed.value) return '未选择床位';
    if (!selectedBedOccupied.value) return '当前床位没有患者';
    return action.label;
  }

  function patientRouteQuery(patient: WorkstationPatientDirectoryRow) {
    return {
      ...route.query,
      emgSeq: patient.emgSeq === undefined ? undefined : String(patient.emgSeq),
      patientId: patient.patientId === undefined ? undefined : String(patient.patientId),
      patientName: patient.cstNam || undefined,
      vstCad: patient.vstCad || undefined
    };
  }

  async function openBedOperation(action: BedOperation) {
    const patient = selectedPatient.value;
    if (!patient) {
      ElMessage.warning(selectedBed.value ? '当前为空床，无法执行患者操作' : '请先选择床位');
      return;
    }
    if (action.key === 'clear-bed') {
      await clearSelectedBed();
      return;
    }
    if (action.key === 'document-management') {
      await router.push({
        path: '/documents/records',
        query: {...patientRouteQuery(patient), mode: 'edit'}
      });
      return;
    }
    if (action.key === 'nursing-management') {
      await router.push({
        path: '/menu_manage_nursing_nursing_sheet_condition_condition_record_sheet',
        query: patientRouteQuery(patient)
      });
      return;
    }
    await patientOperationsRef.value?.open(action.key, patient);
  }

  function handlePatientOperationChanged() {
    void loadBeds();
  }

  function roomKeyForType(type: string): RoomKey | undefined {
    return (Object.keys(roomMeta) as RoomKey[]).find(key => roomMeta[key].bedType === type);
  }

  function nextBedOrder(type: string) {
    const currentOrders = beds.value
      .filter(bed => String(bed.type || '') === type)
      .map(bed => Number(bed.orderNum || 0))
      .filter(Number.isFinite);
    return (currentOrders.length ? Math.max(...currentOrders) : 0) + 10;
  }

  function openCreateBed() {
    const type = roomMeta[roomKey.value].bedType;
    bedDialogMode.value = 'create';
    Object.assign(bedForm, {bedNum: '', bedPlace: '', type, orderNum: nextBedOrder(type), version: 0});
    bedDialogVisible.value = true;
  }

  function openEditBed() {
    const bed = selectedBed.value;
    if (!bed?.bedid) return;
    bedDialogMode.value = 'edit';
    Object.assign(bedForm, {
      bedNum: String(bed.bedNum || ''),
      bedPlace: String(bed.bedPlace || ''),
      type: String(bed.type || roomMeta[roomKey.value].bedType),
      orderNum: Number(bed.orderNum || 0),
      version: Number(bed.version || 0)
    });
    bedDialogVisible.value = true;
  }

  async function saveBed() {
    const bedNum = bedForm.bedNum.trim();
    if (!bedNum) {
      ElMessage.warning('请填写床位号');
      return;
    }
    const input: ObservationBedInput = {
      bedNum,
      bedPlace: bedForm.bedPlace.trim(),
      type: bedForm.type,
      orderNum: Number(bedForm.orderNum) || 0,
      ...(bedDialogMode.value === 'edit' ? {version: bedForm.version} : {})
    };
    isSavingBed.value = true;
    bedError.value = '';
    try {
      if (bedDialogMode.value === 'edit') {
        const bedid = selectedBed.value?.bedid;
        if (bedid === undefined || bedid === null) return;
        await updateObservationBed(apiContext.value, bedid as string | number, input);
      } else {
        await createObservationBed(apiContext.value, input);
      }
      const nextRoom = roomKeyForType(input.type);
      if (nextRoom) roomKey.value = nextRoom;
      bedDialogVisible.value = false;
      selectedBed.value = null;
      ElMessage.success(bedDialogMode.value === 'create' ? '床位已新增' : '床位已更新');
      await loadBeds();
    } catch (error) {
      const message = errorText(error, '床位保存失败');
      bedError.value = message;
      ElMessage.error(message);
    } finally {
      isSavingBed.value = false;
    }
  }

  async function removeSelectedBed() {
    const bed = selectedBed.value;
    const bedid = bed?.bedid;
    if (!bed || bedid === undefined || bedid === null || selectedBedOccupied.value) return;
    try {
      await ElMessageBox.confirm(`确认删除床位“${String(bed.bedNum || '')}”吗？`, '删除床位', {
        type: 'warning',
        confirmButtonText: '删除',
        cancelButtonText: '取消'
      });
    } catch {
      return;
    }
    isUpdatingBed.value = true;
    bedError.value = '';
    try {
      await deleteObservationBed(apiContext.value, bedid as string | number, Number(bed.version));
      selectedBed.value = null;
      ElMessage.success('床位已删除');
      await loadBeds();
    } catch (error) {
      bedError.value = errorText(error, '床位删除失败');
    } finally {
      isUpdatingBed.value = false;
    }
  }

  async function handleBedDrop(detail: BedCardDropDetail) {
    if (isUpdatingBed.value) return;
    const sourceBed = detail.sourceBed as ObservationBed;
    const targetBed = detail.targetBed as ObservationBed;
    const sourceSequence = detail.sourceBed.emgSeq;
    const oldBedId = detail.sourceBed.bedid;
    const newBedId = detail.targetBed.bedid;
    const oldBedVersion = Number(sourceBed.version);
    const newBedVersion = Number(targetBed.version);
    if (sourceSequence === null || sourceSequence === undefined || oldBedId === null || oldBedId === undefined || newBedId === null || newBedId === undefined || oldBedId === newBedId) return;
    if (bedIsOccupied(targetBed)) {
      ElMessage.warning(`${bedDisplayLabel(targetBed)}已有患者，不允许更换床位`);
      return;
    }

    const patientName = String(sourceBed.cstNam ?? '').trim() || '当前患者';
    const sourceBedLabel = bedDisplayLabel(sourceBed);
    const targetBedLabel = bedDisplayLabel(targetBed);
    try {
      await ElMessageBox.confirm(
        `确认将患者“${patientName}”从“${sourceBedLabel}”更换到“${targetBedLabel}”吗？`,
        '确认更换床位',
        {
          type: 'warning',
          confirmButtonText: '确认换床',
          cancelButtonText: '取消'
        }
      );
    } catch {
      return;
    }

    isUpdatingBed.value = true;
    bedError.value = '';
    try {
      await moveObservationPatient(
        apiContext.value,
        oldBedId as string | number,
        newBedId as string | number,
        sourceSequence as string | number,
        oldBedVersion,
        newBedVersion
      );
      selectedBed.value = targetBed;
      await loadBeds();
      ElMessage.success(`${patientName}已更换至${targetBedLabel}`);
    } catch (error) {
      const message = errorText(error, '床位更换失败');
      bedError.value = message;
      ElMessage.error(message);
    } finally {
      isUpdatingBed.value = false;
    }
  }

  async function clearSelectedBed() {
    const selected = selectedBed.value;
    const bedid = selected?.bedid;
    if (bedid === undefined || !selected?.emgSeq) return;
    try {
      await ElMessageBox.confirm('清空床位会解除当前患者与床位的关联，是否继续？', '确认清空床位', {
        type: 'warning',
        confirmButtonText: '继续清空',
        cancelButtonText: '取消'
      });
    } catch {
      return;
    }
    isUpdatingBed.value = true;
    bedError.value = '';
    try {
      await clearObservationBed(
        apiContext.value,
        bedid,
        selected.emgSeq as string | number,
        Number(selected.version)
      );
      selectedBed.value = null;
      ElMessage.success('床位已清空');
      await loadBeds();
    } catch (error) {
      bedError.value = errorText(error, '清空床位失败');
    } finally {
      isUpdatingBed.value = false;
    }
  }

  return {
    roomKey, inBed, bedSearch, bedViewMode, beds, selectedBed, bedError, isLoadingBeds,
    isUpdatingBed, bedDialogVisible, bedDialogMode, isSavingBed, patientOperationsRef, bedForm,
    roomBeds, occupiedBeds, bedCount, filteredRoomBeds, selectedBedId, bedDialogTitle,
    selectedBedOccupied, bedStayLabel, loadBeds, selectRoom, selectBed, selectBedRow,
    bedRowClassName, resetBedSearch, operationButtonTitle, openBedOperation,
    handlePatientOperationChanged, openCreateBed, openEditBed, saveBed, removeSelectedBed,
    handleBedDrop
  };
}
