
import { useState, useEffect } from 'react'
import api from '../api'
import Navbar from './Navbar'
import ProductCard from './ProductCard'

const categoriasBase = [
  'Todas',
  'Figuras',
  'Peluches',
  'TCG',
  'Revistas',
  'Mangas',
  'Artbooks y guías',
  'Música',
  'Gachapones',
  'Otros'
]

const normalizarTexto = (texto) =>
  String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

function ListadoProductos({ esNovedad = false }) {
  const [productos, setProductos] = useState([])
  const [categoriaSeleccionada, setCategoriaSeleccionada] =
    useState('Todas')

  const [busqueda, setBusqueda] = useState('')
  const [orden, setOrden] = useState('original')
  const [soloDisponibles, setSoloDisponibles] = useState(false)

  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    let activo = true

    setCargando(true)
    setError(false)
    setBusqueda('')
    setCategoriaSeleccionada('Todas')
    setOrden('original')
    setSoloDisponibles(false)

    api.get('/api/productos')
      .then(response => {
        if (!activo) return

        const listado = response.data.filter(
          producto =>
            Boolean(producto.es_novedad) === esNovedad
        )

        setProductos(listado)
      })
      .catch(error => {
        if (!activo) return

        console.error('Error al cargar productos:', error)
        setError(true)
      })
      .finally(() => {
        if (activo) setCargando(false)
      })

    return () => {
      activo = false
    }
  }, [esNovedad])

  // Conservar las categorías originales y agregar
  // las nuevas categorías creadas por el administrador
  const categorias = [
    ...new Set([
      ...categoriasBase,
      ...productos
        .map(producto => producto.categoria)
        .filter(Boolean)
    ])
  ]

  // Aplicar búsqueda, categoría y disponibilidad
  const productosFiltrados = productos.filter(producto => {
    const coincideBusqueda = normalizarTexto(
      producto.nombre
    ).includes(normalizarTexto(busqueda.trim()))

    const coincideCategoria =
      categoriaSeleccionada === 'Todas' ||
      producto.categoria === categoriaSeleccionada

    const coincideDisponibilidad =
      !soloDisponibles ||
      (
        esNovedad
          ? producto.puede_reservar === true
          : producto.puede_comprar === true
      )

    return (
      coincideBusqueda &&
      coincideCategoria &&
      coincideDisponibilidad
    )
  })

  // Ordenar los resultados
  productosFiltrados.sort((a, b) => {
    if (orden === 'menor') {
      return Number(a.precio) - Number(b.precio)
    }

    if (orden === 'mayor') {
      return Number(b.precio) - Number(a.precio)
    }

    if (orden === 'nombre') {
      return a.nombre.localeCompare(b.nombre, 'es')
    }

    return 0
  })

  const limpiarFiltros = () => {
    setBusqueda('')
    setCategoriaSeleccionada('Todas')
    setOrden('original')
    setSoloDisponibles(false)
  }

  const hayFiltros =
    busqueda !== '' ||
    categoriaSeleccionada !== 'Todas' ||
    orden !== 'original' ||
    soloDisponibles

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <main className="container mx-auto px-4 py-8">
        <h1
          className="text-4xl font-bold text-center mb-2"
          style={{ color: '#FF4DB8' }}
        >
          {esNovedad
            ? 'Novedades'
            : 'Nuestro catálogo'}
        </h1>

        <p className="text-center text-gray-500 mb-8">
          {esNovedad
            ? 'Descubrí y reservá los productos disponibles a pedido'
            : 'Descubrí todos los productos de Picusín Mangas'}
        </p>

        {/* Buscador */}
        <div className="max-w-2xl mx-auto mb-6">
          <div className="relative">
            <input
              type="text"
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
              placeholder={
                esNovedad
                  ? 'Buscar novedades...'
                  : 'Buscar productos...'
              }
              aria-label="Buscar por nombre"
              className="w-full border-2 border-gray-200 rounded-full px-5 py-3 pr-12 bg-white outline-none focus:border-pink-400 transition-colors"
            />

            {busqueda && (
              <button
                type="button"
                onClick={() => setBusqueda('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 text-xl"
              >
                ×
              </button>
            )}
          </div>
        </div>

        {/* Categorías */}
        <div className="flex flex-wrap justify-center gap-3 mb-6">
          {categorias.map(categoria => (
            <button
              key={categoria}
              type="button"
              onClick={() =>
                setCategoriaSeleccionada(categoria)
              }
              aria-pressed={
                categoriaSeleccionada === categoria
              }
              className="px-5 py-2 rounded-full font-semibold transition-all duration-200 hover:opacity-90"
              style={{
                backgroundColor:
                  categoriaSeleccionada === categoria
                    ? '#FF4DB8'
                    : '#FFFFFF',
                color:
                  categoriaSeleccionada === categoria
                    ? '#FFFFFF'
                    : '#555555',
                border: `2px solid ${
                  categoriaSeleccionada === categoria
                    ? '#FF4DB8'
                    : '#4DD9E8'
                }`
              }}
            >
              {categoria}
            </button>
          ))}
        </div>

        {/* Disponibilidad y ordenamiento */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-xl shadow-sm p-4 mb-6">
          <label className="flex items-center gap-2 cursor-pointer text-gray-700">
            <input
              type="checkbox"
              checked={soloDisponibles}
              onChange={e =>
                setSoloDisponibles(e.target.checked)
              }
              className="w-4 h-4 accent-pink-500"
            />

            {esNovedad
              ? 'Solo disponibles para reservar'
              : 'Solo disponibles para comprar'}
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={orden}
              onChange={e => setOrden(e.target.value)}
              aria-label="Ordenar productos"
              className="border border-gray-200 rounded-lg px-4 py-2 bg-white text-sm text-gray-700 outline-none focus:border-cyan-400"
            >
              <option value="original">Orden original</option>
              <option value="menor">Menor precio</option>
              <option value="mayor">Mayor precio</option>
              <option value="nombre">Nombre A-Z</option>
            </select>

            {hayFiltros && (
              <button
                type="button"
                onClick={limpiarFiltros}
                className="text-sm font-semibold text-pink-600 hover:underline"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        </div>

        {/* Resultados */}
        {cargando ? (
          <p className="text-center text-gray-400">
            Cargando productos...
          </p>
        ) : error ? (
          <p className="text-center text-red-500">
            No se pudieron cargar los productos.
            Intentá nuevamente.
          </p>
        ) : (
          <>
            <p className="text-sm text-gray-500 mb-4">
              Mostrando {productosFiltrados.length} de{' '}
              {productos.length} productos
            </p>

            {productosFiltrados.length === 0 ? (
              <div className="bg-white rounded-2xl shadow-sm p-10 text-center">
                <p className="text-lg font-semibold text-gray-600">
                  No se encontraron productos
                </p>

                <p className="text-sm text-gray-400 mt-2">
                  Probá con otro nombre o modificá los filtros.
                </p>

                {hayFiltros && (
                  <button
                    type="button"
                    onClick={limpiarFiltros}
                    className="mt-4 px-5 py-2 rounded-full text-white font-semibold"
                    style={{ backgroundColor: '#4DD9E8' }}
                  >
                    Limpiar filtros
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {productosFiltrados.map(producto => (
                  <ProductCard
                    key={producto.id}
                    producto={producto}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}

export default ListadoProductos
