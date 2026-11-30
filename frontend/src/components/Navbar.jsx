
import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'

import api from '../api'
import { useCart } from '../context/CartContext'

// Iconos reutilizables del menú
function Icono({ nombre, size = 20 }) {
  const iconos = {
    usuario: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
      </>
    ),

    pedidos: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18" />
        <path d="M10 15h4" />
      </>
    ),

    reservas: (
      <path d="M6 4h12v17l-6-4-6 4z" />
    ),

    subastas: (
      <>
        <path d="m14 13 7 7" />
        <path d="m7 10 6-6 5 5-6 6z" />
        <path d="m5 8 9 9" />
        <path d="m11 2 9 9" />
      </>
    ),

    salir: (
      <>
        <path d="M10 17l5-5-5-5" />
        <path d="M15 12H3" />
        <path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5" />
      </>
    ),

    abajo: (
      <path d="m6 9 6 6 6-6" />
    ),

    arriba: (
      <path d="m6 15 6-6 6 6" />
    ),

    derecha: (
      <path d="m9 18 6-6-6-6" />
    )
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      {iconos[nombre]}
    </svg>
  )
}

function Navbar() {
  const navigate = useNavigate()
  const { carrito } = useCart()

  const [menuCuentaAbierto, setMenuCuentaAbierto] =
    useState(false)

  const [usuario, setUsuario] = useState(null)

  const menuRef = useRef(null)
  const botonCuentaRef = useRef(null)

  const token = localStorage.getItem('token')
  const esAdmin = localStorage.getItem('es_admin') === 'true'

  const cantidadProductos = carrito.reduce(
    (total, item) => total + item.cantidad,
    0
  )

  // Obtener los datos del usuario autenticado
  useEffect(() => {
    if (!token) {
      setUsuario(null)
      return
    }

    const controller = new AbortController()

    let versionConsulta = 0

    setUsuario(null)

    const cargarUsuario = async () => {
      const version = ++versionConsulta

      try {
        const { data } = await api.get('/auth/perfil', {
          signal: controller.signal
        })

        if (
          controller.signal.aborted ||
          version !== versionConsulta ||
          localStorage.getItem('token') !== token
        ) return

        setUsuario(data)

      } catch (error) {
        if (
          controller.signal.aborted ||
          version !== versionConsulta ||
          localStorage.getItem('token') !== token
        ) return

        if ([401, 403].includes(error.response?.status)) {
          localStorage.removeItem('token')
          localStorage.removeItem('es_admin')

          setUsuario(null)
          setMenuCuentaAbierto(false)

          navigate('/login', { replace: true })
        }
      }
    }

    cargarUsuario()

    // Actualizar el nombre cuando se modifica el perfil
    window.addEventListener(
      'perfil-actualizado',
      cargarUsuario
    )

    return () => {
      controller.abort()

      window.removeEventListener(
        'perfil-actualizado',
        cargarUsuario
      )
    }

  }, [token, navigate])

  // Cerrar el menú al presionar fuera
  useEffect(() => {
    if (!menuCuentaAbierto) return

    const handleClickFuera = (e) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target)
      ) {
        setMenuCuentaAbierto(false)
      }
    }

    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setMenuCuentaAbierto(false)
        botonCuentaRef.current?.focus()
      }
    }

    document.addEventListener(
      'pointerdown',
      handleClickFuera
    )

    document.addEventListener(
      'keydown',
      handleEscape
    )

    return () => {
      document.removeEventListener(
        'pointerdown',
        handleClickFuera
      )

      document.removeEventListener(
        'keydown',
        handleEscape
      )
    }

  }, [menuCuentaAbierto])

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('es_admin')

    setUsuario(null)
    setMenuCuentaAbierto(false)

    navigate('/')
  }

  const irA = (ruta) => {
    setMenuCuentaAbierto(false)
    navigate(ruta)
  }

  const claseOpcion =
    'flex items-center gap-3 w-full text-left px-4 py-3 text-gray-700 hover:bg-pink-50 transition-colors'

  return (
    <nav
      style={{ backgroundColor: '#4DD9E8' }}
      className="px-6 py-4 flex justify-between items-center shadow-md gap-4 flex-wrap"
    >


      <button
        type="button"
        onClick={() => irA('/')}
        className="flex items-center gap-3 cursor-pointer"
        aria-label="Picusín Mangas - Inicio"
      >
        <img
          src="/images/picusin-logo.jpeg"
          alt=""
          className="h-16 w-16 rounded-full object-cover shrink-0 border-2 border-white shadow-md"
          width={64}
          height={64}
        />

        <span
          className="text-xl sm:text-2xl font-bold whitespace-nowrap"
          style={{ color: '#FF4DB8' }}
        >
          Picusín Mangas
        </span>
      </button>


      <div className="flex gap-4 items-center flex-wrap">

        <button
          onClick={() => irA('/novedades')}
          className="text-white font-semibold hover:text-pink-200"
        >
          Novedades
        </button>

        <button
          onClick={() => irA('/productos')}
          className="text-white font-semibold hover:text-pink-200"
        >
          Productos
        </button>

        <button
          onClick={() => irA('/subastas')}
          className="text-white font-semibold hover:text-pink-200"
        >
          Subastas
        </button>

        {/* Carrito del cliente */}
        {token && !esAdmin && (
          <button
            onClick={() => irA('/carrito')}
            className="text-white font-semibold hover:text-pink-200"
          >
            Carrito ({cantidadProductos})
          </button>
        )}

        {/* Panel de administración */}
        {token && esAdmin && (
          <button
            onClick={() => irA('/admin')}
            className="text-white font-semibold hover:text-pink-200"
          >
            Panel Admin
          </button>
        )}

        {/* Menú de cuenta */}
        {token && (
          <div
            ref={menuRef}
            className="relative"
          >

            <button
              ref={botonCuentaRef}
              onClick={() =>
                setMenuCuentaAbierto((anterior) => !anterior)
              }
              aria-expanded={menuCuentaAbierto}
              aria-controls="menu-mi-cuenta"
              className="bg-white px-4 py-2 rounded-full font-semibold flex items-center gap-2 hover:opacity-90"
              style={{ color: '#FF4DB8' }}
            >
              <Icono nombre="usuario" size={18} />

              <span>Mi cuenta</span>

              <Icono
                nombre={menuCuentaAbierto ? 'arriba' : 'abajo'}
                size={16}
              />
            </button>

            {menuCuentaAbierto && (
              <div
                id="menu-mi-cuenta"
                className="absolute right-0 top-full mt-2 w-64 max-w-[calc(100vw-2rem)] bg-white rounded-xl shadow-lg overflow-hidden z-50 border border-pink-100"
              >

                {/* Encabezado del perfil */}
                <button
                  onClick={() => irA('/mi-perfil')}
                  className="flex items-center gap-3 w-full text-left p-4 hover:bg-pink-50 transition-colors border-b border-gray-100"
                >

                  <div
                    className="w-11 h-11 rounded-full bg-pink-100 flex items-center justify-center shrink-0"
                    style={{ color: '#FF4DB8' }}
                  >
                    <Icono nombre="usuario" size={25} />
                  </div>

                  <div className="flex-1 min-w-0">

                    <p className="font-semibold text-gray-800 truncate">
                      {usuario
                        ? `${usuario.nombre} ${usuario.apellido}`
                        : 'Mi perfil'}
                    </p>

                    <p
                      className="text-xs mt-1 font-medium"
                      style={{ color: '#FF4DB8' }}
                    >
                      Ver mi perfil
                    </p>

                    {esAdmin && (
                      <p className="text-xs text-gray-500 mt-1">
                        Administrador
                      </p>
                    )}

                  </div>

                  <span className="text-gray-400">
                    <Icono nombre="derecha" size={16} />
                  </span>

                </button>

                {/* Opciones exclusivas del cliente */}
                {!esAdmin && (
                  <>

                    <button
                      onClick={() => irA('/mis-pedidos')}
                      className={claseOpcion}
                    >
                      <Icono nombre="pedidos" />
                      Mis pedidos
                    </button>

                    <button
                      onClick={() => irA('/mis-reservas')}
                      className={claseOpcion}
                    >
                      <Icono nombre="reservas" />
                      Mis reservas
                    </button>

                    <button
                      onClick={() => irA('/mis-subastas')}
                      className={claseOpcion}
                    >
                      <Icono nombre="subastas" />
                      Mis subastas
                    </button>

                  </>
                )}

                {/* Cerrar sesión */}
                <div className="border-t border-gray-100">

                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-3 w-full text-left px-4 py-3 font-semibold hover:bg-pink-50"
                    style={{ color: '#FF4DB8' }}
                  >
                    <Icono nombre="salir" />
                    Cerrar sesión
                  </button>

                </div>

              </div>
            )}

          </div>
        )}

        {/* Usuario no autenticado */}
        {!token && (
          <button
            onClick={() => irA('/login')}
            className="bg-white px-4 py-1 rounded-full font-semibold hover:opacity-90"
            style={{ color: '#FF4DB8' }}
          >
            Iniciar sesión
          </button>
        )}

      </div>
    </nav>
  )
}

export default Navbar

