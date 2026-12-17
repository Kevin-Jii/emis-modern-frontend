import {ElMessage} from 'element-plus';
import {computed, reactive, ref, type ComputedRef} from 'vue';
import {
  appendEmergencyEvent,
  EmergencyCoordinationApiError,
  getEmergencyRecord,
  listEmergencyEvents,
  type EmergencyEvent,
  type EmergencyRecord
} from '../../api/emergency-coordination-api';
import type {EmergencyResource} from '../../emergency/emergency-coordination';
import {
  apiErrorMessage,
  type EmergencyCoordinationContext,
  type EmergencyModuleDefinition
} from './emergency-coordination-shared';

export type EmergencyRecordDetailDeps = {
  apiContext: ComputedRef<EmergencyCoordinationContext>;
  resource: ComputedRef<EmergencyResource>;
  moduleDefinition: ComputedRef<EmergencyModuleDefinition>;
  refreshWorkspace: () => Promise<void>;
};

export function useEmergencyRecordDetail(deps: EmergencyRecordDetailDeps) {
  const {apiContext, resource, moduleDefinition, refreshWorkspace} = deps;

  const selectedRecord = ref<EmergencyRecord | null>(null);
  const events = ref<EmergencyEvent[]>([]);
  const detailOpen = ref(false);
  const detailLoading = ref(false);
  const detailError = ref('');
  const eventComposerOpen = ref(false);
  const eventSaving = ref(false);
  const eventForm = reactive({eventType: '', node: '', note: ''});

  const availableTransitions = computed(() => {
    if (!selectedRecord.value) return [];
    return moduleDefinition.value.transitions[selectedRecord.value.status] || [];
  });

  async function loadDetail(recordId: number) {
    detailLoading.value = true;
    detailError.value = '';
    try {
      const [record, timeline] = await Promise.all([
        getEmergencyRecord(apiContext.value, resource.value, recordId),
        listEmergencyEvents(apiContext.value, resource.value, recordId)
      ]);
      selectedRecord.value = record;
      events.value = Array.isArray(timeline) ? timeline : [];
    } catch (error) {
      detailError.value = apiErrorMessage(error, '记录详情加载失败');
    } finally {
      detailLoading.value = false;
    }
  }

  function openDetail(record: EmergencyRecord) {
    selectedRecord.value = record;
    events.value = [];
    detailOpen.value = true;
    eventComposerOpen.value = false;
    void loadDetail(record.recordId);
  }

  function openTableRowDetail(row: unknown) {
    openDetail(row as EmergencyRecord);
  }

  function eventLabel(eventType: string) {
    if (eventType === 'STATUS_CHANGED') return '状态流转';
    return moduleDefinition.value.eventTypes.find(item => item.value === eventType)?.label || eventType;
  }

  function toggleEventComposer() {
    eventComposerOpen.value = !eventComposerOpen.value;
    if (eventComposerOpen.value) {
      eventForm.eventType = moduleDefinition.value.eventTypes[0]?.value || 'NOTE';
      eventForm.node = selectedRecord.value?.currentNode || '';
      eventForm.note = '';
    }
  }

  async function appendEvent() {
    const record = selectedRecord.value;
    if (!record || !eventForm.eventType) return;
    eventSaving.value = true;
    try {
      await appendEmergencyEvent(apiContext.value, resource.value, record.recordId, {
        eventType: eventForm.eventType,
        node: eventForm.node.trim(),
        note: eventForm.note.trim(),
        details: {},
        version: record.version
      });
      eventComposerOpen.value = false;
      ElMessage.success('事件已追加到时间轴');
      await Promise.all([loadDetail(record.recordId), refreshWorkspace()]);
    } catch (error) {
      if (error instanceof EmergencyCoordinationApiError && error.status === 409) {
        ElMessage.warning('记录版本已变化，已刷新最新时间轴');
        await loadDetail(record.recordId);
      } else {
        ElMessage.error(apiErrorMessage(error, '追加事件失败'));
      }
    } finally {
      eventSaving.value = false;
    }
  }

  return {
    selectedRecord,
    events,
    detailOpen,
    detailLoading,
    detailError,
    eventComposerOpen,
    eventSaving,
    eventForm,
    availableTransitions,
    loadDetail,
    openDetail,
    openTableRowDetail,
    eventLabel,
    toggleEventComposer,
    appendEvent
  };
}
