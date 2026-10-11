import { apiRequest } from './client'

// Every call goes to the real HustleHub+ API (see client.js for the
// token, error handling and base URL).
export const api = {
  // Auth
  register: (data) => apiRequest('/auth/register', { method: 'POST', body: data, auth: false }),
  login: (data) => apiRequest('/auth/login', { method: 'POST', body: data, auth: false }),
  me: () => apiRequest('/auth/me'),

  // Gigs
  listGigs: (page = 1, limit = 10) => apiRequest(`/gigs?page=${page}&limit=${limit}`),
  getGig: (id) => apiRequest(`/gigs/${encodeURIComponent(id)}`),
  myGigs: () => apiRequest('/gigs/mine'),
  createGig: (data) => apiRequest('/gigs', { method: 'POST', body: data }),
  updateGig: (id, data) => apiRequest(`/gigs/${encodeURIComponent(id)}`, { method: 'PUT', body: data }),
  deleteGig: (id) => apiRequest(`/gigs/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Bookings
  createBooking: (data) => apiRequest('/bookings', { method: 'POST', body: data }),
  myBookings: () => apiRequest('/bookings/mine'),
  receivedBookings: () => apiRequest('/bookings/received'),

  // Transactions & income
  myTransactions: () => apiRequest('/transactions/mine'),
  incomeSummary: () => apiRequest('/income/summary'),
}

export { ApiError } from './client'