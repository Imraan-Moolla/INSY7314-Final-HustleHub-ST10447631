import { useState } from 'react'
import Icon from './Icon'

// Password field with a show/hide toggle. The label stays outside (htmlFor={id}),
// so the field is still found by its label in tests and by screen readers.
export default function PasswordInput({ id, name, value, onChange, autoComplete }) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="password-field">
      <input
        id={id}
        name={name}
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        value={value}
        onChange={onChange}
      />
      <button
        type="button"
        className="password-toggle"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
      >
        <Icon name={visible ? 'eyeOff' : 'eye'} size={18} />
      </button>
    </div>
  )
}