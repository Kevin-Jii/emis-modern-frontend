import { createApp } from 'vue';
import { createPinia } from 'pinia';
// Element Plus 采用全量引入（骨架阶段优先保证可用与类型完整；
// 后续如需瘦身再切 unplugin-vue-components 按需引入，业务代码无需改动）。
import ElementPlus from 'element-plus';
import 'element-plus/dist/index.css';
import App from './App.vue';
import { router } from './router';
import { UNAUTHORIZED_EVENT } from './api/http';
import { useAuthStore } from './stores/auth';

const app = createApp(App);
const pinia = createPinia();
app.use(pinia);
app.use(router);
app.use(ElementPlus);
app.mount('#app');

// 任意接口 401（token 失效）统一清会话并回登录页，保留当前路径以便登录后返回。
window.addEventListener(UNAUTHORIZED_EVENT, () => {
  useAuthStore(pinia).clearSession();
  const current = router.currentRoute.value;
  if (current.name !== 'login') {
    void router.replace({ name: 'login', query: { redirect: current.fullPath } });
  }
});
