<script setup lang="ts">
import {ElButton, ElSkeleton, ElSkeletonItem} from 'element-plus';

withDefaults(defineProps<{
  loading?: boolean;
  error?: string;
  forbidden?: boolean;
  empty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}>(), {
  loading: false,
  error: '',
  forbidden: false,
  empty: false,
  emptyTitle: '暂无记录',
  emptyDescription: '调整筛选条件后重试，或等待业务数据进入。'
});

const emit = defineEmits<{retry: []}>();
</script>

<template>
  <section v-if="loading" class="request-state request-state--loading" aria-label="正在加载">
    <ElSkeleton animated :rows="5">
      <template #template>
        <ElSkeletonItem variant="h3" style="width: 32%" />
        <ElSkeletonItem v-for="row in 5" :key="row" variant="text" />
      </template>
    </ElSkeleton>
  </section>
  <section v-else-if="forbidden" class="request-state request-state--permission" role="alert">
    <strong>无权访问此业务区域</strong>
    <span>当前账号没有该项目下的查询权限，请联系项目管理员配置角色。</span>
  </section>
  <section v-else-if="error" class="request-state request-state--error" role="alert">
    <strong>数据加载失败</strong>
    <span>{{ error }}</span>
    <ElButton type="primary" plain @click="emit('retry')">重新加载</ElButton>
  </section>
  <section v-else-if="empty" class="request-state request-state--empty">
    <strong>{{ emptyTitle }}</strong>
    <span>{{ emptyDescription }}</span>
    <slot name="empty-action" />
  </section>
  <slot v-else />
</template>
