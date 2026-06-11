const ENTRIES_KEY = 'revenue_entries'
const SETTINGS_KEY = 'revenue_settings'

export function getEntries() {
  const raw = localStorage.getItem(ENTRIES_KEY)
  return raw ? JSON.parse(raw) : []
}

export function saveEntry(entry) {
  const entries = getEntries()
  const idx = entries.findIndex(e => e.id === entry.id)
  if (idx >= 0) {
    entries[idx] = entry
  } else {
    entries.push(entry)
  }
  localStorage.setItem(ENTRIES_KEY, JSON.stringify(entries))
}

export function getSettings() {
  const raw = localStorage.getItem(SETTINGS_KEY)
  return raw ? JSON.parse(raw) : {
    annualTarget: 600000,
    clinicalPct: 80,
    academicPct: 10,
    otherPct: 10,
  }
}

export function saveSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
}

export function importEntries(newEntries) {
  const existing = getEntries()
  const existingIds = new Set(existing.map(e => e.id))
  const toAdd = newEntries.filter(e => !existingIds.has(e.id))
  localStorage.setItem(ENTRIES_KEY, JSON.stringify([...existing, ...toAdd]))
  return toAdd.length
}
