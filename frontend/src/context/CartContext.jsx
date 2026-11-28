
import {
  createContext,
  useContext,
  useEffect,
  useState
} from 'react'

import api from '../api'

const CartContext = createContext()

const CART_KEY = 'picusin_cart'

function obtenerCarritoGuardado() {
  try {
    const carrito = JSON.parse(
      localStorage.getItem(CART_KEY)
    )

    return Array.isArray(carrito) ? carrito : []
  } catch {
    return []
  }
}

export function CartProvider({ children }) {
  const [carrito, setCarrito] = useState(
    obtenerCarritoGuardado
  )

  useEffect(() => {
    localStorage.setItem(
      CART_KEY,
      JSON.stringify(carrito)
    )
  }, [carrito])

  async function agregarAlCarrito(producto) {
    if (!producto?.id) {
      throw new Error('Producto no válido')
    }

    // Consultar la disponibilidad actual del producto
    const respuesta = await api.get(
      `/api/productos/${producto.id}`
    )

    const productoActual = respuesta.data

    if (productoActual.en_subasta) {
      throw new Error(
        'Este producto está participando en una subasta'
      )
    }

    if (productoActual.bloqueado_por_subasta) {
      throw new Error(
        'Este producto está bloqueado por una subasta'
      )
    }

    if (
      productoActual.es_novedad ||
      productoActual.es_preventa
    ) {
      throw new Error(
        'Este producto únicamente admite reservas'
      )
    }

    if (
      productoActual.puede_comprar !== true ||
      !productoActual.activo ||
      productoActual.estado !== 'disponible' ||
      productoActual.stock < 1
    ) {
      throw new Error(
        'El producto ya no está disponible para comprar'
      )
    }

    setCarrito(actual => {
      const existe = actual.some(
        item => item.id === productoActual.id
      )

      // No duplicar productos
      if (existe) return actual

      return [
        ...actual,
        {
          id: productoActual.id,
          nombre: productoActual.nombre,
          precio: productoActual.precio,
          imagen: productoActual.imagen,
          cantidad: 1
        }
      ]
    })
  }

  function quitarDelCarrito(productoId) {
    setCarrito(actual =>
      actual.filter(
        item => item.id !== productoId
      )
    )
  }

  function vaciarCarrito() {
    setCarrito([])
  }

  const total = carrito.reduce(
    (acumulado, item) =>
      acumulado + item.precio * item.cantidad,
    0
  )

  return (
    <CartContext.Provider
      value={{
        carrito,
        total,
        agregarAlCarrito,
        quitarDelCarrito,
        vaciarCarrito
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  return useContext(CartContext)
}

