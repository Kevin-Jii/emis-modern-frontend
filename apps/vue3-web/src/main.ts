import {createApp} from 'vue';
import {createRouter, createWebHistory} from 'vue-router';
import {VueQueryPlugin, queryClient} from '@emis/shared-store';
import App from './App.vue';
import '@emis/ui-vue/dist/index.css';
import './styles.css';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {path: '/', component: App},
    {path: '/patientList', component: App},
    {path: '/registrationDogInjection', component: App},
    {path: '/registration/dog-injection', component: App},
    {path: '/registrationDogOutpatient', component: App},
    {path: '/registration/dog-outpatient', component: App},
    {path: '/registrationGeneralPatients', component: App},
    {path: '/registration/general-patients', component: App},
    {path: '/registrationTriageFever', component: App},
    {path: '/registration/triage-fever', component: App},
    {path: '/registrationTriageInfectious', component: App},
    {path: '/registration/triage-infectious', component: App},
    {path: '/:pathMatch(.*)*', component: App}
  ]
});

createApp(App).use(router).use(VueQueryPlugin, {queryClient}).mount('#app');
