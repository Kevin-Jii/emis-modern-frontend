import {computed, ref} from 'vue';
import {AestheticApiError} from '../api/aesthetic-api';

export function useRequestState() {
  const isLoading = ref(false);
  const errorMessage = ref('');
  const isForbidden = ref(false);
  const isUnauthorized = ref(false);
  const isSubmitting = ref(false);
  const accessError = computed(() => isUnauthorized.value ? '登录状态已失效，请从统一身份门户重新进入。' : errorMessage.value);

  function begin() {
    isLoading.value = true;
    errorMessage.value = '';
    isForbidden.value = false;
    isUnauthorized.value = false;
  }

  function fail(error: unknown, fallback: string) {
    if (error instanceof AestheticApiError) {
      isForbidden.value = error.status === 403;
      isUnauthorized.value = error.status === 401;
      errorMessage.value = error.message;
      return;
    }
    errorMessage.value = error instanceof Error ? error.message : fallback;
  }

  function finish() {
    isLoading.value = false;
  }

  return {isLoading, errorMessage, isForbidden, isUnauthorized, isSubmitting, accessError, begin, fail, finish};
}
