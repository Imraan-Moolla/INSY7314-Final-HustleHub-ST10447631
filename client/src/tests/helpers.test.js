import { describe, it, expect } from 'vitest'
import { isValidEmail, passwordError } from '../utils/validators'
import { homePathFor, safeRedirect } from '../utils/routes'
import { getId, refId } from '../utils/format'

describe('passwordError', () => {
  it('accepts a strong password', () => {
    expect(passwordError('Password123')).toBeNull()
  })

  it('rejects passwords that are too short', () => {
    expect(passwordError('Pa1')).toMatch(/between 8 and 72/)
  })

  it('rejects passwords without a number', () => {
    expect(passwordError('Passwordabc')).toMatch(/number/)
  })
})

describe('isValidEmail', () => {
  it('accepts a normal email and rejects one without @', () => {
    expect(isValidEmail('client@test.com')).toBe(true)
    expect(isValidEmail('client.test.com')).toBe(false)
  })
})

describe('safeRedirect', () => {
  it('allows paths inside the app', () => {
    expect(safeRedirect('/bookings')).toBe('/bookings')
  })

  it('blocks redirects to other sites', () => {
    expect(safeRedirect('//evil.com')).toBeNull()
    expect(safeRedirect('https://evil.com')).toBeNull()
  })
})

describe('homePathFor', () => {
  it('sends freelancers to My gigs and clients to Browse gigs', () => {
    expect(homePathFor('freelancer')).toBe('/my-gigs')
    expect(homePathFor('client')).toBe('/gigs')
  })
})

describe('ID helpers', () => {
  it('reads both id and _id, and IDs from populated objects', () => {
    expect(getId({ id: 'a' })).toBe('a')
    expect(getId({ _id: 'b' })).toBe('b')
    expect(refId({ _id: 'c', title: 'x' })).toBe('c')
    expect(refId('d')).toBe('d')
  })
})