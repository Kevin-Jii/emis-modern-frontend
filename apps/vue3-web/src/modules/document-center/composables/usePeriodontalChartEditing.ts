import { computed } from 'vue';
import {
  clonePeriodontalChartPayload,
  periodontalChartSummary,
  type PeriodontalChartPayload,
  type PeriodontalSiteCode,
  type PeriodontalToothCode,
  type PeriodontalToothEntry
} from '../periodontal-chart';
import {
  boundedInteger,
  sitesFor,
  type ChartSide,
  type MarkerField,
  type NumberField
} from './periodontal-chart-editor-shared';

export function usePeriodontalChartEditing(
  props: Readonly<{ modelValue: PeriodontalChartPayload }>,
  emit: (event: 'update:modelValue', value: PeriodontalChartPayload) => void
) {
  const entriesByTooth = computed(() => new Map(props.modelValue.teeth.map(entry => [entry.tooth, entry] as const)));
  const summary = computed(() => periodontalChartSummary(props.modelValue));

  function entryFor(tooth: PeriodontalToothCode) {
    return entriesByTooth.value.get(tooth)!;
  }

  function mutatePayload(mutator: (payload: PeriodontalChartPayload) => void) {
    const next = clonePeriodontalChartPayload(props.modelValue);
    mutator(next);
    emit('update:modelValue', next);
  }

  function mutateTooth(tooth: PeriodontalToothCode, mutator: (entry: PeriodontalToothEntry) => void) {
    mutatePayload(payload => {
      const entry = payload.teeth.find(item => item.tooth === tooth);
      if (entry) mutator(entry);
    });
  }

  function toggleToothStatus(tooth: PeriodontalToothCode) {
    mutateTooth(tooth, entry => {
      entry.status = entry.status === 'missing' ? 'present' : 'missing';
      if (entry.status === 'missing') entry.implant = false;
    });
  }

  function toggleImplant(tooth: PeriodontalToothCode) {
    mutateTooth(tooth, entry => {
      entry.implant = !entry.implant;
      if (entry.implant) entry.status = 'present';
    });
  }

  function setMobility(tooth: PeriodontalToothCode, value: unknown) {
    mutateTooth(tooth, entry => { entry.mobility = boundedInteger(value, 0, 3); });
  }

  function cycleFurcation(tooth: PeriodontalToothCode, side: ChartSide) {
    mutateTooth(tooth, entry => {
      const key = side === 'facial' ? 'facial' : 'oral';
      entry.furcation[key] = (entry.furcation[key] + 1) % 4;
    });
  }

  function updateSiteNumber(tooth: PeriodontalToothCode, site: PeriodontalSiteCode, field: NumberField, value: number) {
    mutateTooth(tooth, entry => {
      entry.sites[site][field] = field === 'gingivalMargin'
        ? boundedInteger(value, -20, 20)
        : boundedInteger(value, 0, 20);
    });
  }

  function toggleSiteMarker(tooth: PeriodontalToothCode, site: PeriodontalSiteCode, field: MarkerField) {
    mutateTooth(tooth, entry => {
      if (entry.status === 'present') entry.sites[site][field] = !entry.sites[site][field];
    });
  }

  function setRowMarkers(
    teeth: readonly PeriodontalToothCode[],
    side: ChartSide,
    field: MarkerField,
    enabled: boolean
  ) {
    mutatePayload(payload => {
      for (const entry of payload.teeth) {
        if (!teeth.includes(entry.tooth) || entry.status === 'missing') continue;
        for (const site of sitesFor(entry.tooth, side)) entry.sites[site][field] = enabled;
      }
    });
  }

  function setNote(tooth: PeriodontalToothCode, value: string) {
    mutateTooth(tooth, entry => { entry.note = value.slice(0, 160); });
  }

  return {
    summary,
    entryFor,
    toggleToothStatus,
    toggleImplant,
    setMobility,
    cycleFurcation,
    updateSiteNumber,
    toggleSiteMarker,
    setRowMarkers,
    setNote
  };
}
