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
    {path: '/data/list', component: App},
    {path: '/menu-data-list', component: App},
    {path: '/menu-data-list/index.vue', component: App},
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
    {path: '/preTriageInjury', component: App},
    {path: '/pre-triage/injury', component: App},
    {path: '/pre-triage-injury', component: App},
    {path: '/menu-pre-examination-triage/pre-triage-injury/index.vue', component: App},
    {path: '/preTriageGrade', component: App},
    {path: '/pre-triage/grade', component: App},
    {path: '/pre-triage-grade', component: App},
    {path: '/menu-pre-examination-triage/pre-triage-grade/index.vue', component: App},
    {path: '/preTriagePatient', component: App},
    {path: '/pre-triage/patients', component: App},
    {path: '/pre-triage-patient', component: App},
    {path: '/menu-pre-examination-triage/pre-triage-patient/patient-list/index.vue', component: App},
    {path: '/preTriageGreenWay', component: App},
    {path: '/pre-triage/greenway', component: App},
    {path: '/pre-triage-greenway', component: App},
    {path: '/menu-room-preTriage/preTriage-greenWay/index.vue', component: App},
    {path: '/preTriageReminder', component: App},
    {path: '/pre-triage/reminder', component: App},
    {path: '/pre-triage-reminder', component: App},
    {path: '/menu-pre-examination-triage/pre-triage-reminder/index.vue', component: App},
    {path: '/preTriageEquipment', component: App},
    {path: '/pre-triage/equipment', component: App},
    {path: '/pre-triage-equipment', component: App},
    {path: '/menu-pre-examination-triage/pre-lease-record/index.vue', component: App},
    {path: '/grabPatientList', component: App},
    {path: '/grab-patient-list', component: App},
    {path: '/menu-grab-observation-room/grab-patient-list/index.vue', component: App},
    {path: '/views/menu-grab-observation-room/grab-patient-list/index.vue', component: App},
    {path: '/src/views/menu-grab-observation-room/grab-patient-list/index.vue', component: App},
    {path: '/:pathMatch(.*)*', component: App}
  ]
});

createApp(App).use(router).use(VueQueryPlugin, {queryClient}).mount('#app');
