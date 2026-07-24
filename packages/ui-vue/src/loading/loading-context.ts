import {inject, type InjectionKey} from 'vue';
import {
  LoadingStateMachine,
  type LoadingRequestOptions
} from './loading-machine';

export type EmisLoadingService = LoadingStateMachine;

export const EMIS_LOADING_KEY: InjectionKey<EmisLoadingService> = Symbol('emis-loading');
export const emisLoading = new LoadingStateMachine();

export function useEmisLoading() {
  return inject(EMIS_LOADING_KEY, emisLoading);
}

export function withEmisLoading<T>(task: Promise<T> | (() => Promise<T>), options?: LoadingRequestOptions) {
  return emisLoading.track(task, options);
}
