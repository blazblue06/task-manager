import { EncryptedBlob, DecryptedUserData, SessionKeys } from './types'

// Helpers for Hex <-> ArrayBuffer
const buf2hex = (buffer: ArrayBuffer) =>
    [...new Uint8Array(buffer)].map(x => x.toString(16).padStart(2, '0')).join('')

const hex2buf = (hexString: string) =>
    new Uint8Array(hexString.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)))

// 1. Generate a random salt
export const generateSalt = () => buf2hex(window.crypto.getRandomValues(new Uint8Array(16)))

// 2. Derive Session Keys (Encryption + HMAC) from password
export async function deriveKeys(password: string, saltHex: string): Promise<SessionKeys> {
    const enc = new TextEncoder()
    const keyMaterial = await window.crypto.subtle.importKey(
        'raw',
        enc.encode(password),
        'PBKDF2',
        false,
        ['deriveKey']
    )

    // Derive AES-256 Key
    const encKey = await window.crypto.subtle.deriveKey(
        {
            name: 'PBKDF2',
            salt: hex2buf(saltHex),
            iterations: 100000,
            hash: 'SHA-256',
        },
        keyMaterial,
        { name: 'AES-CBC', length: 256 },
        false, // Not extractable (Secure)
        ['encrypt', 'decrypt']
    )

    // Derive HMAC Key (using modified salt for domain separation)
    // We append '01' to salt so this key is mathematically different from the encryption key
    const hmacKey = await window.crypto.subtle.deriveKey(
        {
            name: 'PBKDF2',
            salt: hex2buf(saltHex + '01'),
            iterations: 100000,
            hash: 'SHA-256',
        },
        keyMaterial,
        { name: 'HMAC', hash: 'SHA-256', length: 256 },
        false,
        ['sign', 'verify']
    )

    return { encKey, hmacKey }
}

// 3. Hash password for storage (Verification only)
export async function hashPassword(password: string, saltHex: string): Promise<string> {
    const enc = new TextEncoder()
    const keyMaterial = await window.crypto.subtle.importKey(
        'raw',
        enc.encode(password),
        'PBKDF2',
        false,
        ['deriveBits'] // Use deriveBits to avoid export restrictions
    )

    const hashBits = await window.crypto.subtle.deriveBits(
        {
            name: 'PBKDF2',
            salt: hex2buf(saltHex),
            iterations: 100000,
            hash: 'SHA-256',
        },
        keyMaterial,
        256
    )

    return buf2hex(hashBits)
}

// 4. Encrypt Data (AES-CBC + HMAC)
export async function encryptData(data: DecryptedUserData, keys: SessionKeys): Promise<EncryptedBlob> {
    const enc = new TextEncoder()
    const encodedData = enc.encode(JSON.stringify(data))
    const iv = window.crypto.getRandomValues(new Uint8Array(16))

    const ciphertext = await window.crypto.subtle.encrypt(
        { name: 'AES-CBC', iv },
        keys.encKey,
        encodedData
    )

    // Sign the IV + Ciphertext
    const payloadToSign = new Uint8Array(iv.byteLength + ciphertext.byteLength)
    payloadToSign.set(iv, 0)
    payloadToSign.set(new Uint8Array(ciphertext), iv.byteLength)

    const signature = await window.crypto.subtle.sign(
        'HMAC',
        keys.hmacKey,
        payloadToSign
    )

    return {
        iv: buf2hex(iv.buffer),
        content: buf2hex(ciphertext),
        signature: buf2hex(signature),
    }
}

// 5. Decrypt Data
export async function decryptData(blob: EncryptedBlob, keys: SessionKeys): Promise<DecryptedUserData | null> {
    try {
        const iv = hex2buf(blob.iv)
        const ciphertext = hex2buf(blob.content)
        const signature = hex2buf(blob.signature)

        // Verify Signature first
        const payloadToVerify = new Uint8Array(iv.byteLength + ciphertext.byteLength)
        payloadToVerify.set(iv, 0)
        payloadToVerify.set(ciphertext, iv.byteLength)

        const isValid = await window.crypto.subtle.verify(
            'HMAC',
            keys.hmacKey,
            signature,
            payloadToVerify
        )

        if (!isValid) throw new Error('HMAC verification failed')

        // Decrypt
        const decryptedBuffer = await window.crypto.subtle.decrypt(
            { name: 'AES-CBC', iv },
            keys.encKey,
            ciphertext
        )

        const dec = new TextDecoder()
        return JSON.parse(dec.decode(decryptedBuffer))
    } catch (e) {
        console.error('Decryption failed', e)
        return null
    }
}

// 6. Safe Decrypt Data - returns fallback on failure instead of null
export async function safeDecryptData(
    blob: EncryptedBlob | null,
    keys: SessionKeys,
    fallback: DecryptedUserData = { tasks: [], categories: [] }
): Promise<DecryptedUserData> {
    if (!blob) {
        return fallback
    }

    try {
        const result = await decryptData(blob, keys)
        return result ?? fallback
    } catch (error) {
        console.error('Safe decryption failed, returning fallback data:', error)
        return fallback
    }
}
