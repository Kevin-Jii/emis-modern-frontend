<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref, watch} from 'vue';
import type {
  BedCardCopyDetail,
  BedCardDragDetail,
  BedCardPatientNumberMode,
  BedCardRecord,
  BedCardRoomType,
  BedCardSelectedDetail
} from '@emis/ui-wc';
import '@emis/ui-wc';

const props = withDefaults(defineProps<{
  bed?: BedCardRecord;
  active?: boolean;
  patientNumberId?: BedCardPatientNumberMode;
  roomType?: BedCardRoomType;
  enableDrag?: boolean;
  index?: number;
}>(), {
  bed: () => ({}),
  active: false,
  patientNumberId: '0',
  roomType: 'rescue',
  enableDrag: true,
  index: 0
});

const emit = defineEmits<{
  selected: [detail: BedCardSelectedDetail];
  dragStart: [detail: BedCardDragDetail];
  dragOver: [detail: BedCardDragDetail];
  drop: [detail: BedCardDragDetail & {sourceKey?: string}];
  copySuccess: [detail: BedCardCopyDetail];
  copyError: [detail: BedCardCopyDetail];
}>();

type BedCardElement = HTMLElement & {
  bed: BedCardRecord;
  active: boolean;
  patientNumberId: BedCardPatientNumberMode;
  roomType: BedCardRoomType;
  enableDrag: boolean;
  index: number;
  copyVisitCard: () => Promise<boolean>;
};

const element = ref<BedCardElement | null>(null);

const setProperties = () => {
  if (!element.value) return;
  element.value.bed = props.bed;
  element.value.active = props.active;
  element.value.patientNumberId = props.patientNumberId;
  element.value.roomType = props.roomType;
  element.value.enableDrag = props.enableDrag;
  element.value.index = props.index;
};

const handleSelected = (event: Event) => emit('selected', (event as CustomEvent<BedCardSelectedDetail>).detail);
const handleDragStart = (event: Event) => emit('dragStart', (event as CustomEvent<BedCardDragDetail>).detail);
const handleDragOver = (event: Event) => emit('dragOver', (event as CustomEvent<BedCardDragDetail>).detail);
const handleDrop = (event: Event) => emit('drop', (event as CustomEvent<BedCardDragDetail & {sourceKey?: string}>).detail);
const handleCopySuccess = (event: Event) => emit('copySuccess', (event as CustomEvent<BedCardCopyDetail>).detail);
const handleCopyError = (event: Event) => emit('copyError', (event as CustomEvent<BedCardCopyDetail>).detail);

const copyVisitCard = () => element.value?.copyVisitCard() ?? Promise.resolve(false);

onMounted(() => {
  element.value?.addEventListener('emis-bed-selected', handleSelected);
  element.value?.addEventListener('emis-bed-drag-start', handleDragStart);
  element.value?.addEventListener('emis-bed-drag-over', handleDragOver);
  element.value?.addEventListener('emis-bed-drop', handleDrop);
  element.value?.addEventListener('emis-bed-copy-success', handleCopySuccess);
  element.value?.addEventListener('emis-bed-copy-error', handleCopyError);
  setProperties();
});

watch(() => props.bed, setProperties, {deep: true});
watch(() => [props.active, props.patientNumberId, props.roomType, props.enableDrag, props.index], setProperties);

onBeforeUnmount(() => {
  element.value?.removeEventListener('emis-bed-selected', handleSelected);
  element.value?.removeEventListener('emis-bed-drag-start', handleDragStart);
  element.value?.removeEventListener('emis-bed-drag-over', handleDragOver);
  element.value?.removeEventListener('emis-bed-drop', handleDrop);
  element.value?.removeEventListener('emis-bed-copy-success', handleCopySuccess);
  element.value?.removeEventListener('emis-bed-copy-error', handleCopyError);
});

defineExpose({copyVisitCard});
</script>

<template>
  <emis-bed-card ref="element" />
</template>

