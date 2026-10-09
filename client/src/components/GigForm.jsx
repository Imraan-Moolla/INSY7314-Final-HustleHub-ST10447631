import { useState } from 'react'
import Alert from './Alert'
import { GIG_CATEGORIES, LIMITS } from '../constants'
import { errorMessage } from '../utils/errors'
import { categoryLabel } from '../utils/format'

function toForm(gig) {
  return {
    title: gig?.title ?? '',
    description: gig?.description ?? '',
    category: gig?.category ?? GIG_CATEGORIES[0],
    price: gig?.price != null ? String(gig.price) : '',
  }
}

export default function GigForm({ initialGig, submitLabel, onSubmit, onCancel }) {
  // If initialGig is given we're editing, so pre-fill the fields with it
  const [form, setForm] = useState(() => toForm(initialGig))
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  // Same rules as the backend's validateGigInput.js; the server still checks again
  function validate() {
    const title = form.title.trim()
    const description = form.description.trim()
    const price = Number(form.price)

    if (title.length < LIMITS.TITLE_MIN || title.length > LIMITS.TITLE_MAX) {
      return `Title must be between ${LIMITS.TITLE_MIN} and ${LIMITS.TITLE_MAX} characters.`
    }
    if (!description) return 'Description is required.'
    if (description.length > LIMITS.DESCRIPTION_MAX) {
      return `Description must be under ${LIMITS.DESCRIPTION_MAX} characters.`
    }
    if (!GIG_CATEGORIES.includes(form.category)) return 'Please choose a valid category.'
    if (form.price === '' || !Number.isFinite(price)) return 'Price must be a number.'
    if (price < LIMITS.PRICE_MIN || price > LIMITS.PRICE_MAX) {
      return `Price must be between ${LIMITS.PRICE_MIN} and ${LIMITS.PRICE_MAX}.`
    }
    if (Number(price.toFixed(2)) !== price) return 'Price can have at most 2 decimal places.'
    return null
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    const problem = validate()
    if (problem) return setError(problem)

    setSubmitting(true)
    try {
      // Only these four fields are ever sent; the owner is decided by the server
      await onSubmit({
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        price: Number(form.price),
      })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <label htmlFor="title">Title</label>
      <input id="title" name="title" maxLength={LIMITS.TITLE_MAX} value={form.title} onChange={handleChange} />

      <label htmlFor="description">Description</label>
      <textarea
        id="description"
        name="description"
        maxLength={LIMITS.DESCRIPTION_MAX}
        value={form.description}
        onChange={handleChange}
      />
      <p className="hint">
        {form.description.length}/{LIMITS.DESCRIPTION_MAX} characters
      </p>

      <label htmlFor="category">Category</label>
      <select id="category" name="category" value={form.category} onChange={handleChange}>
        {GIG_CATEGORIES.map((category) => (
          <option key={category} value={category}>
            {categoryLabel(category)}
          </option>
        ))}
      </select>

      <label htmlFor="price">Price (ZAR)</label>
      <input
        id="price"
        name="price"
        type="number"
        inputMode="decimal"
        min={LIMITS.PRICE_MIN}
        step="0.01"
        value={form.price}
        onChange={handleChange}
      />

      <Alert>{error}</Alert>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving…' : submitLabel}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={submitting}>
          Cancel
        </button>
      </div>
    </form>
  )
}