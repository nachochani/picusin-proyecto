
import { useState, useEffect } from 'react'

import {
  useParams,
  useNavigate,
  useLocation
} from 'react-router-dom'

import api from '../api'
import Navbar from '../components/Navbar'
import { useCart } from '../context/CartContext'

function ProductDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()

  const volverA = location.state?.volverA || '/'

  const {
    carrito,
    agregarAlCarrito
  } = useCart()

  const [producto, setProducto] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [procesando, setProcesando] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')

  const formatearPrecio = precio =>
    Number(precio).toLocaleString('es-AR', {
      style: 'currency',
      currency: 'ARS'
    })

  const yaEstaEnCarrito = carrito.some(
    item => item.id === producto?.id
  )

  useEffect(() => {
    let activo = true

    setCargando(true)
    setProducto(null)
    setMensaje('')
    setError('')

    api.get(`/api/productos/${id}`)
      .then(response => {
        if (activo) {
          setProducto(response.data)
        }
      })
      .catch(() => {
        if (activo) {
          setError('No se pudo cargar el producto')
        }
      })
      .finally(() => {
        if (activo) setCargando(false)
      })

    return () => {
      activo = false
    }
  }, [id])

  async function actualizarProducto() {
    try {
      const respuesta = await api.get(
        `/api/productos/${id}`
      )

      setProducto(respuesta.data)
    } catch {
      // Mantener la información actual
      // si falla la actualización.
    }
  }

  async function handleReservar() {
    if (
      procesando ||
      !producto?.puede_reservar
    ) return

    if (!localStorage.getItem('token')) {
      navigate('/login')
      return
    }

    setError('')
    setMensaje('')
    setProcesando(true)

    try {
      const respuesta = await api.post(
        '/api/reservation',
        null,
        {
          params: {
            product_id: id
          }
        }
      )

      setMensaje(
        `Reserva creada correctamente. Seña a pagar: ${
          formatearPrecio(respuesta.data.monto_senia)
        }`
      )

      setProducto(anterior => ({
        ...anterior,
        estado: 'reservado',
        puede_reservar: false,
        puede_comprar: false
      }))

      await actualizarProducto()

    } catch (error) {
      setError(
        error.response?.data?.detail ||
        'No se pudo crear la reserva'
      )

      await actualizarProducto()

    } finally {
      setProcesando(false)
    }
  }

  async function handleAgregar() {
    if (
      procesando ||
      yaEstaEnCarrito ||
      !producto?.puede_comprar
    ) return

    setError('')
    setMensaje('')
    setProcesando(true)

    try {
      await agregarAlCarrito(producto)

      setMensaje(
        'Producto agregado al carrito correctamente'
      )

    } catch (error) {
      setError(
        error.response?.data?.detail ||
        error.message ||
        'No se pudo agregar el producto'
      )

      await actualizarProducto()

    } finally {
      setProcesando(false)
    }
  }

  function renderizarAccion() {
    if (producto.en_subasta) {
      return (
        <button
          onClick={() =>
            navigate(`/subasta/${producto.subasta_id}`)
          }
          className="mt-6 w-full py-3 rounded-xl text-white font-bold text-lg hover:opacity-90"
          style={{ backgroundColor: '#9333EA' }}
        >
          Ver subasta
        </button>
      )
    }

    if (producto.puede_comprar) {
      return (
        <>
          <button
            onClick={handleAgregar}
            disabled={procesando || yaEstaEnCarrito}
            className="mt-6 w-full py-3 rounded-xl text-white font-bold text-lg hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ backgroundColor: '#FF4DB8' }}
          >
            {procesando
              ? 'Agregando...'
              : yaEstaEnCarrito
                ? 'Agregado al carrito'
                : 'Agregar al carrito'}
          </button>

          {yaEstaEnCarrito && (
            <button
              onClick={() => navigate('/carrito')}
              className="mt-3 w-full py-3 rounded-xl font-bold border-2 border-cyan-300 text-cyan-600 hover:bg-cyan-50"
            >
              Ir al carrito
            </button>
          )}
        </>
      )
    }

    if (producto.puede_reservar) {
      return (
        <button
          onClick={handleReservar}
          disabled={procesando}
          className="mt-6 w-full py-3 rounded-xl text-white font-bold text-lg hover:opacity-90 disabled:opacity-50"
          style={{ backgroundColor: '#4DD9E8' }}
        >
          {procesando
            ? 'Creando reserva...'
            : 'Reservar'}
        </button>
      )
    }

    let texto = 'Producto no disponible'

    if (producto.estado === 'vendido') {
      texto = 'Producto vendido'
    } else if (producto.bloqueado_por_subasta) {
      texto = 'Producto no disponible'
    } else if (producto.estado === 'reservado') {
      texto = 'Producto reservado'
    } else if (
      !producto.es_novedad &&
      producto.stock < 1
    ) {
      texto = 'Sin stock'
    }

    return (
      <div className="mt-6 w-full py-3 rounded-xl bg-gray-200 text-gray-500 font-bold text-lg text-center">
        {texto}
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <button
          onClick={() => navigate(volverA)}
          className="mb-6 text-gray-500 hover:text-gray-700"
        >
          ← Volver
        </button>

        {cargando ? (
          <p className="text-center text-gray-400">
            Cargando producto...
          </p>
        ) : !producto ? (
          <p className="text-center text-red-500">
            {error || 'Producto no encontrado'}
          </p>
        ) : (
          <div className="bg-white rounded-2xl shadow-md overflow-hidden">

            {/* Imagen del producto */}
            {producto.imagen &&
            producto.imagen.includes('instagram') ? (
              <a
                href={producto.imagen}
                target="_blank"
                rel="noreferrer"
                className="w-full h-64 flex items-center justify-center bg-gray-100 hover:bg-gray-200 transition"
              >
                <span className="text-gray-500 font-semibold">
                  📷 Ver imagen
                </span>
              </a>
            ) : (
              <img
                src={
                  producto.imagen ||
                  'https://via.placeholder.com/600x400?text=Sin+imagen'
                }
                alt={producto.nombre}
                className="w-full h-64 object-contain"
              />
            )}

            <div className="p-6">

              {/* Tipo de producto */}
              <div className="flex flex-wrap gap-2 mb-3">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    producto.es_novedad
                      ? 'bg-pink-100 text-pink-600'
                      : 'bg-cyan-100 text-cyan-700'
                  }`}
                >
                  {producto.es_novedad
                    ? 'Novedad'
                    : 'Catálogo'}
                </span>

                {producto.en_subasta && (
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-700">
                    En subasta
                  </span>
                )}

                {producto.categoria && (
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-600">
                    {producto.categoria}
                  </span>
                )}
              </div>

              <h1 className="text-3xl font-bold text-gray-800">
                {producto.nombre}
              </h1>

              <p className="text-gray-500 mt-2">
                {producto.descripcion}
              </p>

              {/* Precio */}
              <div className="mt-4">
                <span
                  className="text-3xl font-bold"
                  style={{ color: '#FF4DB8' }}
                >
                  {formatearPrecio(producto.precio)}
                </span>
              </div>

              {/* Información exclusiva de novedades */}
              {producto.puede_reservar && (
                <div className="mt-4 bg-pink-50 rounded-xl p-4">
                  <p className="font-bold text-pink-600">
                    Producto a pedido
                  </p>

                  <p className="text-sm text-gray-600 mt-2">
                    Reservalo abonando una seña del 10%.
                    El saldo se abona cuando recibamos
                    el producto.
                  </p>

                  <p className="mt-3 font-semibold text-gray-700">
                    Seña: {
                      formatearPrecio(
                        producto.precio * 0.10
                      )
                    }
                  </p>

                  <p className="text-sm text-gray-500 mt-1">
                    Saldo restante: {
                      formatearPrecio(
                        producto.precio * 0.90
                      )
                    }
                  </p>
                </div>
              )}

              {producto.puede_comprar && (
                <p className="mt-3 text-sm font-semibold text-green-600">
                  Disponible para compra
                </p>
              )}

              {producto.en_subasta && (
                <p className="mt-3 text-sm font-semibold text-purple-700">
                  Este producto está participando en
                  una subasta. Consultá la subasta
                  para conocer el precio actual.
                </p>
              )}

              {mensaje && (
                <p
                  role="status"
                  className="text-green-600 mt-4 font-semibold"
                >
                  {mensaje}
                </p>
              )}

              {error && (
                <p
                  role="alert"
                  className="text-red-500 mt-4"
                >
                  {error}
                </p>
              )}

              {renderizarAccion()}

              {mensaje &&
                producto.es_novedad &&
                producto.estado === 'reservado' && (
                  <button
                    onClick={() =>
                      navigate('/mis-reservas')
                    }
                    className="mt-3 w-full py-3 rounded-xl font-bold border-2 border-pink-300 text-pink-600 hover:bg-pink-50"
                  >
                    Ir a mis reservas
                  </button>
                )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default ProductDetail

