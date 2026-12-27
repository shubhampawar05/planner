/** Everything derived from the pairing code. The server only ever sees `space`, `token` and ciphertext. */
export interface Keys { space: string; token: string; enc: CryptoKey; mac: CryptoKey }

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ' // Crockford base32: no I, L, O or U
const text = new TextEncoder()

export const toB64 = (bytes: Uint8Array): string => {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}
export const fromB64 = (s: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))

export function newCode(): string {
  const chars = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => ALPHABET[b & 31])
  return formatCode(chars.join(''))
}

export const formatCode = (code: string): string => normaliseCode(code).replace(/(.{4})(?=.)/g, '$1-')

/** Accepts lower case, spaces, and the letters people mix up with digits. */
export const normaliseCode = (code: string): string =>
  code.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '')

export const isCode = (code: string): boolean => /^[0-9A-HJKMNP-TV-Z]{32}$/.test(normaliseCode(code))

export async function deriveKeys(code: string): Promise<Keys> {
  if (!globalThis.crypto?.subtle) throw new Error('Sync needs a secure (https) address.')
  const root = await crypto.subtle.importKey('raw', text.encode(normaliseCode(code)), 'HKDF', false, ['deriveBits'])
  const bits = async (info: string) =>
    new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: text.encode('life-planner'), info: text.encode(info) }, root, 256))
  return {
    space: toB64(await bits('space')),
    token: toB64(await bits('token')),
    enc: await crypto.subtle.importKey('raw', await bits('encrypt'), 'AES-GCM', false, ['encrypt', 'decrypt']),
    mac: await crypto.subtle.importKey('raw', await bits('names'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']),
  }
}

/** A stable name for a record that reveals nothing about it. */
export const recordKey = async (k: Keys, table: string, id: string): Promise<string> =>
  toB64(new Uint8Array(await crypto.subtle.sign('HMAC', k.mac, text.encode(`${table}:${id}`))))

/** `key` and `updatedAt` are authenticated, so the server cannot swap or re-date records. */
const bind = (key: string, updatedAt: number) => text.encode(`${key}|${updatedAt}`)

export async function seal(k: Keys, key: string, updatedAt: number, value: unknown): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const box = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: bind(key, updatedAt) }, k.enc, text.encode(JSON.stringify(value))),
  )
  const out = new Uint8Array(12 + box.length)
  out.set(iv)
  out.set(box, 12)
  return toB64(out)
}

export async function open(k: Keys, key: string, updatedAt: number, body: string): Promise<unknown> {
  const raw = fromB64(body)
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12), additionalData: bind(key, updatedAt) }, k.enc, raw.slice(12))
  return JSON.parse(new TextDecoder().decode(plain))
}
