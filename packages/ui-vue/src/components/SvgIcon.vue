<script setup lang="ts">
import {onMounted, ref, watch} from 'vue';
import '@emis/ui-wc';

const props = withDefaults(defineProps<{
  iconClass: string;
  className?: string;
}>(), {className: ''});

type Element = HTMLElement & {iconClass: string; className: string};
const element = ref<Element | null>(null);
const setProperties = () => {
  if (!element.value) return;
  element.value.iconClass = props.iconClass;
  element.value.className = props.className;
};
onMounted(setProperties);
watch(() => [props.iconClass, props.className], setProperties);
</script>

<template>
  <emis-svg-icon ref="element" />
</template>
