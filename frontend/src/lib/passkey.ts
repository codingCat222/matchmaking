import { apiRequest } from './api-client';
import { StoredUser } from './auth';

const DEVICE_PASSKEY_KEY = 'uniconnect_device_passkey_id';

function base64UrlToBuffer(base64url: string): Uint8Array {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4);
  const base64 = (base64url + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let str = '';
  for (let i = 0; i < bytes.byteLength; i++) str += String.fromCharCode(bytes[i]);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function isPasskeySupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    Boolean(navigator.credentials?.create) &&
    Boolean(navigator.credentials?.get)
  );
}

export async function isPlatformBiometricAvailable(): Promise<boolean> {
  if (!isPasskeySupported()) return false;
  try {
    if (typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
    return true;
  } catch {
    return false;
  }
}

export function getDevicePasskeyId(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(DEVICE_PASSKEY_KEY);
}

export function saveDevicePasskeyId(credentialId: string) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(DEVICE_PASSKEY_KEY, credentialId);
}

export async function registerFaceIdPasskey(): Promise<{
  enabled: boolean;
  message: string;
  credentialId: string;
}> {
  if (!isPasskeySupported()) {
    throw new Error('Face ID / Touch ID is not supported on this browser.');
  }

  const platformAvailable = await isPlatformBiometricAvailable();
  if (!platformAvailable) {
    throw new Error(
      'This device does not have Face ID / Touch ID enabled in system settings. Use an App PIN instead.',
    );
  }

  const opts = await apiRequest<{
    challenge: string;
    user: { id: string; name: string; displayName: string };
    excludeCredentialIds: string[];
  }>('/auth/passkey/register-options', { method: 'POST' });

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge: base64UrlToBuffer(opts.challenge) as BufferSource,
      rp: {
        name: 'UniConnect',
        id: window.location.hostname,
      },
      user: {
        id: base64UrlToBuffer(opts.user.id) as BufferSource,
        name: opts.user.name,
        displayName: opts.user.displayName,
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' },
        { alg: -257, type: 'public-key' },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
      },
      timeout: 60000,
      excludeCredentials: (opts.excludeCredentialIds ?? []).map((id) => ({
        id: base64UrlToBuffer(id) as BufferSource,
        type: 'public-key' as const,
        transports: ['internal' as AuthenticatorTransport],
      })),
    },
  })) as PublicKeyCredential | null;

  if (!credential) {
    throw new Error('Face ID setup was cancelled.');
  }

  const attestation = credential.response as AuthenticatorAttestationResponse;
  const credentialId = bufferToBase64Url(credential.rawId);
  const publicKey = bufferToBase64Url(attestation.attestationObject);
  const clientDataJSON = bufferToBase64Url(attestation.clientDataJSON);

  const res = await apiRequest<{ enabled: boolean; message: string }>(
    '/auth/passkey/register-verify',
    {
      method: 'POST',
      body: JSON.stringify({
        credentialId,
        publicKey,
        clientDataJSON,
        deviceName: navigator.platform || 'Device Biometrics',
      }),
    },
  );

  saveDevicePasskeyId(credentialId);
  return { ...res, credentialId };
}

/**
 * Triggers ONLY this device's built-in Face ID / Touch ID (transports: ['internal'])
 * so the browser NEVER shows a cross-device QR code.
 * Used for WhatsApp-style App Lock unlock.
 */
export async function verifyLocalFaceId(credentialId?: string | null): Promise<boolean> {
  const idToUse = credentialId || getDevicePasskeyId();
  if (!isPasskeySupported() || !idToUse) {
    throw new Error('Face ID is not set up on this device yet.');
  }

  const challenge = new Uint8Array(32);
  window.crypto.getRandomValues(challenge);

  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge,
      rpId: window.location.hostname,
      userVerification: 'required',
      timeout: 60000,
      allowCredentials: [
        {
          id: base64UrlToBuffer(idToUse) as BufferSource,
          type: 'public-key',
          transports: ['internal'],
        },
      ],
    },
  })) as PublicKeyCredential | null;

  return Boolean(assertion);
}

export async function loginWithFaceIdPasskey(email?: string) {
  if (!isPasskeySupported()) {
    throw new Error('Face ID / Touch ID is not supported on this browser.');
  }

  const localDeviceId = getDevicePasskeyId();

  const opts = await apiRequest<{
    challenge: string;
    allowCredentialIds: string[];
  }>('/auth/passkey/login-options', {
    method: 'POST',
    skipAuth: true,
    body: JSON.stringify({ email: email?.trim() || undefined }),
  });

  // Combine server-known IDs with the local device credential ID.
  // Never call navigator.credentials.get with an empty allowCredentials list —
  // that is what makes Chrome show a cross-device QR code!
  const candidateIds = Array.from(
    new Set([...(opts.allowCredentialIds ?? []), ...(localDeviceId ? [localDeviceId] : [])]),
  );

  if (candidateIds.length === 0) {
    throw new Error(
      'Face ID is not activated on this device yet. Sign in with your email & password first, then turn on Face ID in Profile → App Lock.',
    );
  }

  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge: base64UrlToBuffer(opts.challenge) as BufferSource,
      rpId: window.location.hostname,
      userVerification: 'required',
      timeout: 60000,
      allowCredentials: candidateIds.map((id) => ({
        id: base64UrlToBuffer(id) as BufferSource,
        type: 'public-key' as const,
        transports: ['internal' as AuthenticatorTransport],
      })),
    },
  })) as PublicKeyCredential | null;

  if (!assertion) {
    throw new Error('Face ID sign-in was cancelled.');
  }

  const authResp = assertion.response as AuthenticatorAssertionResponse;
  const credentialId = bufferToBase64Url(assertion.rawId);
  const clientDataJSON = bufferToBase64Url(authResp.clientDataJSON);

  saveDevicePasskeyId(credentialId);

  return apiRequest<{
    accessToken: string;
    refreshToken: string;
    user: StoredUser;
  }>('/auth/passkey/login-verify', {
    method: 'POST',
    skipAuth: true,
    body: JSON.stringify({ credentialId, clientDataJSON }),
  });
}
