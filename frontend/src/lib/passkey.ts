import { apiRequest } from './api-client';
import { StoredUser } from './auth';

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

export async function registerFaceIdPasskey(): Promise<{ enabled: boolean; message: string }> {
  if (!isPasskeySupported()) {
    throw new Error('Face ID / Passkeys are not supported on this browser.');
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

  return apiRequest<{ enabled: boolean; message: string }>('/auth/passkey/register-verify', {
    method: 'POST',
    body: JSON.stringify({
      credentialId,
      publicKey,
      clientDataJSON,
      deviceName: navigator.platform || 'Mobile Face ID',
    }),
  });
}

export async function loginWithFaceIdPasskey(email?: string) {
  if (!isPasskeySupported()) {
    throw new Error('Face ID / Passkeys are not supported on this browser.');
  }

  const opts = await apiRequest<{
    challenge: string;
    allowCredentialIds: string[];
  }>('/auth/passkey/login-options', {
    method: 'POST',
    skipAuth: true,
    body: JSON.stringify({ email: email?.trim() || undefined }),
  });

  const assertion = (await navigator.credentials.get({
    publicKey: {
      challenge: base64UrlToBuffer(opts.challenge) as BufferSource,
      rpId: window.location.hostname,
      userVerification: 'required',
      timeout: 60000,
      ...(opts.allowCredentialIds.length > 0
        ? {
            allowCredentials: opts.allowCredentialIds.map((id) => ({
              id: base64UrlToBuffer(id) as BufferSource,
              type: 'public-key' as const,
            })),
          }
        : {}),
    },
  })) as PublicKeyCredential | null;

  if (!assertion) {
    throw new Error('Face ID sign-in was cancelled.');
  }

  const authResp = assertion.response as AuthenticatorAssertionResponse;
  const credentialId = bufferToBase64Url(assertion.rawId);
  const clientDataJSON = bufferToBase64Url(authResp.clientDataJSON);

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
