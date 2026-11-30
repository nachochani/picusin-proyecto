
import { useState, useEffect, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'

import api from '../api'
import Navbar from '../components/Navbar'
import CampoPassword from '../components/CampoPassword'

function MiPerfil() {
  const navigate = useNavigate()

  const token = localStorage.getItem('token')

  const [usuario, setUsuario] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState('')

  // Datos personales
  const [nombre, setNombre] = useState('')
  const [apellido, setApellido] = useState('')
  const [guardandoPerfil, setGuardandoPerfil] = useState(false)
  const [errorPerfil, setErrorPerfil] = useState('')
  const [exitoPerfil, setExitoPerfil] = useState('')

  // Cambio de contraseña
  const [passwordActual, setPasswordActual] = useState('')
  const [passwordNueva, setPasswordNueva] = useState('')
  const [confirmarPassword, setConfirmarPassword] = useState('')

  const [guardandoPassword, setGuardandoPassword] = useState(false)
  const [errorPassword, setErrorPassword] = useState('')
  const [exitoPassword, setExitoPassword] = useState('')

  const perfilEnCurso = useRef(false)
  const passwordEnCurso = useRef(false)

  // Consultar datos del usuario
  useEffect(() => {
    if (!token) {
      navigate('/login', { replace: true })
      return
    }

    const controller = new AbortController()

    const cargarPerfil = async () => {
      setCargando(true)
      setErrorCarga('')

      try {
        const { data } = await api.get('/auth/perfil', {
          signal: controller.signal
        })

        if (controller.signal.aborted) return

        setUsuario(data)
        setNombre(data.nombre)
        setApellido(data.apellido)

      } catch (error) {
        if (controller.signal.aborted) return

        if ([401, 403].includes(error.response?.status)) {
          localStorage.removeItem('token')
          localStorage.removeItem('es_admin')

          navigate('/login', { replace: true })
          return
        }

        setErrorCarga('No se pudo cargar tu perfil.')

      } finally {
        if (!controller.signal.aborted) {
          setCargando(false)
        }
      }
    }

    cargarPerfil()

    return () => controller.abort()

  }, [token, navigate])

  // Comprobar si se modificaron los datos
  const hayCambios =
    usuario &&
    (
      nombre.trim() !== usuario.nombre ||
      apellido.trim() !== usuario.apellido
    )

  const coinciden =
    passwordNueva === confirmarPassword

  // Guardar nombre y apellido
  const handleActualizarPerfil = async (e) => {
    e.preventDefault()

    if (perfilEnCurso.current || !hayCambios) return

    setErrorPerfil('')
    setExitoPerfil('')

    if (!nombre.trim() || !apellido.trim()) {
      setErrorPerfil('Completá el nombre y el apellido.')
      return
    }

    perfilEnCurso.current = true
    setGuardandoPerfil(true)

    try {
      const { data } = await api.put('/auth/perfil', {
        nombre: nombre.trim(),
        apellido: apellido.trim()
      })

        setUsuario(data.usuario)
        setNombre(data.usuario.nombre)
        setApellido(data.usuario.apellido)

        setExitoPerfil(data.mensaje)

        // Notificar al Navbar que el perfil fue actualizado
        window.dispatchEvent(new Event('perfil-actualizado'))
    } catch (error) {
      if ([401, 403].includes(error.response?.status)) {
        localStorage.removeItem('token')
        localStorage.removeItem('es_admin')
        navigate('/login', { replace: true })
        return
      }

      const detalle = error.response?.data?.detail

      setErrorPerfil(
        typeof detalle === 'string'
          ? detalle
          : 'No se pudo actualizar el perfil.'
      )

    } finally {
      perfilEnCurso.current = false
      setGuardandoPerfil(false)
    }
  }

  // Cambiar contraseña
  const handleCambiarPassword = async (e) => {
    e.preventDefault()

    if (passwordEnCurso.current) return

    setErrorPassword('')
    setExitoPassword('')

    if (!passwordActual) {
      setErrorPassword('Ingresá tu contraseña actual.')
      return
    }

    if (
      [...passwordNueva].length < 8 ||
      !passwordNueva.trim()
    ) {
      setErrorPassword(
        'La nueva contraseña debe tener al menos 8 caracteres.'
      )
      return
    }

    if (new TextEncoder().encode(passwordNueva).length > 72) {
      setErrorPassword(
        'La contraseña supera el tamaño máximo permitido.'
      )
      return
    }

    if (!coinciden) {
      setErrorPassword('Las contraseñas no coinciden.')
      return
    }

    if (passwordActual === passwordNueva) {
      setErrorPassword(
        'La nueva contraseña debe ser diferente a la actual.'
      )
      return
    }

    passwordEnCurso.current = true
    setGuardandoPassword(true)

    try {
      const { data } = await api.put(
        '/auth/perfil/password',
        {
          password_actual: passwordActual,
          password_nueva: passwordNueva,
          confirmar_password: confirmarPassword
        }
      )

      setExitoPassword(data.mensaje)

      // Limpiar los campos
      setPasswordActual('')
      setPasswordNueva('')
      setConfirmarPassword('')

    } catch (error) {
      if ([401, 403].includes(error.response?.status)) {
        localStorage.removeItem('token')
        localStorage.removeItem('es_admin')
        navigate('/login', { replace: true })
        return
      }

      const detalle = error.response?.data?.detail

      setErrorPassword(
        typeof detalle === 'string'
          ? detalle
          : 'No se pudo cambiar la contraseña. Revisá los datos ingresados.'
      )

    } finally {
      passwordEnCurso.current = false
      setGuardandoPassword(false)
    }
  }

  // Formatear fecha de registro
  const formatearFecha = (fecha) => {
    if (!fecha) return 'No disponible'

    const fechaRegistro = new Date(fecha)

    if (Number.isNaN(fechaRegistro.getTime())) {
      return 'No disponible'
    }

    return fechaRegistro.toLocaleDateString('es-AR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    })
  }

  const claseInput =
    'w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:border-cyan-400 disabled:bg-gray-100'

  if (!token) return null

  return (
    <div className="min-h-screen bg-gray-50">

      <Navbar />

      <main className="max-w-3xl mx-auto px-4 py-8">

        {cargando ? (
          <p className="text-center text-gray-500 py-12">
            Cargando perfil...
          </p>

        ) : errorCarga ? (
          <div className="bg-white rounded-2xl shadow-sm p-8 text-center">

            <p className="text-red-600 mb-4">
              {errorCarga}
            </p>

            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2 rounded-lg text-white font-semibold"
              style={{ backgroundColor: '#FF4DB8' }}
            >
              Reintentar
            </button>

          </div>

        ) : usuario && (
          <div className="flex flex-col gap-6">

            {/* Encabezado del perfil */}
            <section className="bg-white rounded-2xl shadow-sm p-6">

              <div className="flex items-center gap-4">

                <div className="w-20 h-20 rounded-full bg-pink-100 flex items-center justify-center shrink-0">

                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="42"
                    height="42"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#FF4DB8"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
                  </svg>

                </div>

                <div className="min-w-0">

                  <h1 className="text-2xl font-bold text-gray-800">
                    Mi perfil
                  </h1>

                  <p className="text-lg font-semibold text-gray-700 break-words">
                    {usuario.nombre} {usuario.apellido}
                  </p>

                  <p className="text-sm text-gray-500 mt-1">
                    Miembro desde el {formatearFecha(usuario.creado_en)}
                  </p>

                  {usuario.es_admin && (
                    <span className="inline-block mt-2 bg-cyan-100 text-cyan-700 text-xs font-semibold px-3 py-1 rounded-full">
                      Administrador
                    </span>
                  )}

                </div>
              </div>
            </section>

            {/* Datos personales */}
            <section className="bg-white rounded-2xl shadow-sm p-6">

              <h2 className="text-xl font-bold text-gray-800 mb-1">
                Datos personales
              </h2>

              <p className="text-sm text-gray-500 mb-5">
                Consultá y actualizá tu información personal.
              </p>

              {errorPerfil && (
                <p
                  role="alert"
                  className="bg-red-100 text-red-700 p-3 rounded-lg mb-4 text-sm"
                >
                  {errorPerfil}
                </p>
              )}

              {exitoPerfil && (
                <p
                  role="status"
                  className="bg-green-100 text-green-700 p-3 rounded-lg mb-4 text-sm"
                >
                  {exitoPerfil}
                </p>
              )}

              <form
                onSubmit={handleActualizarPerfil}
                className="flex flex-col gap-4"
              >

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                  <div className="flex flex-col gap-1">

                    <label
                      htmlFor="perfil-nombre"
                      className="text-sm font-semibold text-gray-700"
                    >
                      Nombre
                    </label>

                    <input
                      id="perfil-nombre"
                      type="text"
                      value={nombre}
                      onChange={(e) => {
                        setNombre(e.target.value)
                        setExitoPerfil('')
                        setErrorPerfil('')
                      }}
                      autoComplete="given-name"
                      maxLength={100}
                      required
                      disabled={guardandoPerfil}
                      className={claseInput}
                    />

                  </div>

                  <div className="flex flex-col gap-1">

                    <label
                      htmlFor="perfil-apellido"
                      className="text-sm font-semibold text-gray-700"
                    >
                      Apellido
                    </label>

                    <input
                      id="perfil-apellido"
                      type="text"
                      value={apellido}
                      onChange={(e) => {
                        setApellido(e.target.value)
                        setExitoPerfil('')
                        setErrorPerfil('')
                      }}
                      autoComplete="family-name"
                      maxLength={100}
                      required
                      disabled={guardandoPerfil}
                      className={claseInput}
                    />

                  </div>
                </div>

                <div className="flex flex-col gap-1">

                  <label
                    htmlFor="perfil-email"
                    className="text-sm font-semibold text-gray-700"
                  >
                    Correo electrónico
                  </label>

                  <input
                    id="perfil-email"
                    type="email"
                    value={usuario.email}
                    readOnly
                    className="w-full bg-gray-100 border border-gray-200 rounded-lg px-4 py-3 text-gray-500"
                  />

                  <p className="text-xs text-gray-500">
                    El correo electrónico no se puede modificar.
                  </p>

                </div>

                <div className="flex justify-end gap-3 flex-wrap">

                  {hayCambios && (
                    <button
                      type="button"
                      disabled={guardandoPerfil}
                      onClick={() => {
                        setNombre(usuario.nombre)
                        setApellido(usuario.apellido)
                        setErrorPerfil('')
                        setExitoPerfil('')
                      }}
                      className="px-5 py-2 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                    >
                      Cancelar
                    </button>
                  )}

                  <button
                    type="submit"
                    disabled={!hayCambios || guardandoPerfil}
                    className="px-5 py-2 rounded-lg text-white font-semibold hover:opacity-90 disabled:opacity-50"
                    style={{ backgroundColor: '#FF4DB8' }}
                  >
                    {guardandoPerfil
                      ? 'Guardando...'
                      : 'Guardar cambios'}
                  </button>

                </div>
              </form>
            </section>

            {/* Seguridad */}
            <section className="bg-white rounded-2xl shadow-sm p-6">

              <h2 className="text-xl font-bold text-gray-800 mb-1">
                Seguridad
              </h2>

              <p className="text-sm text-gray-500 mb-5">
                Cambiá la contraseña de tu cuenta.
              </p>

              {errorPassword && (
                <p
                  role="alert"
                  className="bg-red-100 text-red-700 p-3 rounded-lg mb-4 text-sm"
                >
                  {errorPassword}
                </p>
              )}

              {exitoPassword && (
                <p
                  role="status"
                  className="bg-green-100 text-green-700 p-3 rounded-lg mb-4 text-sm"
                >
                  {exitoPassword}
                </p>
              )}

              <form
                onSubmit={handleCambiarPassword}
                className="flex flex-col gap-4"
              >

                <CampoPassword
                  label="Contraseña actual"
                  value={passwordActual}
                  onChange={(e) => {
                    setPasswordActual(e.target.value)
                    setErrorPassword('')
                    setExitoPassword('')
                  }}
                  placeholder="Ingresá tu contraseña actual"
                  autoComplete="current-password"
                  disabled={guardandoPassword}
                />

                <div>

                  <CampoPassword
                    label="Nueva contraseña"
                    value={passwordNueva}
                    onChange={(e) => {
                      setPasswordNueva(e.target.value)
                      setErrorPassword('')
                      setExitoPassword('')
                    }}
                    placeholder="Ingresá tu nueva contraseña"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={72}
                    disabled={guardandoPassword}
                  />

                  <p className="text-xs text-gray-500 mt-1">
                    Debe contener al menos 8 caracteres.
                  </p>

                </div>

                <div>

                  <CampoPassword
                    label="Confirmar nueva contraseña"
                    value={confirmarPassword}
                    onChange={(e) => {
                      setConfirmarPassword(e.target.value)
                      setErrorPassword('')
                      setExitoPassword('')
                    }}
                    placeholder="Repetí tu nueva contraseña"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={72}
                    disabled={guardandoPassword}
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

                <div className="flex justify-end">

                  <button
                    type="submit"
                    disabled={
                      guardandoPassword ||
                      !passwordActual ||
                      !passwordNueva ||
                      !confirmarPassword ||
                      !coinciden
                    }
                    className="px-5 py-2 rounded-lg text-white font-semibold hover:opacity-90 disabled:opacity-50"
                    style={{ backgroundColor: '#FF4DB8' }}
                  >
                    {guardandoPassword
                      ? 'Actualizando...'
                      : 'Cambiar contraseña'}
                  </button>

                </div>
              </form>
            </section>

            {/* Accesos directos */}
            <section className="bg-white rounded-2xl shadow-sm p-6">

              <h2 className="text-xl font-bold text-gray-800 mb-4">
                {usuario.es_admin
                  ? 'Administración'
                  : 'Mi actividad'}
              </h2>

              {usuario.es_admin ? (

                <Link
                  to="/admin"
                  className="block text-center border border-pink-200 rounded-xl p-4 font-semibold text-pink-500 hover:bg-pink-50"
                >
                  Ir al panel de administración
                </Link>

              ) : (

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">

                  <Link
                    to="/mis-pedidos"
                    className="border border-pink-200 rounded-xl p-4 text-center hover:bg-pink-50 transition-colors"
                  >
                    <span className="block font-semibold text-pink-500">
                      Mis pedidos
                    </span>

                    <span className="block text-xs text-gray-500 mt-1">
                      Consultá tus compras
                    </span>
                  </Link>

                  <Link
                    to="/mis-reservas"
                    className="border border-pink-200 rounded-xl p-4 text-center hover:bg-pink-50 transition-colors"
                  >
                    <span className="block font-semibold text-pink-500">
                      Mis reservas
                    </span>

                    <span className="block text-xs text-gray-500 mt-1">
                      Seguí tus reservas
                    </span>
                  </Link>

                  <Link
                    to="/mis-subastas"
                    className="border border-pink-200 rounded-xl p-4 text-center hover:bg-pink-50 transition-colors"
                  >
                    <span className="block font-semibold text-pink-500">
                      Mis subastas
                    </span>

                    <span className="block text-xs text-gray-500 mt-1">
                      Consultá tus pujas
                    </span>
                  </Link>

                </div>
              )}

            </section>

          </div>
        )}

      </main>
    </div>
  )
}

export default MiPerfil
