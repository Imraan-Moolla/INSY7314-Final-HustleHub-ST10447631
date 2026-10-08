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

// Mocks use "id"; MongoDB documents may come back with "_id"
export const getId = (item) => item?.id ?? item?._id

// Mocks send freelancerName; the real API may send a populated freelancer object
export function freelancerNameOf(item) {
  return item?.freelancerName ?? item?.freelancer?.fullName ?? 'Freelancer'
}