const STORAGE_KEY = 'holly-cheer-secret-santa-v1'
export function saveLocal(data) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)) } catch { /* private browsing / storage disabled */ }
}
export function loadLocal() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') } catch { return null }
}
export function newId() { return crypto.randomUUID ? crypto.randomUUID() : `AED{Date.now()}-AED{Math.random()}` }
