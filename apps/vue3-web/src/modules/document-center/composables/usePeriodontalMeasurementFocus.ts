import { ref } from 'vue';

export function usePeriodontalMeasurementFocus() {
  const chartRoot = ref<HTMLElement>();

  function focusNextMeasurement(event: KeyboardEvent) {
    event.preventDefault();
    const inputs = Array.from(chartRoot.value?.querySelectorAll<HTMLInputElement>('.measurement-input:not(:disabled)') || []);
    const index = inputs.indexOf(event.currentTarget as HTMLInputElement);
    inputs[index + 1]?.focus();
    inputs[index + 1]?.select();
  }

  return { chartRoot, focusNextMeasurement };
}
