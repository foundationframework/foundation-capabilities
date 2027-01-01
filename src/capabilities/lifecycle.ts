// @ottili/foundation-capabilities — module "./capabilities/lifecycle"
//
// The resource bookkeeping of the capability surface.
//
// Every listener, observer and handle a capability-aware control registers belongs to that
// control. When the control leaves the screen its registrations must leave with it, or the
// browser keeps the whole subtree alive and the memory of a long session grows with every
// navigation. This module is the one place that owns that bookkeeping, so the web renderer,
// the React binding and the terminal renderer all release resources the same way.
//
// The live count is exported on purpose: a leak is invisible to a unit test that only looks at
// the rendered output, and visible at once to a counter that must return to zero.

/** A disposer removes one registration. */
export type CapabilityDisposer = () => void;

/** Something that can be disconnected, such as a MutationObserver or a ResizeObserver. */
export interface CapabilityObservable {
  disconnect(): void;
}

/** The registry of everything a mounted capability view has to release. */
export interface CapabilityLifecycle {
  /** Register a DOM listener; it is removed when the lifecycle is disposed. */
  listen(
    target: EventTarget,
    type: string,
    handler: EventListener,
    options?: AddEventListenerOptions | boolean,
  ): void;
  /** Register an observer; it is disconnected when the lifecycle is disposed. */
  observe(observer: CapabilityObservable): void;
  /** Register any other disposer, such as a timer or a subscription handle. */
  add(dispose: CapabilityDisposer): void;
  /** Release every registration. Calling it twice is safe. */
  dispose(): void;
  /** Whether the lifecycle has been disposed. */
  readonly disposed: boolean;
  /** How many registrations are still held. */
  readonly size: number;
}

let liveRegistrations = 0;

/**
 * The number of registrations held by every live lifecycle in this process.
 *
 * It must be zero after the last view is unmounted. A non-zero value after unmounting is a
 * leak, and the measurement suite fails on it.
 */
export function capabilityLifecycleLiveCount(): number {
  return liveRegistrations;
}

/** Create the registry of a mounted capability view. */
export function createCapabilityLifecycle(): CapabilityLifecycle {
  const disposers: CapabilityDisposer[] = [];
  let disposed = false;

  const track = (dispose: CapabilityDisposer): void => {
    if (disposed) {
      dispose();
      return;
    }
    disposers.push(dispose);
    liveRegistrations += 1;
  };

  return {
    listen(target, type, handler, options) {
      if (disposed) return;
      target.addEventListener(type, handler, options);
      track(() => {
        target.removeEventListener(type, handler, options);
      });
    },
    observe(observer) {
      if (disposed) {
        observer.disconnect();
        return;
      }
      track(() => {
        observer.disconnect();
      });
    },
    add(dispose) {
      track(dispose);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      while (disposers.length > 0) {
        const dispose = disposers.pop();
        if (!dispose) continue;
        liveRegistrations -= 1;
        try {
          dispose();
        } catch {
          // A failing disposer must not strand the ones behind it.
        }
      }
    },
    get disposed() {
      return disposed;
    },
    get size() {
      return disposers.length;
    },
  };
}
