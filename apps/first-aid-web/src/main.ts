import {createApp} from 'vue';
import {createRouter, createWebHistory} from 'vue-router';
import {VueQueryPlugin, bootstrapProjectAuth, queryClient} from '@emis/shared-store';
import {EmisLoadingPlugin} from '@emis/ui-vue';
import '@emis/ui-vue/dist/index.css';
import '@emis/dynamic-form-vue/dist/index.css';
import FirstAidApp from './FirstAidApp.vue';
import {firstAidRoutes} from './routes';
import './styles.css';

const router = createRouter({
  history: createWebHistory(),
  routes: firstAidRoutes
});

function showBootstrapError(error: unknown) {
  const root = document.querySelector<HTMLElement>('#app');
  if (!root) return;
  const page = document.createElement('main');
  const title = document.createElement('h1');
  const message = document.createElement('p');
  const retry = document.createElement('button');
  page.className = 'bootstrap-error';
  title.textContent = '无法进入急救中心管理系统';
  message.textContent = error instanceof Error ? error.message : '应用启动认证失败';
  retry.type = 'button';
  retry.textContent = '重新加载';
  retry.addEventListener('click', () => window.location.reload());
  page.append(title, message, retry);
  root.replaceChildren(page);
}

async function bootstrap() {
  try {
    bootstrapProjectAuth();
    createApp(FirstAidApp)
      .use(router)
      .use(VueQueryPlugin, {queryClient})
      .use(EmisLoadingPlugin)
      .mount('#app');
  } catch (error) {
    showBootstrapError(error);
  }
}

void bootstrap();
