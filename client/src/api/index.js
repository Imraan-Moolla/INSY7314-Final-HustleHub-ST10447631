import { apiRequest } from './client'
import { mockRequest } from './mocks'

const USE_MOCKS = import.meta.env.VITE_USE_MOCKS === 'true'
const request = USE_MOCKS ? mockRequest : apiRequest

export const api = {
  // Auth
  register: (data) => request('/auth/register', { method: 'POST', body: data, auth: false }),
  login: (data) => request('/auth/login', { method: 'POST', body: data, auth: false }),
  me: () => request('/auth/me'),

  // Gigs
  listGigs: (page = 1, limit = 10) => request(`/gigs?page=${page}&limit=${limit}`),
  getGig: (id) => request(`/gigs/${encodeURIComponent(id)}`),
  myGigs: () => request('/gigs/mine'),
  createGig: (data) => request('/gigs', { method: 'POST', body: data }),
  updateGig: (id, data) => request(`/gigs/${encodeURIComponent(id)}`, { method: 'PUT', body: data }),
  deleteGig: (id) => request(`/gigs/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Bookings
  createBooking: (data) => request('/bookings', { method: 'POST', body: data }),
  myBookings: () => request('/bookings/mine'),
  receivedBookings: () => request('/bookings/received'),

  // Transactions & income
  myTransactions: () => request('/transactions/mine'),
  incomeSummary: () => request('/income/summary'),
}

export { ApiError } from './client'