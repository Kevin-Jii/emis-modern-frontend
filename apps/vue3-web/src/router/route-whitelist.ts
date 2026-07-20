import type {AdminMenu} from '@emis/ui-vue';
import type {Component} from 'vue';
import PatientListPage from '../modules/patient-list/PatientListPage.vue';
import DogInjectionPage from '../modules/registration/DogInjectionPage.vue';
import DogOutpatientPage from '../modules/registration/DogOutpatientPage.vue';
import GeneralPatientsPage from '../modules/registration/GeneralPatientsPage.vue';
import FeverRegistrationPage from '../modules/registration/FeverRegistrationPage.vue';
import InfectiousRegistrationPage from '../modules/registration/InfectiousRegistrationPage.vue';
import MassCasualtyEventsPage from '../modules/triage/MassCasualtyEventsPage.vue';
import TriageTimeoutRulesPage from '../modules/triage/TriageTimeoutRulesPage.vue';
import GreenWayPatientsPage from '../modules/triage/GreenWayPatientsPage.vue';
import TriageTimeoutRemindersPage from '../modules/triage/TriageTimeoutRemindersPage.vue';
import EquipmentLeasePage from '../modules/equipment/EquipmentLeasePage.vue';
import BasicManageDictionaryPage from '../modules/menu-basic-manage/BasicManageDictionaryPage.vue';
import EmergencyHomepagePage from '../modules/emergency-homepage/EmergencyHomepagePage.vue';
import EmergencyScreenPage from '../modules/emergency-homepage/EmergencyScreenPage.vue';
import {basicManagementRouteEntries} from '../modules/menu-manage-basic/basic-management-routes';
import {nursingManagementRouteEntries} from '../modules/menu-manage-nursing/nursing-management-routes';
import {personnelMaintainRouteEntries} from '../modules/menu-personnel-maintain/personnel-maintain-routes';
import {registerEditRouteEntries} from '../modules/menu_register_edit/register-edit-routes';
import {doctorWorkstationRouteEntries} from '../modules/menu_workstation_doctor/doctor-workstation-routes';
import {notMenuPermissionRouteEntries} from '../modules/not_menu_permission/not-menu-permission-routes';
import BradenListPage from '../modules/gradeforms/BradenListPage.vue';
import RatingListPage from '../modules/gradeforms/RatingListPage.vue';
import SysAssessPage from '../modules/gradeforms/SysAssessPage.vue';
import MenuQuotaQualityPage from '../modules/menu_quota_quality/MenuQuotaQualityPage.vue';
import GrabObservationRoomPage from '../modules/menu_grab_observation_room/GrabObservationRoomPage.vue';
import ObservationRoomPage from '../modules/menu_room_observation/ObservationRoomPage.vue';
import MenuDataListPage from '../modules/menu-data-list/MenuDataListPage.vue';
import {nurseWorkstationRouteEntries} from '../modules/menu_workstation_nurse/nurse-workstation-routes';
import IframePrintPage from '../modules/not_menu_iframe_print/IframePrintPage.vue';
import ConsultationRegistrationPage from '../modules/not_menu_consultation_reg/ConsultationRegistrationPage.vue';
import {notMenuIframeRouteEntries} from '../modules/not_menu_iframe/not-menu-iframe-routes';
import {imitateLoginRouteEntries} from '../modules/not_menu_imitate_login/not-menu-imitate-login-routes';
import {notThirdLoginRouteEntries} from '../modules/not_third_login/not-third-login-routes';
import {thirdLoginForSzyyyRouteEntries} from '../modules/third_login_for_szyyy/third-login-for-szyyy-routes';

export type RoutePageState =
  | {status: 'missing-route'; path: string; title: string}
  | {status: 'empty-page'; path: string; title: string}
  | {status: 'ready'; path: string; title: string; component: Component};

export type RouteWhitelistEntry = Component | null;

export class RouteWhitelist {
  private readonly entries: ReadonlyMap<string, RouteWhitelistEntry>;

  constructor(entries: Record<string, RouteWhitelistEntry>) {
    this.entries = new Map(Object.entries(entries).map(([path, component]) => [this.routeKey(path), component]));
  }

  public normalizePath(path: string): string {
    const value = path.trim();
    if (!value) return '/';
    const withLeadingSlash = value.startsWith('/') ? value : `/${value}`;
    return withLeadingSlash.length > 1 ? withLeadingSlash.replace(/\/+$/, '') : withLeadingSlash;
  }

