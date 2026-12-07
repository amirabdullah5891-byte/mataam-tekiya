/**
 * أداة التحقق بالبصمة (Biometric Authentication)
 * تستخدم Web Authn API / PublicKeyCredential
 * متوافق مع: Touch ID (iPhone), Face ID (iPhone), Fingerprint (Android)
 */

// فحص دعم البصمة في المتصفح
export function isBiometricSupported(): boolean {
  if (typeof window === 'undefined') return false
  return !!window.PublicKeyCredential
}

// فحص إذا كان الجهاز يدعم البصمة
export async function isBiometricAvailable(): Promise<boolean> {
  if (!isBiometricSupported()) return false
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
  } catch {
    return false
  }
}

// تسجيل البصمة للزبون
export async function registerBiometric(customerId: string): Promise<{ success: boolean; credentialId?: string; error?: string }> {
  if (!isBiometricSupported()) {
    return { success: false, error: 'جهازك لا يدعم البصمة' }
  }

  try {
    const challenge = new Uint8Array(32)
    crypto.getRandomValues(challenge)

    const userId = new Uint8Array(16)
    crypto.getRandomValues(userId)

    const credential = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: 'مطعم التكية',
          id: window.location.hostname,
        },
        user: {
          id: userId,
          name: `customer_${customerId}`,
          displayName: 'زبون مطعم التكية',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },   // ES256
          { type: 'public-key', alg: -257 }, // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
        },
        timeout: 60000,
        attestation: 'none',
      },
    }) as PublicKeyCredential | null

    if (!credential) {
      return { success: false, error: 'فشل في تسجيل البصمة' }
    }

    // تحويل credentialId إلى base64 للتخزين
    const credentialId = btoa(String.fromCharCode(...new Uint8Array(credential.rawId)))

    return { success: true, credentialId }
  } catch (error: any) {
    if (error.name === 'NotAllowedError') {
      return { success: false, error: 'تم إلغاء العملية' }
    }
    return { success: false, error: error.message || 'فشل في تسجيل البصمة' }
  }
}

// التحقق بالبصمة
export async function verifyBiometric(credentialId?: string): Promise<{ success: boolean; error?: string }> {
  if (!isBiometricSupported()) {
    return { success: false, error: 'جهازك لا يدعم البصمة' }
  }

  try {
    const challenge = new Uint8Array(32)
    crypto.getRandomValues(challenge)

    const allowCredentials: any[] = []
    if (credentialId) {
      const idBytes = Uint8Array.from(atob(credentialId), c => c.charCodeAt(0))
      allowCredentials.push({
        type: 'public-key',
        id: idBytes,
        transports: ['internal'],
      })
    }

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: allowCredentials.length > 0 ? allowCredentials : undefined,
        userVerification: 'required',
        timeout: 60000,
      },
    }) as PublicKeyCredential | null

    if (!assertion) {
      return { success: false, error: 'فشل في التحقق' }
    }

    return { success: true }
  } catch (error: any) {
    if (error.name === 'NotAllowedError') {
      return { success: false, error: 'تم إلغاء العملية' }
    }
    return { success: false, error: error.message || 'فشل في التحقق' }
  }
}
