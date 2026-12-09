import type { ID } from '../types'

const delay = <T,>(v: T, ms = 250) => new Promise<T>(r => setTimeout(() => r(v), ms))

/** Generic localStorage-backed CRUD. Seeds from JSON on first load; later edits persist. */
export function createService<T extends { id: ID }>(key: string, seed: T[], prefix: string) {
  const k = `gb:${key}`

  const read = (): T[] => {
    try {
      const raw = localStorage.getItem(k)
      if (raw) return JSON.parse(raw)
    } catch { /* corrupt data: fall through and re-seed */ }
    localStorage.setItem(k, JSON.stringify(seed))
    return seed
  }
  const write = (d: T[]) => localStorage.setItem(k, JSON.stringify(d))

  // Highest existing number + 1, so deleting a record can never cause a duplicate ID
  const nextId = (all: T[]) => {
    const max = all.reduce((m, x) => Math.max(m, parseInt(x.id.slice(prefix.length), 10) || 0), 0)
    return `${prefix}${String(max + 1).padStart(4, '0')}`
  }

  return {
    getAll: () => delay(read()),
    getById: (id: ID) => delay(read().find(x => x.id === id)),
    create: async (item: Omit<T, 'id'> & { id?: ID }) => {
      const all = read()
      const rec = { ...item, id: item.id ?? nextId(all) } as T
      write([rec, ...all])
      return delay(rec)
    },
    update: async (id: ID, patch: Partial<T>) => {
      const all = read().map(x => (x.id === id ? { ...x, ...patch } : x))
      write(all)
      return delay(all.find(x => x.id === id))
    },
    delete: async (id: ID) => {
      write(read().filter(x => x.id !== id))
      return delay(true)
    },
    reset: () => localStorage.removeItem(k),
    mutate: async (fn: (all: T[]) => T[]) => {
      write(fn(read()))
      return delay(true)
    },
  }
}