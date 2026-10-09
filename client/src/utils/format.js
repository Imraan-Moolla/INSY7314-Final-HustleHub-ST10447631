const currency = new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR' })

export function formatPrice(amount) {
  const value = Number(amount)
  return Number.isFinite(value) ? currency.format(value) : '-'
}

export function formatDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })
}

// "2026-10" becomes "Oct 2026"
export function formatMonth(value) {
  const [year, month] = String(value).split('-').map(Number)
  if (!year || !month) return String(value)
  return new Date(year, month - 1, 1).toLocaleDateString('en-ZA', { month: 'short', year: 'numeric' })
}

// Mocks use "id"; MongoDB documents may come back with "_id"
export const getId = (item) => item?.id ?? item?._id

// A field may hold just an ID, or a full populated object; this returns the ID either way
export const refId = (value) => (value && typeof value === 'object' ? getId(value) : value)

// Names and titles can arrive flat (mocks) or inside populated objects (real API)
export function freelancerNameOf(item) {
  return item?.freelancerName ?? item?.freelancer?.fullName ?? 'Freelancer'
}

export function clientNameOf(item) {
  return item?.clientName ?? item?.client?.fullName ?? 'Client'
}

export function gigTitleOf(booking) {
  return booking?.gigTitle ?? booking?.gig?.title ?? 'Gig'
}

// "design" becomes "Design" for display; the stored value stays lowercase
export function categoryLabel(value) {
  const text = String(value ?? '')
  return text.charAt(0).toUpperCase() + text.slice(1)
}