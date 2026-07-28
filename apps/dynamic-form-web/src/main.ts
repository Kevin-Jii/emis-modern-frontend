import {createApp} from 'vue';
import {createRouter, createWebHistory} from 'vue-router';
import {VueQueryPlugin, bootstrapProjectAuth, queryClient} from '@emis/shared-store';
import {EmisLoadingPlugin} from '@emis/ui-vue';
import '@emis/ui-vue/dist/index.css';
import '@emis/dynamic-form-vue/dist/index.css';
import DynamicFormApp from './DynamicFormApp.vue';
import DynamicFormWorkspacePage from './pages/DynamicFormWorkspacePage.vue';
import './styles.css';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {path: '/', redirect: '/dynamic-forms'},
    {path: '/dynamic-forms', component: DynamicFormWorkspacePage, meta: {title: '表单设计'}},
    {path: '/:pathMatch(.*)*', redirect: '/dynamic-forms'}
  ]
});

bootstrapProjectAuth();
createApp(DynamicFormApp)
  .use(router)
  .use(VueQueryPlugin, {queryClient})
  .use(EmisLoadingPlugin)
  .mount('#app');
