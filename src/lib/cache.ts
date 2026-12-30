import "server-only";

type Entry<T> = { value: T; expiresAt: number };

/**
 * Bounded in-memory TTL cache with single-flight request deduplication.
 * Prevents thundering herds when many users hit the same read endpoint simultaneously.
 */
export function createTTLCache<T>(maxEntries = 300) {
  const store = new Map<string, Entry<T>>();
  const inflight = new Map<string, Promise<T>>();

  function prune() {
    const now = Date.now();
    for (const [k, v] of store) {
      if (v.expiresAt <= now) store.delete(k);
    }
    while (store.size > maxEntries) {
      const oldest = store.keys().next().value;
      if (oldest === undefined) break;
      store.delete(oldest);
    }
  }

  return {
    get(key: string): T | undefined {
      const hit = store.get(key);
      if (!hit) return undefined;
      if (hit.expiresAt <= Date.now()) {
        store.delete(key);
        return undefined;
      }
      // Refresh insertion order (LRU).
      store.delete(key);
      store.set(key, hit);
      return hit.value;
    },

    set(key: string, value: T, ttlMs: number) {
      if (store.size >= maxEntries) prune();
      store.set(key, { value, expiresAt: Date.now() + ttlMs });
    },

    async getOrLoad(key: string, ttlMs: number, loader: () => Promise<T>, shouldCache?: (v: T) => boolean): Promise<T> {
      const cached = this.get(key);
      if (cached !== undefined) return cached;

      const existing = inflight.get(key);
      if (existing) return existing;

      const promise = loader()
        .then((val) => {
          if (!shouldCache || shouldCache(val)) this.set(key, val, ttlMs);
          return val;
        })
        .finally(() => {
          inflight.delete(key);
        });
      inflight.set(key, promise);
      return promise;
    },
  };
}

/**
 * Lightweight FIFO semaphore to bound concurrent outbound requests (AI / code runner)
 * so bursts from 200+ users queue smoothly instead of causing cascading upstream 429s.
 */
export function createSemaphore(maxConcurrent: number) {
  let active = 0;
  const queue: (() => void)[] = [];

  return {
    async acquire(signal?: AbortSignal): Promise<() => void> {
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      if (active < maxConcurrent) {
        active++;
        return () => release();
      }
      await new Promise<void>((resolve, reject) => {
        const onAbort = () => {
          const idx = queue.indexOf(wake);
          if (idx >= 0) queue.splice(idx, 1);
          reject(new DOMException("Aborted", "AbortError"));
        };
        const wake = () => {
          signal?.removeEventListener("abort", onAbort);
          resolve();
        };
        signal?.addEventListener("abort", onAbort, { once: true });
        queue.push(wake);
      });
      active++;
      return () => release();
    },

    async run<T>(fn: () => Promise<T>, signal?: AbortSignal): Promise<T> {
      const done = await this.acquire(signal);
      try {
        return await fn();
      } finally {
        done();
      }
    },
  };

  function release() {
    active = Math.max(0, active - 1);
    const next = queue.shift();
    if (next) next();
  }
}
