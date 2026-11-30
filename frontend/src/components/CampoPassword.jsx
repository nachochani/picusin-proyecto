
import { useState, useId } from 'react'

function CampoPassword({
  label = 'Contraseña',
  value,
  onChange,
  placeholder = 'Ingresá tu contraseña',
  autoComplete = 'current-password',
  required = true,
  minLength,
  maxLength,
  disabled = false
}) {
  const [visible, setVisible] = useState(false)
  const id = useId()

  return (
    <div className="flex flex-col gap-1">

      <label
        htmlFor={id}
        className="text-sm font-semibold text-gray-700"
      >
        {label}
      </label>

      <div className="relative">

        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          minLength={minLength}
          maxLength={maxLength}
          disabled={disabled}
          className="w-full border border-gray-300 rounded-lg px-4 py-3 pr-12 focus:outline-none focus:border-cyan-400 disabled:bg-gray-100"
        />

        <button
          type="button"
          onClick={() => setVisible(!visible)}
          disabled={disabled}
          aria-label={
            visible
              ? 'Ocultar contraseña'
              : 'Mostrar contraseña'
          }
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 disabled:opacity-50"
        >
          {visible ? (
            // Ojo cerrado
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m3 3 18 18" />
              <path d="M10.6 10.7a2 2 0 0 0 2.7 2.7" />
              <path d="M9.9 5.2A10.9 10.9 0 0 1 12 5c7 0 11 7 11 7a15.8 15.8 0 0 1-3.1 3.8" />
              <path d="M6.5 6.5C3 8.7 1 12 1 12s4 7 11 7a11 11 0 0 0 5.5-1.5" />
            </svg>
          ) : (
            // Ojo abierto
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>

      </div>
    </div>
  )
}

export default CampoPassword
