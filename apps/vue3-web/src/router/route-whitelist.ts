import type {AdminMenu} from '@emis/ui-vue';
import type {Component} from 'vue';
import PatientListPage from '../modules/patient-list/PatientListPage.vue';
import DogInjectionPage from '../modules/registration/DogInjectionPage.vue';
import DogOutpatientPage from '../modules/registration/DogOutpatientPage.vue';
import GeneralPatientsPage from '../modules/registration/GeneralPatientsPage.vue';
import FeverRegistrationPage from '../modules/registration/FeverRegistrationPage.vue';
import InfectiousRegistrationPage from '../modules/registration/InfectiousRegistrationPage.vue';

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
    if (!rawPath) return {status: 'missing-route', path: '/', title};

    const path = this.normalizePath(rawPath);
    const candidates = [
      path,
      menu.name ? this.normalizePath(menu.name) : '',
      menu.componentPath ? this.normalizePath(menu.componentPath) : '',
      menu.meta?.componentPath ? this.normalizePath(String(menu.meta.componentPath)) : '',
      menu.meta?.activeMenu ? this.normalizePath(String(menu.meta.activeMenu)) : ''
    ].filter(Boolean).map(candidate => this.routeKey(candidate));
    const matchedPath = candidates.find(candidate => this.entries.has(candidate));
    if (!matchedPath) return {status: 'missing-route', path, title};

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
  '/views/menu-form-registration/registration-triage-infectious/index-Sympotom.vue': InfectiousRegistrationPage
});
