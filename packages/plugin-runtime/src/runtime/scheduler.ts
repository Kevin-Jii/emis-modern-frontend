import type {
  RuntimeMaybePromise,
  RuntimeScheduledTask,
  RuntimeScheduler,
  RuntimeTaskLane
} from '@emis/plugin-contract';

type QueueItem<T = unknown> = {
  id: number;
  lane: RuntimeTaskLane;
  task: () => RuntimeMaybePromise<T>;
  cancelled: boolean;
  resolve(value: T): void;
  reject(error: unknown): void;
};

const LANES: readonly RuntimeTaskLane[] = ['sync', 'interaction', 'normal', 'idle'];

export class CooperativeRuntimeScheduler implements RuntimeScheduler {
  private readonly queues = new Map<RuntimeTaskLane, QueueItem[]>(LANES.map(lane => [lane, []]));
  private sequence = 0;
  private scheduled = false;
  private disposed = false;

  constructor(readonly timeSliceMs = 8) {}

  schedule<T>(lane: RuntimeTaskLane, task: () => RuntimeMaybePromise<T>): RuntimeScheduledTask<T> {
    if (this.disposed) throw new Error('Runtime scheduler 已销毁');
    let resolve!: (value: T) => void;
    let reject!: (error: unknown) => void;
    const done = new Promise<T>((accept, decline) => {
      resolve = accept;
      reject = decline;
    });
    const item: QueueItem<T> = {id: ++this.sequence, lane, task, cancelled: false, resolve, reject};
    this.queues.get(lane)!.push(item as QueueItem);
    if (lane === 'sync') void this.flush('sync');
    else this.requestFlush();
    return {
      id: item.id,
      lane,
      done,
      cancel: () => {
        item.cancelled = true;
        item.reject(new Error(`Runtime task ${item.id} 已取消`));
      }
    };
  }

  async flush(lane?: RuntimeTaskLane) {
    const startedAt = Date.now();
    const lanes = lane ? [lane] : LANES;
    for (const currentLane of lanes) {
      const queue = this.queues.get(currentLane)!;
      while (queue.length) {
        const item = queue.shift()!;
        if (!item.cancelled) {
          try {
            item.resolve(await item.task());
          } catch (error) {
            item.reject(error);
          }
        }
        if (!lane && currentLane !== 'sync' && Date.now() - startedAt >= this.timeSliceMs) {
          this.requestFlush();
          return;
        }
      }
    }
  }

  dispose() {
    this.disposed = true;
    for (const queue of this.queues.values()) {
      for (const item of queue.splice(0)) {
        item.cancelled = true;
        item.reject(new Error(`Runtime scheduler 已销毁，任务 ${item.id} 未执行`));
      }
    }
  }

  private requestFlush() {
    if (this.scheduled || this.disposed) return;
    this.scheduled = true;
    queueMicrotask(() => {
      this.scheduled = false;
      void this.flush();
    });
  }
}
