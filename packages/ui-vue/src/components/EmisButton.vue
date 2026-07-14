<script setup lang="ts">
import {onBeforeUnmount, onMounted, ref} from 'vue';
import type {EmisButtonVariant} from '@emis/ui-wc';
import '@emis/ui-wc';

defineProps<{
  variant?: EmisButtonVariant;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  click: [event: CustomEvent];
}>();

const element = ref<HTMLElement | null>(null);
const handleClick = (event: Event) => emit('click', event as CustomEvent);

onMounted(() => {
  element.value?.addEventListener('click', handleClick);
  element.value?.addEventListener('emis-click', handleClick);
});
onBeforeUnmount(() => {
  element.value?.removeEventListener('click', handleClick);
  element.value?.removeEventListener('emis-click', handleClick);
});
</script>

<template>
  <emis-button
    ref="element"
    :variant="variant || 'primary'"
    :disabled="disabled"
  >
    <slot />
  </emis-button>
</template>
