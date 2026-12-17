import {computed, ref} from 'vue';
import {
  normalizeFormDefinition,
  type DynamicFormDefinition,
  type DynamicFormValues
} from '@emis/dynamic-form-vue';
import type {ConsentSignature} from '../../api/clinical-api';

export function useConsentDetail() {

  const detailDrawerOpen = ref(false);
  const selectedConsent = ref<ConsentSignature | null>(null);

  const detailDefinition = computed<DynamicFormDefinition | null>(() => {
    const snapshot = selectedConsent.value?.definitionSnapshot;
    if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return null;
    return normalizeFormDefinition(snapshot as DynamicFormDefinition);
  });
  const detailValues = computed<DynamicFormValues>(() => (selectedConsent.value?.formData || {}) as DynamicFormValues);

  function openSignedConsent(value: unknown) {
    selectedConsent.value = value as ConsentSignature;
    detailDrawerOpen.value = true;
  }

  return {
    detailDrawerOpen,
    selectedConsent,
    detailDefinition,
    detailValues,
    openSignedConsent
  };

}
