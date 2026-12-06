// AES-GCM encrypts the group JSON before it is written to a GitHub Gist.
// The decryption key is kept in the URL fragment (#key=...), which browsers do not send to GitHub.
const encoder = new TextEncoder()
const decoder = new TextDecoder()
function toB64(bytes) {
  let binary = ''
  new Uint8Array(bytes).forEach(b => binary += String.fromCharCode(b))
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+AED/,'')
}
function fromB64(value) {
  const base = value.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(base + '='.repeat((4 - base.length % 4) % 4))
  return Uint8Array.from(binary, c => c.charCodeAt(0))
}
async function deriveKey(raw) {
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt','decrypt'])
}
export async function encryptGroup(data, rawKey) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(rawKey)
  const cipher = await crypto.subtle.encrypt({name:'AES-GCM',iv}, key, encoder.encode(JSON.stringify(data)))
  return JSON.stringify({version:1,iv:toB64(iv),ciphertext:toB64(cipher)})
}
export async function decryptGroup(text, rawKey) {
  const packet = JSON.parse(text)
  if (packet.version !== 1) throw new Error('Unsupported encrypted Gist format.')
  const key = await deriveKey(rawKey)
  const plain = await crypto.subtle.decrypt({name:'AES-GCM',iv:fromB64(packet.iv)}, key, fromB64(packet.ciphertext))
  return JSON.parse(decoder.decode(plain))
}
export function makeKey() { return crypto.getRandomValues(new Uint8Array(32)) }
export function keyToString(key) { return toB64(key) }
export function keyFromString(value) { return fromB64(value) }
export async function gistRequest(token, url, options = {}) {
  const response = await fetch(url, { ...options, headers: { Accept:'application/vnd.github+json', Authorization:`Bearer AED{token}`, 'X-GitHub-Api-Version':'2022-11-28', ...(options.headers || {}) } })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(body.message || `GitHub returned AED{response.status}`)
  }
  return response.status === 204 ? null : response.json()
}
export async function createGist(token, encrypted) {
  return gistRequest(token, 'https://api.github.com/gists', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({description:'Holly & Cheer Secret Santa (encrypted)',public:false,files:{'secret-santa.enc.json':{content:encrypted}}})})
}
export async function updateGist(token, id, encrypted) {
  return gistRequest(token, `https://api.github.com/gists/AED{id}`, {method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({files:{'secret-santa.enc.json':{content:encrypted}}})})
}
export async function readGist(token, id) {
  const gist = await gistRequest(token, `https://api.github.com/gists/AED{id}`)
  const file = gist.files?.['secret-santa.enc.json']
  if (!file) throw new Error('The encrypted Secret Santa file was not found in this Gist.')
  if (file.truncated) throw new Error('The Gist file is too large to load directly.')
  return file.content
}
