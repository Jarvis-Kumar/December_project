// Lightweight circuit breaker + non-blocking write-behind helper for Firestore Admin operations.
// Prevents repetitive gRPC hangs/timeouts when credentials are unavailable or slow, while keeping full Firestore sync active.

let firestoreCooldownUntil = 0;
const COOLDOWN_MS = 60_000;

export function canUseFirestoreAdmin(): boolean {
  return Date.now() >= firestoreCooldownUntil;
}

export function markFirestoreAdminError(err?: any): void {
  const msg = String(err?.message || err || '');
  // On credential/permission/network unavailability, pause retries for 60s so requests never hang.
  if (
    msg.includes('Could not load the default credentials') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('UNAUTHENTICATED') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('DEADLINE_EXCEEDED') ||
    msg.includes('timeout') ||
    msg.length > 0
  ) {
    firestoreCooldownUntil = Date.now() + COOLDOWN_MS;
  }
}

export function markFirestoreAdminHealthy(): void {
  firestoreCooldownUntil = 0;
}

export function withFirestoreTimeout<T>(promise: Promise<T>, timeoutMs = 1500): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Firestore operation timeout')), timeoutMs);
    promise.then(
      (res) => {
        clearTimeout(timer);
        markFirestoreAdminHealthy();
        resolve(res);
      },
      (err) => {
        clearTimeout(timer);
        markFirestoreAdminError(err);
        reject(err);
      }
    );
  });
}

export function syncFirestoreAsync(task: () => Promise<unknown>): void {
  if (!canUseFirestoreAdmin()) return;
  queueMicrotask(() => {
    Promise.resolve()
      .then(task)
      .then(() => markFirestoreAdminHealthy())
      .catch((err) => markFirestoreAdminError(err));
  });
}
