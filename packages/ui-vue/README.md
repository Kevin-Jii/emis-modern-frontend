# @emis/ui-vue

EMIS Vue 3 公共组件包。业务应用不得从其他 `apps/*/src` 目录复制或直接引用组件，应通过本包复用。

## EmisDialog 与 EmisDrawer

按需导入：

```ts
import {EmisDialog, EmisDrawer} from '@emis/ui-vue';
import '@emis/ui-vue/style.css';
```

```vue
<EmisDialog v-model="dialogVisible" title="编辑记录" width="640px">
  <RecordForm />
</EmisDialog>

<EmisDrawer v-model="drawerVisible" title="记录详情" size="760px">
  <RecordDetail />
</EmisDrawer>
```

需要在整个 Vue 应用中免导入使用时，注册公共插件：

```ts
import {createApp} from 'vue';
import {EmisOverlayPlugin} from '@emis/ui-vue';
import '@emis/ui-vue/style.css';

createApp(App).use(EmisOverlayPlugin).mount('#app');
```

两个组件统一提供标题栏、关闭、全屏、`v-model`、默认内容、`header` 和 `footer` 插槽，并透传 Element Plus Dialog/Drawer 的其余属性与事件。自定义 `header` 内容只替换标题区域，公共关闭和全屏操作始终保留。
