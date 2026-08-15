import {createApp} from 'vue';
import {createRouter, createWebHistory} from 'vue-router';
import {VueQueryPlugin, bootstrapProjectAuth, queryClient} from '@emis/shared-store';
import {EmisLoadingPlugin} from '@emis/ui-vue';
import '@emis/ui-vue/style.css';
import AestheticApp from './AestheticApp.vue';
import {aestheticRoutes} from './routes';
import {createRouterAfterProjectAuth} from './router-bootstrap';
import './styles.css';

function showBootstrapError(error: unknown) {
  const root = document.querySelector<HTMLElement>('#app');
  if (!root) {
    return;
  }
  const page = document.createElement('main');
  const title = document.createElement('h1');
  const message = document.createElement('p');
  const retry = document.createElement('button');
  page.className = 'bootstrap-error';
  title.textContent = '无法进入医美运营管理系统';
  message.textContent = error instanceof Error ? error.message : '应用启动认证失败';
  retry.type = 'button';
  retry.textContent = '重新加载';
  retry.addEventListener('click', () => window.location.reload());
  page.append(title, message, retry);
  root.replaceChildren(page);
}

async function bootstrap() {
  try {
    const router = createRouterAfterProjectAuth(bootstrapProjectAuth, () => createRouter({
      history: createWebHistory(),
      routes: aestheticRoutes,
      scrollBehavior: () => ({top: 0})
    }));
    createApp(AestheticApp)
      .use(router)
      .use(VueQueryPlugin, {queryClient})
      .use(EmisLoadingPlugin)
      .mount('#app');
  } catch (error) {
    showBootstrapError(error);
  }
}

void bootstrap();
