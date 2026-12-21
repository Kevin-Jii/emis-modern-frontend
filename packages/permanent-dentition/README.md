# @emis/permanent-dentition 恒牙牙位图

原生 JS/HTML 实现，零框架依赖，Shadow DOM 隔离样式——宿主样式进不来、组件样式不外泄，每个项目都能调用，不会样式冲突。版式沿用老项目 `ExpressionControl.vue` 的 exp-teeth 矩阵：上颚/下颚、牙名竖排、每牙牙面 P/L/B/D/O/M 竖排勾选格、中间牙号右 8..1 | 1..8 左。

## 原生调用

```html
<div id="teeth"></div>
<script type="module">
  import { createPermanentDentitionChart } from '@emis/permanent-dentition';

  const chart = createPermanentDentitionChart(document.querySelector('#teeth'), {
    value: { selections: { '18': ['P', 'O'] }, selectedTeeth: ['18'] },
    onChange: (value) => console.log(value),
    // readonly: true,
  });

  chart.getValue();   // { selections: { '18': ['P','O'], ... }, selectedTeeth: ['18'] }
  chart.setValue({ selections: {}, selectedTeeth: [] });
  chart.clear();
  chart.destroy();
</script>
```

不在 monorepo 的项目直接拷贝 `src/index.js` 一个文件即可（无构建、无依赖）。

## 交互口径

- 勾牙面自动标记该牙；取消牙号清空该牙牙面（与 document-center 既有口径一致）。
- `value` 也接受 payload 形态 `{ teeth: [{ tooth, selected, surfaces }] }`。
- 牙位 FDI 两位数恒牙 32 颗；牙面 P 腭侧 / L 舌侧 / B 颊侧 / D 远中 / O 咬合 / M 近中。

## Vue 接入

见 `apps/vue3-web/src/modules/document-center/PermanentDentitionChart.vue` 薄封装（挂载/销毁/双向绑定），其余项目照抄该封装即可。
