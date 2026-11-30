
import { useState, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'

import api from '../api'
import CampoPassword from '../components/CampoPassword'

function Register() {
  const navigate = useNavigate()

  const [nombre, setNombre] = useState('')
  const [apellido, setApellido] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmarPassword, setConfirmarPassword] = useState('')

  const [error, setError] = useState('')
  const [procesando, setProcesando] = useState(false)

  const registroEnCurso = useRef(false)

  const coinciden = password === confirmarPassword

  const handleRegister = async (e) => {
    e.preventDefault()

    if (registroEnCurso.current) return

    setError('')

    // Validar los datos personales
    if (!nombre.trim() || !apellido.trim() || !email.trim()) {
      setError('Completá todos los campos.')
      return
    }

    // Validar la contraseña
    if ([...password].length < 8 || !password.trim()) {
      setError('La contraseña debe tener al menos 8 caracteres.')
      return
    }

    if (new TextEncoder().encode(password).length > 72) {
      setError('La contraseña supera el tamaño máximo permitido.')
      return
    }

    // Validar la confirmación
    if (!coinciden) {
      setError('Las contraseñas no coinciden.')
      return
    }

    registroEnCurso.current = true
    setProcesando(true)

    try {
      const { data } = await api.post('/auth/register', {
        nombre: nombre.trim(),
        apellido: apellido.trim(),
        email: email.trim().toLowerCase(),
        password,
        confirmar_password: confirmarPassword
      })

      // Iniciar sesión automáticamente
      localStorage.setItem('token', data.access_token)

      localStorage.setItem(
        'es_admin',
        String(data.es_admin)
      )

      // Redirigir al inicio
      navigate('/', { replace: true })

    } catch (error) {
      const detalle = error.response?.data?.detail

      if (typeof detalle === 'string') {
        setError(detalle)
      } else if (Array.isArray(detalle)) {
        setError('Revisá los datos ingresados.')
      } else {
        setError('No se pudo crear la cuenta. Intentá nuevamente.')
      }

    } finally {
      registroEnCurso.current = false
      setProcesando(false)
    }
  }

  const claseInput =
    'w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:border-cyan-400 disabled:bg-gray-100'

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">

      <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-md w-full max-w-md">

        <Link
          to="/"
          className="flex flex-col items-center gap-3 mb-5"
        >
          <img
            src="/images/picusin-logo.jpeg"
            alt=""
            width={96}
            height={96}
            className="h-24 w-24 rounded-full object-cover shadow-md"
          />

          <span
            className="text-2xl font-bold text-center"
            style={{ color: '#FF4DB8' }}
          >
            Picusín Mangas
          </span>
        </Link>

        <h1 className="text-2xl font-bold text-center text-gray-800 mb-2">
          Crear cuenta
        </h1>

        <p className="text-sm text-gray-500 text-center mb-6">
          Creá tu cuenta para comprar, reservar
          y participar en subastas.
        </p>

        {error && (
          <p
            role="alert"
            className="bg-red-100 text-red-700 rounded-lg p-3 mb-4 text-sm"
          >
            {error}
          </p>
        )}

        <form
          onSubmit={handleRegister}
          className="flex flex-col gap-4"
        >

          {/* Nombre y apellido */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

            <div className="flex flex-col gap-1">
              <label
                htmlFor="nombre"
                className="text-sm font-semibold text-gray-700"
              >
                Nombre
              </label>

              <input
                id="nombre"
                type="text"
                placeholder="Nombre"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                autoComplete="given-name"
                maxLength={100}
                required
                disabled={procesando}
                className={claseInput}
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="apellido"
                className="text-sm font-semibold text-gray-700"
              >
                Apellido
              </label>

              <input
                id="apellido"
                type="text"
                placeholder="Apellido"
                value={apellido}
                onChange={(e) => setApellido(e.target.value)}
                autoComplete="family-name"
                maxLength={100}
                required
                disabled={procesando}
                className={claseInput}
              />
            </div>

          </div>

          {/* Correo electrónico */}
          <div className="flex flex-col gap-1">
            <label
              htmlFor="email"
              className="text-sm font-semibold text-gray-700"
            >
              Correo electrónico
            </label>

            <input
              id="email"
              type="email"
              placeholder="correo@ejemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              maxLength={100}
              required
              disabled={procesando}
              className={claseInput}
            />
          </div>

          {/* Contraseña */}
          <div>
            <CampoPassword
              label="Contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              disabled={procesando}
            />

            <p className="text-xs text-gray-500 mt-1">
              Debe contener al menos 8 caracteres.
            </p>
          </div>

          {/* Confirmación de contraseña */}
          <div>
            <CampoPassword
              label="Confirmar contraseña"
              value={confirmarPassword}
              onChange={(e) =>
                setConfirmarPassword(e.target.value)
              }
              placeholder="Repetí tu contraseña"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              disabled={procesando}
            />

            {confirmarPassword.length > 0 && (
              <p
                aria-live="polite"
                className={`text-xs mt-1 font-medium ${
                  coinciden
                    ? 'text-green-600'
                    : 'text-red-500'
                }`}
              >
                {coinciden
                  ? '✓ Las contraseñas coinciden'
                  : 'Las contraseñas no coinciden'}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={procesando}
            className="py-3 rounded-lg text-white font-bold hover:opacity-90 disabled:opacity-50 transition-opacity"
            style={{ backgroundColor: '#4DD9E8' }}
          >
            {procesando
              ? 'Creando cuenta...'
              : 'Crear cuenta'}
          </button>

        </form>

        <p className="text-center text-sm text-gray-500 mt-5">
          ¿Ya tenés cuenta?{' '}

          <Link
            to="/login"
            style={{ color: '#FF4DB8' }}
            className="font-semibold hover:underline"
          >
            Iniciá sesión
          </Link>
        </p>

      </div>
    </div>
  )
}

export default Register
