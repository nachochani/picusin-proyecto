
import { useState, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'

import api from '../api'
import CampoPassword from '../components/CampoPassword'

function Login() {
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [procesando, setProcesando] = useState(false)

  const loginEnCurso = useRef(false)

  const handleLogin = async (e) => {
    e.preventDefault()

    if (loginEnCurso.current) return

    setError('')

    if (!email.trim() || !password) {
      setError('Completá todos los campos.')
      return
    }

    loginEnCurso.current = true
    setProcesando(true)

    try {
      const { data } = await api.post('/auth/login', {
        email: email.trim().toLowerCase(),
        password
      })

      localStorage.setItem('token', data.access_token)

      localStorage.setItem(
        'es_admin',
        String(data.es_admin)
      )

      navigate('/', { replace: true })

    } catch (error) {
      const detalle = error.response?.data?.detail

      if (typeof detalle === 'string') {
        setError(detalle)
      } else if (error.response?.status === 422) {
        setError('Revisá los datos ingresados.')
      } else {
        setError('No se pudo iniciar sesión. Intentá nuevamente.')
      }

    } finally {
      loginEnCurso.current = false
      setProcesando(false)
    }
  }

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
          Iniciar sesión
        </h1>

        <p className="text-sm text-gray-500 text-center mb-6">
          Ingresá a tu cuenta para continuar.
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
          onSubmit={handleLogin}
          className="flex flex-col gap-4"
        >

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
              autoComplete="username"
              required
              disabled={procesando}
              className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:border-cyan-400 disabled:bg-gray-100"
            />
          </div>

          <CampoPassword
            label="Contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            disabled={procesando}
          />

          <button
            type="submit"
            disabled={procesando}
            className="py-3 rounded-lg text-white font-bold hover:opacity-90 disabled:opacity-50 transition-opacity"
            style={{ backgroundColor: '#4DD9E8' }}
          >
            {procesando
              ? 'Iniciando sesión...'
              : 'Iniciar sesión'}
          </button>

        </form>

        <p className="text-center text-sm text-gray-500 mt-5">
          ¿No tenés cuenta?{' '}

          <Link
            to="/register"
            style={{ color: '#FF4DB8' }}
            className="font-semibold hover:underline"
          >
            Registrate
          </Link>
        </p>

      </div>
    </div>
  )
}

export default Login
