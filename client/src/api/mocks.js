import { ApiError, notifyUnauthorized } from './client'
import { getToken } from '../auth/tokenStore'
import { GIG_CATEGORIES, LIMITS } from '../constants'
import { isValidEmail, passwordError } from '../utils/validators'

// Fake backend that follows the agreed API contract and the Part 1 auth API.
// Test logins (password for all: Password123)
//   client@test.com  freelancer@test.com  freelancer2@test.com  admin@test.com

const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms))
const newId = () => Math.random().toString(36).slice(2, 12)
const now = () => new Date().toISOString()
const TOKEN_PREFIX = 'mock-token-'
const SEED_DATE = '2026-10-01T08:00:00.000Z'

const db = {
  users: [
    { id: 'u-client', fullName: 'Casey Client', email: 'client@test.com', password: 'Password123', role: 'client', createdAt: SEED_DATE },
    { id: 'u-free', fullName: 'Fiona Freelancer', email: 'freelancer@test.com', password: 'Password123', role: 'freelancer', createdAt: SEED_DATE },
    { id: 'u-free2', fullName: 'Frank Freelancer', email: 'freelancer2@test.com', password: 'Password123', role: 'freelancer', createdAt: SEED_DATE },
    { id: 'u-admin', fullName: 'Ada Admin', email: 'admin@test.com', password: 'Password123', role: 'admin', createdAt: SEED_DATE },
  ],
  gigs: [
    { id: 'g1', freelancer: 'u-free', title: 'Logo design', description: 'A clean, modern logo with two revisions.', category: 'Design', price: 750, isActive: true, createdAt: '2026-10-01T09:00:00.000Z' },
    { id: 'g2', freelancer: 'u-free', title: 'React landing page', description: 'Responsive single-page site built in React.', category: 'Development', price: 3500, isActive: true, createdAt: '2026-10-02T09:00:00.000Z' },
    { id: 'g3', freelancer: 'u-free2', title: 'Blog post writing', description: 'An 800-word SEO-friendly blog post.', category: 'Writing', price: 450, isActive: true, createdAt: '2026-10-03T09:00:00.000Z' },
    { id: 'g4', freelancer: 'u-free2', title: 'Maths tutoring (1 hour)', description: 'Grade 10-12 maths tutoring session.', category: 'Tutoring', price: 300, isActive: true, createdAt: '2026-10-04T09:00:00.000Z' },
  ],
  bookings: [],
  transactions: [],
}

const publicUser = (u) => ({ id: u.id, fullName: u.fullName, email: u.email, role: u.role, createdAt: u.createdAt })
const userName = (id) => db.users.find((u) => u.id === id)?.fullName ?? 'Unknown'
const gigView = (g) => ({ ...g, freelancerName: userName(g.freelancer) })
const tokenFor = (u) => `${TOKEN_PREFIX}${u.id}`

function fail(status, message) {
  throw new ApiError(message, status)
}

function currentUser() {
  const token = getToken()
  const user =
    token && token.startsWith(TOKEN_PREFIX)
      ? db.users.find((u) => u.id === token.slice(TOKEN_PREFIX.length))
      : null
  if (!user) {
    notifyUnauthorized()
    fail(401, 'Your session has expired. Please log in again.')
  }
  return user
}

function requireRole(user, ...roles) {
  if (!roles.includes(user.role)) fail(403, "You don't have permission to do that.")
}

function validateGig(body) {
  const title = String(body.title ?? '').trim()
  const description = String(body.description ?? '').trim()
  const category = body.category
  const price = Number(body.price)
  if (title.length < LIMITS.TITLE_MIN || title.length > LIMITS.TITLE_MAX) {
    fail(400, `Title must be ${LIMITS.TITLE_MIN}-${LIMITS.TITLE_MAX} characters.`)
  }
  if (!description || description.length > LIMITS.DESCRIPTION_MAX) {
    fail(400, `Description is required (max ${LIMITS.DESCRIPTION_MAX} characters).`)
  }
  if (!GIG_CATEGORIES.includes(category)) fail(400, 'Please choose a valid category.')
  if (!Number.isFinite(price) || price <= 0 || price > LIMITS.PRICE_MAX) {
    fail(400, 'Price must be a number greater than 0.')
  }
  return { title, description, category, price }
}

function findOwnGig(user, id) {
  const gig = db.gigs.find((g) => g.id === id && g.freelancer === user.id)
  if (!gig) fail(404, 'Gig not found.')
  return gig
}

function incomeSummary(user) {
  const txs = db.transactions.filter((t) => t.freelancer === user.id)
  const byGigMap = new Map()
  const byMonthMap = new Map()
  for (const t of txs) {
    const g = byGigMap.get(t.gig) ?? { gigId: t.gig, title: t.gigTitle, total: 0, count: 0 }
    g.total += t.amount
    g.count += 1
    byGigMap.set(t.gig, g)
    const month = t.createdAt.slice(0, 7)
    const m = byMonthMap.get(month) ?? { month, total: 0, count: 0 }
    m.total += t.amount
    m.count += 1
    byMonthMap.set(month, m)
  }
  return {
    total: txs.reduce((sum, t) => sum + t.amount, 0),
    count: txs.length,
    currency: 'ZAR',
    byGig: [...byGigMap.values()],
    byMonth: [...byMonthMap.values()].sort((a, b) => a.month.localeCompare(b.month)),
  }
}

