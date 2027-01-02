export interface AppLockConfig {
  enabled: boolean;
  pinHash: string | null;
  faceIdEnabled: boolean;
  credentialId: string | null;
}

const DEFAULT_CONFIG: AppLockConfig = {
  enabled: false,
  pinHash: null,
  faceIdEnabled: false,
  credentialId: null,
};

function configKey(userId: string) {
  return `uniconnect_app_lock_${userId}`;
}

function unlockedKey(userId: string) {
  return `uniconnect_app_unlocked_${userId}`;
}

export async function hashAppPin(pin: string): Promise<string> {
  const salted = `uniconnect-pin-v1:${pin}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const data = new TextEncoder().encode(salted);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash for non-HTTPS local LAN testing
  let h = 2166136261;
  for (let i = 0; i < salted.length; i++) {
    h ^= salted.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fb-${(h >>> 0).toString(16)}`;
}

export function getAppLockConfig(userId: string): AppLockConfig {
  if (typeof window === 'undefined' || !userId) return { ...DEFAULT_CONFIG };
  try {
    const raw = localStorage.getItem(configKey(userId));
    if (!raw) return { ...DEFAULT_CONFIG };
    const parsed = JSON.parse(raw);
    return {
      enabled: Boolean(parsed.enabled),
      pinHash: typeof parsed.pinHash === 'string' ? parsed.pinHash : null,
      faceIdEnabled: Boolean(parsed.faceIdEnabled),
      credentialId: typeof parsed.credentialId === 'string' ? parsed.credentialId : null,
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveAppLockConfig(userId: string, config: AppLockConfig) {
  if (typeof window === 'undefined' || !userId) return;
  localStorage.setItem(configKey(userId), JSON.stringify(config));
  window.dispatchEvent(new CustomEvent('uniconnect-app-lock-updated', { detail: config }));
}

export function isAppUnlockedForSession(userId: string): boolean {
  if (typeof window === 'undefined' || !userId) return true;
  return sessionStorage.getItem(unlockedKey(userId)) === '1';
}

export function markAppUnlocked(userId: string) {
  if (typeof window === 'undefined' || !userId) return;
  sessionStorage.setItem(unlockedKey(userId), '1');
}

export function lockAppNow(userId: string) {
  if (typeof window === 'undefined' || !userId) return;
  sessionStorage.removeItem(unlockedKey(userId));
  window.dispatchEvent(new Event('uniconnect-lock-app'));
}

export async function verifyAppPin(userId: string, pin: string): Promise<boolean> {
  const cfg = getAppLockConfig(userId);
  if (!cfg.pinHash) return false;
  const hashed = await hashAppPin(pin);
  return hashed === cfg.pinHash;
}
