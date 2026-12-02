export function readPreference(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writePreference(key: string, value: string | null): boolean {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

export function parseStoredJson(value: string | null): unknown {
  try {
    return value === null ? null : JSON.parse(value)
  } catch {
    return null
  }
}

export function readStoredJson(key: string): unknown {
  return parseStoredJson(readPreference(key))
}

export function isLocalStorageEvent(event: StorageEvent): boolean {
  try {
    return event.storageArea === window.localStorage
  } catch {
    return false
  }
}
