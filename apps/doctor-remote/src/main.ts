import {createApp} from 'vue';
import {createRouter, createWebHistory} from 'vue-router';
import {VueQueryPlugin, bootstrapProjectAuth, queryClient} from '@emis/shared-store';
import '@emis/ui-vue/dist/index.css';
import DoctorApp from './DoctorApp.vue';
import './preview.css';

const router = createRouter({
  history: createWebHistory(),
  routes: [{path: '/:pathMatch(.*)*', component: DoctorApp}]
});

function showBootstrapError(error: unknown) {
  const root = document.querySelector<HTMLElement>('#app');
  if (!root) return;
  const page = document.createElement('main');
  const title = document.createElement('h1');
  const message = document.createElement('p');
  const retry = document.createElement('button');
  page.className = 'bootstrap-error';
  title.textContent = '无法进入医生工作站';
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
    createApp(DoctorApp).use(router).use(VueQueryPlugin, {queryClient}).mount('#app');
  } catch (error) {
    showBootstrapError(error);
  }
}

void bootstrap();
