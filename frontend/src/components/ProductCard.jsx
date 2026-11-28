
import { useState } from 'react'
import {
  useNavigate,
  useLocation
} from 'react-router-dom'

import { useCart } from '../context/CartContext'

function ProductCard({ producto }) {
  const navigate = useNavigate()
  const location = useLocation()

  const {
    carrito,
    agregarAlCarrito
  } = useCart()

  const [agregando, setAgregando] = useState(false)
  const [error, setError] = useState('')

  const yaEstaEnCarrito = carrito.some(
    item => item.id === producto.id
  )

  const formatearPrecio = precio =>
    Number(precio).toLocaleString('es-AR', {
      style: 'currency',
      currency: 'ARS'
    })

  function verProducto() {
    navigate(`/producto/${producto.id}`, {
      state: {
        volverA:
          location.pathname +
          location.search +
          location.hash
      }
    })
  }

  async function handleAgregar() {
    if (agregando || yaEstaEnCarrito) return

    setError('')
    setAgregando(true)

    try {
      await agregarAlCarrito(producto)
    } catch (error) {
      setError(
        error.response?.data?.detail ||
        error.message ||
        'No se pudo agregar el producto'
      )
    } finally {
      setAgregando(false)
    }
  }

  function renderizarAccion() {
    // Producto participando en una subasta
    if (producto.en_subasta) {
      return (
        <button
          onClick={() =>
            navigate(`/subasta/${producto.subasta_id}`)
          }
          className="w-full mt-3 px-4 py-2 rounded-full text-white font-semibold hover:opacity-90"
          style={{ backgroundColor: '#9333EA' }}
        >
          Ver subasta
        </button>
      )
    }

    // Producto disponible para compra directa
    if (producto.puede_comprar) {
      return (
        <button
          onClick={handleAgregar}
          disabled={yaEstaEnCarrito || agregando}
          className="w-full mt-3 px-4 py-2 rounded-full text-white font-semibold hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ backgroundColor: '#FF4DB8' }}
        >
          {agregando
            ? 'Agregando...'
            : yaEstaEnCarrito
              ? 'Agregado al carrito'
              : 'Agregar al carrito'}
        </button>
      )
    }

    // Novedad disponible para reservar
    if (producto.puede_reservar) {
      return (
        <button
          onClick={verProducto}
          className="w-full mt-3 px-4 py-2 rounded-full text-white font-semibold hover:opacity-90"
          style={{ backgroundColor: '#4DD9E8' }}
        >
          Reservar
        </button>
      )
    }

    // Producto no disponible
    let texto = 'No disponible'

    if (producto.estado === 'vendido') {
      texto = 'Vendido'
    } else if (producto.bloqueado_por_subasta) {
      texto = 'No disponible'
    } else if (producto.estado === 'reservado') {
      texto = 'Reservado'
    } else if (
      !producto.es_novedad &&
      producto.stock < 1
    ) {
      texto = 'Sin stock'
    }

    return (
      <button
        disabled
        className="w-full mt-3 px-4 py-2 rounded-full bg-gray-200 text-gray-500 font-semibold cursor-not-allowed"
      >
        {texto}
      </button>
    )
  }

  return (
    <div className="bg-white rounded-2xl shadow-md overflow-hidden hover:shadow-xl transition-shadow duration-300">
      <img
        src={
          producto.imagen ||
          'https://via.placeholder.com/300x200?text=Sin+imagen'
        }
        alt={producto.nombre}
        className="w-full h-48 object-contain"
      />

      <div className="p-4">

        {/* Tipo de producto */}
        <div className="flex flex-wrap gap-2 mb-2">
          {producto.es_novedad && (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-pink-100 text-pink-600">
              Novedad
            </span>
          )}

          {producto.en_subasta && (
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-700">
              En subasta
            </span>
          )}
        </div>

        <h2 className="text-lg font-bold text-gray-800">
          {producto.nombre}
        </h2>

        <p className="text-gray-500 text-sm mt-1">
          {producto.descripcion}
        </p>

        <div className="flex flex-wrap justify-between items-center gap-2 mt-4">
          <span
            className="text-xl font-bold"
            style={{ color: '#FF4DB8' }}
          >
            {formatearPrecio(producto.precio)}
          </span>

          <button
            onClick={verProducto}
            className="px-4 py-2 rounded-full text-white font-semibold hover:opacity-90"
            style={{ backgroundColor: '#4DD9E8' }}
          >
            Ver producto
          </button>
        </div>

        {renderizarAccion()}

        {error && (
          <p
            role="alert"
            className="mt-3 text-sm text-red-500"
          >
            {error}
          </p>
        )}
      </div>
    </div>
  )
}

export default ProductCard

