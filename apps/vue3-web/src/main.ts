import {createApp} from 'vue';
import {createRouter, createWebHistory} from 'vue-router';
import {VueQueryPlugin, authStore, queryClient} from '@emis/shared-store';
import {EmisLoadingPlugin} from '@emis/ui-vue';
import App from './App.vue';
import '@emis/ui-vue/style.css';
import '@emis/dynamic-form-vue/dist/index.css';
import './styles.css';

const startupUrl = new URL(window.location.href);
const startupToken = startupUrl.searchParams.get('access_token') || startupUrl.searchParams.get('accessToken') || startupUrl.searchParams.get('token') || '';
const startupProjectId = startupUrl.searchParams.get('project_id') || startupUrl.searchParams.get('projectId') || '';
if (startupToken || startupProjectId) {
  authStore.getState().setAuth({token: startupToken || undefined, projectId: startupProjectId || undefined});
}
let removedCredential = false;
for (const key of ['access_token', 'accessToken', 'token']) {
  if (startupUrl.searchParams.has(key)) {
    startupUrl.searchParams.delete(key);
    removedCredential = true;
  }
}
if (removedCredential) {
  window.history.replaceState(window.history.state, '', `${startupUrl.pathname}${startupUrl.search}${startupUrl.hash}`);
}

const router = createRouter({
  history: createWebHistory(),
  routes: [{path: '/:pathMatch(.*)*', component: App}]
});

createApp(App)
  .use(router)
  .use(VueQueryPlugin, {queryClient})
  .use(EmisLoadingPlugin)
  .mount('#app');
