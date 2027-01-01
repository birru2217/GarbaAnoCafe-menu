/**
 * Base64URL <-> ArrayBuffer helpers for browser WebAuthn Passkey APIs.
 */
export function base64urlToBuffer(base64url) {
  const padded = String(base64url)
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(String(base64url).length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function bufferToBase64url(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

/**
 * Builds WebAuthn publicKey options locked strictly to the local device's
 * platform sensor (skipping slow Bluetooth/hybrid/cloud passkey discovery).
 */
export function buildPlatformGetOptions(challengeData, hostname) {
  return {
    challenge: base64urlToBuffer(challengeData.challenge),
    rpId: hostname,
    allowCredentials: (challengeData.allowCredentials || []).map((c) => ({
      id: base64urlToBuffer(c.id),
      type: 'public-key',
      transports: ['internal'],
    })),
    hints: ['client-device'],
    userVerification: 'required',
    timeout: 60000,
  };
}

export const PASSKEY_CREDENTIAL_KEY = 'garba_passkey_id';
export const NEXT_BIO_CHALLENGE_KEY = 'garba_next_bio_challenge';

export function getCachedBioChallenge() {
  try {
    const raw = localStorage.getItem(NEXT_BIO_CHALLENGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.challenge || !parsed?.expiresAt || Date.now() >= parsed.expiresAt) {
      localStorage.removeItem(NEXT_BIO_CHALLENGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setCachedBioChallenge(data) {
  try {
    if (data && data.challenge) {
      localStorage.setItem(NEXT_BIO_CHALLENGE_KEY, JSON.stringify(data));
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearCachedBioChallenge() {
  try {
    localStorage.removeItem(NEXT_BIO_CHALLENGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
