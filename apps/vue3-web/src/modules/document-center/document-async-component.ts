import {defineAsyncComponent, type AsyncComponentLoader, type Component} from 'vue';

const TRANSIENT_ASYNC_IMPORT_ERROR = new RegExp(
  'Failed to fetch dynamically imported module|Importing a module script failed'
  + '|error loading dynamically imported module|^Load failed(?:$|:)',
  'i'
);

export function shouldRetryDocumentComponentLoad(error: unknown, attempts: number): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return attempts <= 2 && TRANSIENT_ASYNC_IMPORT_ERROR.test(message);
}

export function defineDocumentAsyncComponent<T extends Component>(loader: AsyncComponentLoader<T>): T {
  return defineAsyncComponent<T>({
    loader,
    onError(error, retry, fail, attempts) {
      if (!shouldRetryDocumentComponentLoad(error, attempts)) {
        fail();
        return;
      }
      globalThis.setTimeout(retry, attempts * 250);
    }
  });
}