export async function mockRequest(path, { method = 'GET', body = {} } = {}) {
  await delay()
  const url = new URL(path, 'http://mock.local')
  const [, resource, sub] = url.pathname.split('/').filter(Boolean).length === 3
    ? url.pathname.split('/').filter(Boolean)
    : [null, ...url.pathname.split('/').filter(Boolean)]
  const key = `${method} ${resource}${sub ? `/${sub}` : ''}`

  switch (key) {
    case 'POST auth/register': {
      const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : ''
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
      const password = typeof body.password === 'string' ? body.password : ''
      const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : ''
      if (!fullName || !email || !password || !confirmPassword) {
        fail(400, 'Full name, email, password, and confirm password are required')
      }
      if (!isValidEmail(email)) fail(400, 'Please provide a valid email address')
      const pwError = passwordError(password)
      if (pwError) fail(400, pwError)
      if (password !== confirmPassword) fail(400, 'Password and confirm password do not match')
      if (body.role !== undefined && !['client', 'freelancer'].includes(body.role)) {
        fail(400, 'Please choose a valid role')
      }
      if (db.users.some((u) => u.email === email)) {
        fail(409, 'An account with this email address already exists')
      }
      const user = { id: newId(), fullName, email, password, role: body.role ?? 'client', createdAt: now() }
      db.users.push(user)
      return { success: true, message: 'Account created successfully', token: tokenFor(user), user: publicUser(user) }
    }

    case 'POST auth/login': {
      if (!body.email || !body.password) fail(400, 'Email and password are required')
      const email = String(body.email).trim().toLowerCase()
      const user = db.users.find((u) => u.email === email && u.password === body.password)
      if (!user) fail(401, 'Invalid email or password')
      return { success: true, message: 'Login successful', token: tokenFor(user), user: publicUser(user) }
    }

    case 'GET auth/me':
      return { success: true, user: publicUser(currentUser()) }

    case 'GET gigs': {
      currentUser()
      const page = Math.max(1, Number(url.searchParams.get('page')) || 1)
      const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit')) || 10))
      const active = db.gigs.filter((g) => g.isActive)
      const start = (page - 1) * limit
      return {
        success: true,
        gigs: active.slice(start, start + limit).map(gigView),
        page,
        limit,
        total: active.length,
        totalPages: Math.max(1, Math.ceil(active.length / limit)),
      }
    }

    case 'GET gigs/mine': {
      const user = currentUser()
      requireRole(user, 'freelancer')
      return { success: true, gigs: db.gigs.filter((g) => g.freelancer === user.id).map(gigView) }
    }

    case 'POST gigs': {
      const user = currentUser()
      requireRole(user, 'freelancer')
      const gig = { id: newId(), freelancer: user.id, ...validateGig(body), isActive: true, createdAt: now() }
      db.gigs.push(gig)
      return { success: true, message: 'Gig created.', gig: gigView(gig) }
    }

    case 'POST bookings': {
      const user = currentUser()
      requireRole(user, 'client')
      const gig = db.gigs.find((g) => g.id === body.gigId && g.isActive)
      if (!gig) fail(404, 'Gig not found.')
      const notes = typeof body.notes === 'string' ? body.notes.trim() : ''
      if (notes.length > LIMITS.NOTES_MAX) fail(400, `Notes must be under ${LIMITS.NOTES_MAX} characters.`)
      const booking = {
        id: newId(),
        gig: gig.id,
        gigTitle: gig.title,
        client: user.id,
        freelancer: gig.freelancer,
        notes,
        status: 'confirmed',
        createdAt: now(),
      }
      const transaction = {
        id: newId(),
        booking: booking.id,
        gig: gig.id,
        gigTitle: gig.title,
        client: user.id,
        freelancer: gig.freelancer,
        amount: gig.price,
        currency: 'ZAR',
        status: 'completed',
        createdAt: booking.createdAt,
      }
      db.bookings.push(booking)
      db.transactions.push(transaction)
      return { success: true, message: 'Booking confirmed.', booking, transaction }
    }

    case 'GET bookings/mine': {
      const user = currentUser()
      requireRole(user, 'client')
      const bookings = db.bookings
        .filter((b) => b.client === user.id)
        .map((b) => ({ ...b, freelancerName: userName(b.freelancer) }))
      return { success: true, bookings }
    }

    case 'GET bookings/received': {
      const user = currentUser()
      requireRole(user, 'freelancer')
      const bookings = db.bookings
        .filter((b) => b.freelancer === user.id)
        .map((b) => ({ ...b, clientName: userName(b.client) }))
      return { success: true, bookings }
    }

    case 'GET transactions/mine': {
      const user = currentUser()
      requireRole(user, 'client', 'freelancer')
      const field = user.role === 'client' ? 'client' : 'freelancer'
      return { success: true, transactions: db.transactions.filter((t) => t[field] === user.id) }
    }

    case 'GET income/summary': {
      const user = currentUser()
      requireRole(user, 'freelancer')
      return { success: true, summary: incomeSummary(user) }
    }

    default:
      break
  }

  // Routes with an :id parameter
  if (resource === 'gigs' && sub) {
    const user = currentUser()
    if (method === 'GET') {
      const gig = db.gigs.find((g) => g.id === sub)
      if (!gig) fail(404, 'Gig not found.')
      return { success: true, gig: gigView(gig) }
    }
    if (method === 'PUT') {
      requireRole(user, 'freelancer')
      const gig = findOwnGig(user, sub)
      Object.assign(gig, validateGig(body))
      return { success: true, message: 'Gig updated.', gig: gigView(gig) }
    }
    if (method === 'DELETE') {
      requireRole(user, 'freelancer')
      const gig = findOwnGig(user, sub)
      db.gigs = db.gigs.filter((g) => g.id !== gig.id)
      return { success: true, message: 'Gig deleted.' }
    }
  }

  fail(404, 'We could not find what you were looking for.')
}