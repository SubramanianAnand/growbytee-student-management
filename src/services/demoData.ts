const KEEP = ['gb:session']

/** Removes every saved demo record. Each service re-seeds itself from its JSON file the next time it is read. */
export function resetDemoData() {
    const keys = Object.keys(localStorage).filter(k => k.startsWith('gb:') && !KEEP.includes(k))
    keys.forEach(k => localStorage.removeItem(k))
}