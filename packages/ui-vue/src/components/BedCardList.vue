<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref, watch} from 'vue';
import type {
  BedCardCopyDetail,
  BedCardDropDetail,
  BedCardPatientNumberMode,
  BedCardRecord,
  BedCardRoomType,
  BedCardSelectedDetail
} from '@emis/ui-wc';
import '@emis/ui-wc';

const props = withDefaults(defineProps<{
  beds?: BedCardRecord[];
  roomType?: BedCardRoomType;
  patientNumberId?: BedCardPatientNumberMode;
  activeBedId?: string;
  enableDrag?: boolean;
  showEmptyState?: boolean;
}>(), {
  beds: () => [],
  roomType: 'rescue',
  patientNumberId: '0',
  activeBedId: '',
  enableDrag: true,
  showEmptyState: false
});

const emit = defineEmits<{
  selected: [detail: BedCardSelectedDetail];
  dragStart: [detail: BedCardSelectedDetail];
  dragOver: [detail: BedCardSelectedDetail];
  drop: [detail: BedCardDropDetail];
  copySuccess: [detail: BedCardCopyDetail];
  copyError: [detail: BedCardCopyDetail];
}>();

type BedCardListElement = HTMLElement & {
  beds: BedCardRecord[];
  roomType: BedCardRoomType;
  patientNumberId: BedCardPatientNumberMode;
  activeBedId: string;
  enableDrag: boolean;
  showEmptyState: boolean;
  selectBed: (key: string) => BedCardRecord | undefined;
  clearSelection: () => void;
};

const element = ref<BedCardListElement | null>(null);

const setProperties = () => {
  if (!element.value) return;
  element.value.beds = props.beds;
  element.value.roomType = props.roomType;
  element.value.patientNumberId = props.patientNumberId;
  element.value.activeBedId = props.activeBedId;
  element.value.enableDrag = props.enableDrag;
  element.value.showEmptyState = props.showEmptyState;
};

const handleSelected = (event: Event) => emit('selected', (event as CustomEvent<BedCardSelectedDetail>).detail);
const handleDragStart = (event: Event) => emit('dragStart', (event as CustomEvent<BedCardSelectedDetail>).detail);
const handleDragOver = (event: Event) => emit('dragOver', (event as CustomEvent<BedCardSelectedDetail>).detail);
const handleDrop = (event: Event) => emit('drop', (event as CustomEvent<BedCardDropDetail>).detail);
const handleCopySuccess = (event: Event) => emit('copySuccess', (event as CustomEvent<BedCardCopyDetail>).detail);
const handleCopyError = (event: Event) => emit('copyError', (event as CustomEvent<BedCardCopyDetail>).detail);

const selectBed = (key: string) => element.value?.selectBed(key);
const clearSelection = () => element.value?.clearSelection();

onMounted(() => {
  element.value?.addEventListener('emis-bed-selected', handleSelected);
  element.value?.addEventListener('emis-bed-drag-start', handleDragStart);
  element.value?.addEventListener('emis-bed-drag-over', handleDragOver);
  element.value?.addEventListener('emis-bed-drop', handleDrop);
  element.value?.addEventListener('emis-bed-copy-success', handleCopySuccess);
  element.value?.addEventListener('emis-bed-copy-error', handleCopyError);
  setProperties();
});

watch(() => props.beds, setProperties, {deep: true});
watch(() => [props.roomType, props.patientNumberId, props.activeBedId, props.enableDrag, props.showEmptyState], setProperties);

onBeforeUnmount(() => {
  element.value?.removeEventListener('emis-bed-selected', handleSelected);
  element.value?.removeEventListener('emis-bed-drag-start', handleDragStart);
  element.value?.removeEventListener('emis-bed-drag-over', handleDragOver);
  element.value?.removeEventListener('emis-bed-drop', handleDrop);
  element.value?.removeEventListener('emis-bed-copy-success', handleCopySuccess);
  element.value?.removeEventListener('emis-bed-copy-error', handleCopyError);
});

defineExpose({selectBed, clearSelection});
</script>

<template>
  <emis-bed-card-list ref="element" />
</template>

