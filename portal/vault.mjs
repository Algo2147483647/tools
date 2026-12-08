// Same cryptographic suite as asset-dashboard/lib/client/vault.ts.
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const iterations = 600_000;
const format = 'tools-entry-vault';
const base64 = bytes => btoa(String.fromCharCode(...bytes));
function bytes(value, length) {
  if (typeof value !== 'string' || value.length > 4096) throw Error('Invalid encrypted entry.');
  let result;
  try { result = Uint8Array.from(atob(value), c => c.charCodeAt(0)); }
  catch { throw Error('Invalid encrypted entry.'); }
  if (base64(result) !== value || (length !== undefined && result.length !== length)) throw Error('Invalid encrypted entry.');
  return result;
}
const exact = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).sort().join() === [...keys].sort().join();
const header = (salt, iv) => ({ format, version: 1, kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations, salt }, cipher: { name: 'AES-GCM', iv, tagLength: 128 } });
function parse(text) {
  if (typeof text !== 'string' || text.length > 8192) throw Error('Invalid encrypted entry.');
  const v = JSON.parse(text);
  if (!exact(v, ['format', 'version', 'kdf', 'cipher', 'ciphertext']) || v.format !== format || v.version !== 1 ||
      !exact(v.kdf, ['name', 'hash', 'iterations', 'salt']) || v.kdf.name !== 'PBKDF2' || v.kdf.hash !== 'SHA-256' || v.kdf.iterations !== iterations ||
      !exact(v.cipher, ['name', 'iv', 'tagLength']) || v.cipher.name !== 'AES-GCM' || v.cipher.tagLength !== 128) throw Error('Invalid encrypted entry.');
  bytes(v.kdf.salt, 16); bytes(v.cipher.iv, 12);
  if (bytes(v.ciphertext).length < 17) throw Error('Invalid encrypted entry.');
  return v;
}
async function derive(password, salt) {
  if (!globalThis.crypto?.subtle) throw Error('Use HTTPS to unlock this page.');
  const raw = encoder.encode(password);
  try {
    if (!raw.length || raw.length > 1024) throw Error('Invalid password.');
    const material = await crypto.subtle.importKey('raw', raw, 'PBKDF2', false, ['deriveKey']);
    return await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', iterations, salt: bytes(salt, 16) }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  } finally { raw.fill(0); }
}
const parameters = h => ({ name: 'AES-GCM', iv: bytes(h.cipher.iv, 12), tagLength: 128, additionalData: encoder.encode(JSON.stringify(h)) });
function entry(value) {
  if (!exact(value, ['project', 'path']) || typeof value.project !== 'string' || !value.project.trim() || value.project.length > 100 ||
      typeof value.path !== 'string' || value.path.length > 1024 || /[\s\\]/.test(value.path)) throw Error('Invalid project entry.');
  // Authenticated entry files may target another published project or repository.
  if (!value.path.startsWith('./') && !value.path.startsWith('https://')) throw Error('Invalid project entry.');
  const url = new URL(value.path, 'https://entry.invalid/');
  if (url.protocol !== 'https:' || url.username || url.password) throw Error('Invalid project entry.');
  return value;
}
export async function sealEntry(password, target = { project: 'polity-atlas', path: './polity-atlas/' }) {
  if (Array.from(password).length < 12 || !password.trim()) throw Error('Use at least 12 characters.');
  const h = header(base64(crypto.getRandomValues(new Uint8Array(16))), base64(crypto.getRandomValues(new Uint8Array(12))));
  const key = await derive(password, h.kdf.salt);
  const plain = encoder.encode(JSON.stringify(entry(target)));
  try {
    const ciphertext = await crypto.subtle.encrypt(parameters(h), key, plain);
    return JSON.stringify({ ...h, ciphertext: base64(new Uint8Array(ciphertext)) }, null, 2);
  } finally { plain.fill(0); }
}
export async function openEntry(text, password) {
  const v = parse(text);
  const key = await derive(password, v.kdf.salt);
  let plain;
  try { plain = await crypto.subtle.decrypt(parameters(header(v.kdf.salt, v.cipher.iv)), key, bytes(v.ciphertext)); }
  catch { throw Error('Incorrect password or damaged entry.'); }
  try { return entry(JSON.parse(decoder.decode(plain))); }
  finally { new Uint8Array(plain).fill(0); }
}
