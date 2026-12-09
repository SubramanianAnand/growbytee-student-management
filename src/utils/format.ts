export const inr = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)
export const fmtDate = (d: string) => d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
/** Today as YYYY-MM-DD in the user's LOCAL time (toISOString would give UTC, which is yesterday in India before 5:30 am) */
export const today = () => new Date().toLocaleDateString('en-CA')