  private routeKey(path: string): string {
    return this.normalizePath(path).split(/[?#]/, 1)[0] || '/';
  }

  public resolve(menu?: AdminMenu): RoutePageState | null {
    if (!menu) return null;

    const rawPath = menu.path?.trim() || '';
    const title = menu.meta?.title || menu.name || '未命名菜单';
    const path = rawPath ? this.normalizePath(rawPath) : '';
    const candidates = [
      path,
      menu.name ? this.normalizePath(menu.name) : '',
      menu.componentPath ? this.normalizePath(menu.componentPath) : '',
      menu.meta?.componentPath ? this.normalizePath(String(menu.meta.componentPath)) : '',
      menu.meta?.activeMenu ? this.normalizePath(String(menu.meta.activeMenu)) : ''
    ].filter(Boolean).map(candidate => this.routeKey(candidate));
    const matchedPath = candidates.find(candidate => this.entries.has(candidate));
    if (!matchedPath) return {status: 'missing-route', path: path || '/', title};

    const component = this.entries.get(matchedPath);
    if (!component) return {status: 'empty-page', path, title};
    return {status: 'ready', path, title, component};
  }

  public resolvePath(path: string, title = ''): RoutePageState | null {
    const normalizedPath = this.normalizePath(path);
    const component = this.entries.get(this.routeKey(normalizedPath));
    if (!component) return null;
    return {status: 'ready', path: normalizedPath, title: title || normalizedPath, component};
  }
}

// Only explicitly registered business paths can render a page.
// `null` means the route is known but its page component is not implemented yet.
export const routeWhitelist = new RouteWhitelist({
  ...notMenuIframeRouteEntries,
  ...imitateLoginRouteEntries,
  ...notThirdLoginRouteEntries,
  ...thirdLoginForSzyyyRouteEntries,
  ...basicManagementRouteEntries,
  ...nursingManagementRouteEntries,
  ...personnelMaintainRouteEntries,
  ...registerEditRouteEntries,
  ...doctorWorkstationRouteEntries,
  ...notMenuPermissionRouteEntries,
  ...nurseWorkstationRouteEntries,
  '/': EmergencyHomepagePage,
  '/index': EmergencyHomepagePage,
  '/home/dashboard': EmergencyHomepagePage,
  '/views/emergency-homePage/homePage-index/index.vue': EmergencyHomepagePage,
  '/fullScreen': EmergencyScreenPage,
  '/fullScreenYH': EmergencyScreenPage,
  '/home/full-screen': EmergencyScreenPage,
  '/views/emergency-homePage/homePage-full-screen/index.vue': EmergencyScreenPage,
  '/views/emergency-homePage/homePage-full-screen/index-yh.vue': EmergencyScreenPage,
  '/data/list': MenuDataListPage,
  '/menu-data-list': MenuDataListPage,
  '/menu_data_list': MenuDataListPage,
  '/menu-data-list/index.vue': MenuDataListPage,
  '/views/menu-data-list/index.vue': MenuDataListPage,
  '/menu-data-list/form-list/index.vue': MenuDataListPage,
  '/views/menu-data-list/form-list/index.vue': MenuDataListPage,
  '/menu-data-list/drawer-list/index.vue': MenuDataListPage,
  '/views/menu-data-list/drawer-list/index.vue': MenuDataListPage,
  '/patientList': PatientListPage,
  '/patient-list': PatientListPage,
  '/registrationDogInjection': DogInjectionPage,
  '/dogInjection': DogInjectionPage,
  '/registration-dog-injection': DogInjectionPage,
  '/registration/dog-injection': DogInjectionPage,
  '/menu-form-registration/registration-dog-injection/index.vue': DogInjectionPage,
  '/views/menu-form-registration/registration-dog-injection/index.vue': DogInjectionPage,
  '/registrationDogOutpatient': DogOutpatientPage,
  '/dogOutpatient': DogOutpatientPage,
  '/registration-dog-outpatient': DogOutpatientPage,
  '/registration/dog-outpatient': DogOutpatientPage,
  '/menu-form-registration/registration-dog-outpatient/index.vue': DogOutpatientPage,
  '/views/menu-form-registration/registration-dog-outpatient/index.vue': DogOutpatientPage,
  '/registrationGeneralPatients': GeneralPatientsPage,
  '/generalPatients': GeneralPatientsPage,
  '/registration-general-patients': GeneralPatientsPage,
  '/registration/general-patients': GeneralPatientsPage,
  '/menu-form-registration/registration-general-patients/index.vue': GeneralPatientsPage,
  '/views/menu-form-registration/registration-general-patients/index.vue': GeneralPatientsPage,
  '/registrationTriageFever': FeverRegistrationPage,
  '/feverPatients': FeverRegistrationPage,
  '/registration-triage-fever': FeverRegistrationPage,
  '/registration/triage-fever': FeverRegistrationPage,
  '/menu-form-registration/registration-triage-fever/index.vue': FeverRegistrationPage,
  '/views/menu-form-registration/registration-triage-fever/index.vue': FeverRegistrationPage,
  '/registrationTriageInfectious': InfectiousRegistrationPage,
  '/infectiousPatients': InfectiousRegistrationPage,
  '/registration-triage-infectious': InfectiousRegistrationPage,
  '/registration/triage-infectious': InfectiousRegistrationPage,
  '/menu-form-registration/registration-triage-infectious/index-Sympotom.vue': InfectiousRegistrationPage,
  '/views/menu-form-registration/registration-triage-infectious/index-Sympotom.vue': InfectiousRegistrationPage,
  '/pre-triage/injury': MassCasualtyEventsPage,
  '/preTriageInjury': MassCasualtyEventsPage,
  '/pre-triage-injury': MassCasualtyEventsPage,
  '/menu-pre-examination-triage/pre-triage-injury/index.vue': MassCasualtyEventsPage,
  '/views/menu-pre-examination-triage/pre-triage-injury/index.vue': MassCasualtyEventsPage,
  '/pre-triage/grade': TriageTimeoutRulesPage,
  '/preTriageGrade': TriageTimeoutRulesPage,
  '/pre-triage-grade': TriageTimeoutRulesPage,
  '/menu-pre-examination-triage/pre-triage-grade/index.vue': TriageTimeoutRulesPage,
  '/views/menu-pre-examination-triage/pre-triage-grade/index.vue': TriageTimeoutRulesPage,
  '/pre-triage/patients': PatientListPage,
  '/preTriagePatient': PatientListPage,
  '/pre-triage-patient': PatientListPage,
  '/menu-pre-examination-triage/pre-triage-patient/patient-list/index.vue': PatientListPage,
  '/views/menu-pre-examination-triage/pre-triage-patient/patient-list/index.vue': PatientListPage,
  '/pre-triage/greenway': GreenWayPatientsPage,
  '/preTriageGreenWay': GreenWayPatientsPage,
  '/pre-triage-greenway': GreenWayPatientsPage,
  '/menu-room-preTriage/preTriage-greenWay/index.vue': GreenWayPatientsPage,
  '/views/menu-room-preTriage/preTriage-greenWay/index.vue': GreenWayPatientsPage,
  '/src/views/menu-room-preTriage/preTriage-greenWay/index.vue': GreenWayPatientsPage,
  '/menu-room-preTriage/preTriage-reminder/index.vue': TriageTimeoutRemindersPage,
  '/views/menu-room-preTriage/preTriage-reminder/index.vue': TriageTimeoutRemindersPage,
  '/src/views/menu-room-preTriage/preTriage-reminder/index.vue': TriageTimeoutRemindersPage,
  '/menu-room-preTriage/preTriage-grade/index.vue': TriageTimeoutRulesPage,
  '/views/menu-room-preTriage/preTriage-grade/index.vue': TriageTimeoutRulesPage,
  '/src/views/menu-room-preTriage/preTriage-grade/index.vue': TriageTimeoutRulesPage,
  '/menu-room-preTriage/preTriage-injury/index.vue': MassCasualtyEventsPage,
  '/views/menu-room-preTriage/preTriage-injury/index.vue': MassCasualtyEventsPage,
  '/src/views/menu-room-preTriage/preTriage-injury/index.vue': MassCasualtyEventsPage,
  '/menu-room-preTriage/preTriage-patient-list/index.vue': PatientListPage,
  '/views/menu-room-preTriage/preTriage-patient-list/index.vue': PatientListPage,
  '/src/views/menu-room-preTriage/preTriage-patient-list/index.vue': PatientListPage,
  '/pre-triage/reminder': TriageTimeoutRemindersPage,
  '/preTriageReminder': TriageTimeoutRemindersPage,
  '/pre-triage-reminder': TriageTimeoutRemindersPage,
  '/menu-pre-examination-triage/pre-triage-reminder/index.vue': TriageTimeoutRemindersPage,
  '/views/menu-pre-examination-triage/pre-triage-reminder/index.vue': TriageTimeoutRemindersPage,
  '/pre-triage/equipment': EquipmentLeasePage,
  '/preTriageEquipment': EquipmentLeasePage,
  '/pre-triage-equipment': EquipmentLeasePage,
  '/menu-pre-examination-triage/pre-lease-record/index.vue': EquipmentLeasePage,
  '/views/menu-pre-examination-triage/pre-lease-record/index.vue': EquipmentLeasePage,
  '/basic-manage-dictionary': BasicManageDictionaryPage,
  '/basicManageDictionary': BasicManageDictionaryPage,
  '/basic/manage/dictionary': BasicManageDictionaryPage,
  '/menu-basic-manage/basic-manage-dictionary/index.vue': BasicManageDictionaryPage,
  '/views/menu-basic-manage/basic-manage-dictionary/index.vue': BasicManageDictionaryPage,
  '/src/views/menu-basic-manage/basic-manage-dictionary/index.vue': BasicManageDictionaryPage,
  '/gradeforms/braden-list': BradenListPage,
  '/gradeForms/braden-list': BradenListPage,
  '/gradeforms_braden_list': BradenListPage,
  '/views/gradeForms/braden-list/index.vue': BradenListPage,
  '/src/views/gradeForms/braden-list/index.vue': BradenListPage,
  '/gradeforms/rating-list': RatingListPage,
  '/gradeForms/rating-list': RatingListPage,
  '/gradeforms_rating_list': RatingListPage,
  '/views/gradeForms/rating-list/index.vue': RatingListPage,
  '/src/views/gradeForms/rating-list/index.vue': RatingListPage,
  '/gradeforms/sys-assess': SysAssessPage,
  '/gradeForms/sysAssess': SysAssessPage,
  '/gradeforms_sysassess': SysAssessPage,
  '/views/gradeForms/sysAssess/index.vue': SysAssessPage,
  '/src/views/gradeForms/sysAssess/index.vue': SysAssessPage,
  '/grabPatientList': GrabObservationRoomPage,
  '/grab-patient-list': GrabObservationRoomPage,
  '/menu-grab-observation-room/grab-patient-list/index.vue': GrabObservationRoomPage,
  '/views/menu-grab-observation-room/grab-patient-list/index.vue': GrabObservationRoomPage,
  '/src/views/menu-grab-observation-room/grab-patient-list/index.vue': GrabObservationRoomPage,
  '/quality/indicators': MenuQuotaQualityPage,
  '/menu-quota-quality': MenuQuotaQualityPage,
  '/views/menu-quota-quality/index.vue': MenuQuotaQualityPage,
  '/src/views/menu-quota-quality/index.vue': MenuQuotaQualityPage,
  '/menu-room-observation/observation-patient-card/index.vue': ObservationRoomPage,
  '/views/menu-room-observation/observation-patient-card/index.vue': ObservationRoomPage,
  '/src/views/menu-room-observation/observation-patient-card/index.vue': ObservationRoomPage,
  '/menu-room-observation/observation-patient-list/index.vue': ObservationRoomPage,
  '/views/menu-room-observation/observation-patient-list/index.vue': ObservationRoomPage,
  '/src/views/menu-room-observation/observation-patient-list/index.vue': ObservationRoomPage,
  '/menu-room-observation/observation-patient-wait/index.vue': ObservationRoomPage,
  '/views/menu-room-observation/observation-patient-wait/index.vue': ObservationRoomPage,
  '/src/views/menu-room-observation/observation-patient-wait/index.vue': ObservationRoomPage,
  '/consultationReg': ConsultationRegistrationPage,
  '/consultation-registration': ConsultationRegistrationPage,
  '/not-menu-consultation-reg/index.vue': ConsultationRegistrationPage,
  '/views/not-menu-consultation-reg/index.vue': ConsultationRegistrationPage,
  '/src/views/not-menu-consultation-reg/index.vue': ConsultationRegistrationPage,
  '/iframePrint': IframePrintPage,
  '/not-menu-iframe-print': IframePrintPage,
  '/not_menu_iframe_print': IframePrintPage,
  '/views/not-menu-iframe-print/index.vue': IframePrintPage,
  '/src/views/not-menu-iframe-print/index.vue': IframePrintPage
});
