import {
  h,
  render,
  type App,
  type Directive,
  type Plugin
} from 'vue';
import EmisLoadingHost from './EmisLoadingHost.vue';
import EmisLoadingOverlay from './EmisLoadingOverlay.vue';
import EmisLoadingVisual from './EmisLoadingVisual.vue';
import {
  LoadingStateMachine,
  type LoadingAnimation,
  type LoadingHandle,
  type LoadingMachineOptions
} from './loading-machine';
import {
  EMIS_LOADING_KEY,
  emisLoading,
  type EmisLoadingService
} from './loading-context';

export {
  EMIS_LOADING_KEY,
  emisLoading,
  useEmisLoading,
  withEmisLoading
} from './loading-context';
export type {EmisLoadingService} from './loading-context';

export interface EmisLoadingDirectiveOptions {
  active: boolean;
  message?: string;
  description?: string;
  animation?: LoadingAnimation;
  delayMs?: number;
  minVisibleMs?: number;
}

export type EmisLoadingDirectiveValue = boolean | EmisLoadingDirectiveOptions;

export type EmisLoadingPluginInstance = Plugin & {
  service: EmisLoadingService;
};

interface DirectiveRuntime {
  container: HTMLDivElement;
  handle?: LoadingHandle;
  scope: string;
  restorePosition?: string;
}

const directiveRuntimes = new WeakMap<HTMLElement, DirectiveRuntime>();
let directiveSequence = 0;

function directiveOptions(value: EmisLoadingDirectiveValue | undefined): EmisLoadingDirectiveOptions {
  if (typeof value === 'boolean') return {active: value};
  return value || {active: false};
}

function syncDirective(el: HTMLElement, value: EmisLoadingDirectiveValue | undefined, service: EmisLoadingService) {
  const runtime = directiveRuntimes.get(el);
  if (!runtime) return;
  const options = directiveOptions(value);
  if (options.active && !runtime.handle) {
    runtime.handle = service.start({
      ...options,
      mode: 'local',
      scope: runtime.scope
    });
  } else if (!options.active && runtime.handle) {
    runtime.handle.stop();
    runtime.handle = undefined;
  } else if (options.active && runtime.handle) {
    runtime.handle.update(options);
  }
}

function createLoadingDirective(service: EmisLoadingService): Directive<HTMLElement, EmisLoadingDirectiveValue> {
  return {
    mounted(el, binding) {
      const container = document.createElement('div');
      const scope = `directive-${++directiveSequence}`;
      const position = window.getComputedStyle(el).position;
      const runtime: DirectiveRuntime = {container, scope};
      if (position === 'static') {
        runtime.restorePosition = el.style.position;
        el.style.position = 'relative';
      }
      container.setAttribute('data-emis-loading-scope', scope);
      el.appendChild(container);
      directiveRuntimes.set(el, runtime);
      render(h(EmisLoadingOverlay, {mode: 'local', scope, service}), container);
      syncDirective(el, binding.value, service);
    },
    updated(el, binding) {
      syncDirective(el, binding.value, service);
    },
    unmounted(el) {
      const runtime = directiveRuntimes.get(el);
      if (!runtime) return;
      runtime.handle?.stop();
      service.reset(runtime.scope);
      render(null, runtime.container);
      runtime.container.remove();
      if (runtime.restorePosition !== undefined) el.style.position = runtime.restorePosition;
      directiveRuntimes.delete(el);
    }
  };
}

function installLoading(app: App, service: EmisLoadingService) {
  app.provide(EMIS_LOADING_KEY, service);
  app.component('EmisLoadingHost', EmisLoadingHost);
  app.component('EmisLoadingOverlay', EmisLoadingOverlay);
  app.component('EmisLoadingVisual', EmisLoadingVisual);
  app.directive('emis-loading', createLoadingDirective(service));
  app.config.globalProperties.$emisLoading = service;
}

export function createEmisLoadingPlugin(options: LoadingMachineOptions = {}): EmisLoadingPluginInstance {
  const service = new LoadingStateMachine(options);
  return {
    service,
    install(app: App) {
      installLoading(app, service);
    }
  };
}

export const EmisLoadingPlugin: EmisLoadingPluginInstance = {
  service: emisLoading,
  install(app: App) {
    installLoading(app, emisLoading);
  }
};

declare module 'vue' {
  interface ComponentCustomProperties {
    $emisLoading: EmisLoadingService;
  }
}
