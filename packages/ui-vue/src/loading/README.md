# EMIS Loading

共享 Loading 使用状态机管理全局和局部请求。默认延迟 180ms 显示，并至少保持 320ms，避免短请求闪烁。并发请求共享同一作用域时，最后一个请求结束后才会关闭。

## 安装

```ts
import {createApp} from 'vue';
import {EmisLoadingPlugin} from '@emis/ui-vue';
import App from './App.vue';

createApp(App).use(EmisLoadingPlugin).mount('#app');
```

在应用根组件放置一次全局宿主：

```vue
<template>
  <EmisLoadingHost />
  <RouterView />
</template>
```

## 全局请求

```ts
const loading = useEmisLoading();

const result = await loading.track(() => fetchDashboard(), {
  mode: 'global',
  message: '加载工作台...',
  description: '正在同步患者与任务数据',
  animation: 'orbit'
});
```

## 局部请求

```vue
<script setup lang="ts">
const loading = useEmisLoading();

async function refresh() {
  await loading.track(() => fetchRows(), {
    mode: 'local',
    scope: 'patient-table',
    message: '正在刷新患者列表',
    animation: 'dots'
  });
}
</script>

<template>
  <section class="table-region">
    <EmisLoadingOverlay mode="local" scope="patient-table" />
    <PatientTable />
  </section>
</template>
```

也可以使用指令：

```vue
<section v-emis-loading="{active: pending, message: '正在加载', animation: 'ring'}">
  ...
</section>
```

动画可选 `orbit`、`dots`、`ring`、`heartbeat`。`start()` 返回的 handle 支持 `update({progress})` 和幂等 `stop()`，适合上传或批处理进度。
