import { useEffect, useRef, useState } from 'react'
import api from '../../api'
import CuentaRegresiva, {
  obtenerEstadoSubasta,
  textosEstadoSubasta,
  coloresEstadoSubasta
} from '../CuentaRegresiva'

import useConsultaPeriodica from '../../hooks/useConsultaPeriodica'
import useReloj from '../../hooks/useReloj'

function AdminSubastas({ mostrarMensaje, pedirConfirmacion }) {
  const {
    datos: datosSubastas,
    cargando: cargandoSubastas,
    error: errorSubastas,
    actualizar: cargarSubastas
  } = useConsultaPeriodica('/api/subastas')

  const subastas = datosSubastas ?? []
  const reloj = useReloj()
  const [productosDisponibles, setProductosDisponibles] = useState([])
  const [busquedaProducto, setBusquedaProducto] = useState('')
  const [cargandoProductos, setCargandoProductos] = useState(false)
  const [errorProductos, setErrorProductos] = useState(false)

  // Búsqueda y filtros
  const [busqueda, setBusqueda] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('todos')

  // Crear subasta
  const [mostrarFormularioSubasta, setMostrarFormularioSubasta] = useState(false)
  const [productoSubasta, setProductoSubasta] = useState('')
  const [precioBaseSubasta, setPrecioBaseSubasta] = useState('')
  const [fechaInicioSubasta, setFechaInicioSubasta] = useState('')
  const [fechaFinSubasta, setFechaFinSubasta] = useState('')

  // Extender subasta
  const [subastaAExtender, setSubastaAExtender] = useState(null)
  const [nuevaFechaFin, setNuevaFechaFin] = useState('')
  const formularioExtenderRef = useRef(null)

  const obtenerAhoraArgentina = (momento) =>
    new Date(momento - 3 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 16)

  const ahora = obtenerAhoraArgentina(reloj)

  // Cargar únicamente productos aptos para subastar
  useEffect(() => {
    if (!mostrarFormularioSubasta) return

    let activo = true

    setCargandoProductos(true)
    setErrorProductos(false)
    setProductosDisponibles([])
    setBusquedaProducto('')
    setProductoSubasta('')

    api.get('/api/subastas/productos-disponibles')
      .then((respuesta) => {
        if (activo) {
          setProductosDisponibles(respuesta.data)
        }
      })
      .catch(() => {
        if (activo) {
          setErrorProductos(true)
        }
      })
      .finally(() => {
        if (activo) {
          setCargandoProductos(false)
        }
      })

    return () => {
      activo = false
    }
  }, [mostrarFormularioSubasta])

  // Validar creación
  const validarSubasta = () => {
    if (!productoSubasta) {
      mostrarMensaje('Seleccioná un producto para la subasta', 'error')
      return false
    }

    if (
      cargandoProductos ||
      errorProductos ||
      !productosDisponibles.some(
        (p) => String(p.id) === productoSubasta
      )
    ) {
      mostrarMensaje(
        'Seleccioná un producto apto para subastar',
        'error'
      )
      return false
    }

    if (
      !precioBaseSubasta ||
      !Number.isFinite(Number(precioBaseSubasta)) ||
      Number(precioBaseSubasta) <= 0
    ) {
      mostrarMensaje('El precio base debe ser mayor que cero', 'error')
      return false
    }

    if (!fechaInicioSubasta || !fechaFinSubasta) {
      mostrarMensaje(
        'Completá las fechas y horas de inicio y finalización',
        'error'
      )
      return false
    }

    if (fechaInicioSubasta < obtenerAhoraArgentina(Date.now())) {
      mostrarMensaje(
        'La fecha y hora de inicio no pueden ser anteriores al momento actual',
        'error'
      )
      return false
    }

    if (fechaFinSubasta <= fechaInicioSubasta) {
      mostrarMensaje(
        'La fecha y hora de finalización deben ser posteriores al inicio',
        'error'
      )
      return false
    }
    return true
  }

  // Crear subasta
  const handleCrearSubasta = async () => {
    if (!validarSubasta()) return

    try {
      await api.post('/api/subastas', null, {
        params: {
          product_id: Number(productoSubasta),
          precio_base: Number(precioBaseSubasta),
          fecha_inicio: `${fechaInicioSubasta}:00-03:00`,
          fecha_fin: `${fechaFinSubasta}:00-03:00`,
        },
      })

      await cargarSubastas()

      mostrarMensaje('Subasta creada correctamente')
      setMostrarFormularioSubasta(false)
      setProductoSubasta('')
      setPrecioBaseSubasta('')
      setFechaInicioSubasta('')
      setFechaFinSubasta('')
    } catch (error) {
      mostrarMensaje(
        error.response?.data?.detail || 'Error al crear la subasta',
        'error'
      )
    }
  }

  // Extender subasta
  const handleExtenderSubasta = async () => {
    if (!subastaAExtender || !nuevaFechaFin) {
      mostrarMensaje('Seleccioná una nueva fecha de finalización', 'error')
      return
    }

    const fechaActual = String(subastaAExtender.fecha_fin).slice(0, 16)

    if (nuevaFechaFin <= fechaActual) {
      mostrarMensaje(
        'La nueva fecha debe ser posterior a la fecha de finalización actual',
        'error'
      )
      return
    }

    try {
      await api.put(
        `/api/subastas/${subastaAExtender.id}/extender`,
        null,
        {
          params: {
            fecha_fin: `${nuevaFechaFin}:00-03:00`
          }
        }
      )

      await cargarSubastas()

      mostrarMensaje('Subasta extendida correctamente')
      setSubastaAExtender(null)
      setNuevaFechaFin('')
    } catch (error) {
      console.error('Error al extender la subasta:', error)

      mostrarMensaje(
        error.response?.data?.detail
          ? `Error: ${error.response.data.detail}`
          : error.response
            ? `Error HTTP ${error.response.status}`
            : 'No se pudo conectar con el backend',
        'error'
      )
    }
  }


  // Cancelar subasta conservando su historial
  const handleCancelarSubasta = async (id) => {
    await api.put(`/api/subastas/${id}/cancelar`)
    await cargarSubastas()

    if (subastaAExtender?.id === id) {
      setSubastaAExtender(null)
      setNuevaFechaFin('')
    }

    setMostrarFormularioSubasta(false)

    mostrarMensaje('Subasta cancelada correctamente')
  }

  // Eliminar subasta sin pujas ni operaciones asociadas
  const handleEliminarSubasta = async (id) => {
    await api.delete(`/api/subastas/${id}`)
    await cargarSubastas()

    if (subastaAExtender?.id === id) {
      setSubastaAExtender(null)
      setNuevaFechaFin('')
    }

    setMostrarFormularioSubasta(false)

    mostrarMensaje('Subasta eliminada correctamente')
  }

  // Normalizar texto para buscar sin distinguir tildes
  const normalizarTexto = (texto) =>
    String(texto ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')

  // Filtrar productos del formulario de creación
  const productosFiltrados = productosDisponibles.filter((p) =>
    normalizarTexto(p.nombre).includes(
      normalizarTexto(busquedaProducto.trim())
    )
  )

  // Filtrar subastas
  const subastasFiltradas = subastas.filter((s) => {
    const texto = normalizarTexto(busqueda.trim())

    const coincideBusqueda =
      normalizarTexto(s.producto).includes(texto) ||
      String(s.id).includes(texto)

    const coincideEstado =
      filtroEstado === 'todos' ||
      obtenerEstadoSubasta(s, reloj) === filtroEstado

    return coincideBusqueda && coincideEstado
  })

  // Obtener los estados existentes
  const estados = [
    'programada',
    'en_curso',
    'finalizando',
    'finalizada',
    'cancelada'
  ]

  // Limpiar filtros
  const limpiarFiltros = () => {
    setBusqueda('')
    setFiltroEstado('todos')
  }

  const hayFiltros =
    busqueda !== '' || filtroEstado !== 'todos'

  const formatearFechaHora = (fecha) => {
    if (!fecha) return '-'

    const fechaArgentina = new Date(`${fecha}-03:00`)

    return fechaArgentina.toLocaleString('es-AR', {
      timeZone: 'America/Argentina/Buenos_Aires',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })
  }

  return (
    <div>
      <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
        <h2 className="text-xl font-bold text-gray-700">
          Subastas ({subastas.length})
        </h2>

        <button
          type="button"
          onClick={() => setMostrarFormularioSubasta((prev) => !prev)}
          className="px-4 py-2 rounded-lg bg-pink-100 text-pink-700 hover:bg-pink-200 font-semibold transition-colors"
        >
          {mostrarFormularioSubasta ? 'Cerrar formulario' : '+ Crear subasta'}
        </button>
      </div>

      {/* Formulario para extender */}
      {subastaAExtender && (
        <div
          ref={formularioExtenderRef}
          className="mb-6 bg-white rounded-2xl shadow-sm border border-cyan-100 p-6"
        >
          <h3 className="text-lg font-semibold text-gray-700 mb-2">
            Extender subasta #{subastaAExtender.id}
          </h3>

          <p className="text-sm text-gray-600 mb-2">
            Producto: {subastaAExtender.producto}
          </p>

          <p className="text-sm text-gray-600 mb-4">
            Fecha de finalización actual:{' '}
            {String(subastaAExtender.fecha_fin).slice(0, 16)}
          </p>

          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
            <div className="w-full sm:w-auto">
              <label className="block text-sm font-medium text-gray-600 mb-1">
                Nueva fecha de finalización
              </label>

              <input
                type="datetime-local"
                min={String(subastaAExtender.fecha_fin).slice(0, 16)}
                value={nuevaFechaFin}
                onChange={(e) => setNuevaFechaFin(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2"
                required
              />
            </div>

            <button
              type="button"
              onClick={handleExtenderSubasta}
              disabled={
                !nuevaFechaFin ||
                nuevaFechaFin <= String(subastaAExtender.fecha_fin).slice(0, 16)
              }
              className="px-4 py-2 rounded-lg bg-cyan-100 text-cyan-700 hover:bg-cyan-200 disabled:opacity-50 disabled:cursor-not-allowed font-semibold transition-colors"
            >
              Guardar fecha
            </button>

            <button
              type="button"
              onClick={() => {
                setSubastaAExtender(null)
                setNuevaFechaFin('')
              }}
              className="px-4 py-2 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 font-semibold transition-colors"
            >
              Cancelar
            </button>
          </div>

          {nuevaFechaFin &&
            nuevaFechaFin <= String(subastaAExtender.fecha_fin).slice(0, 16) && (
              <p className="text-sm text-red-600 mt-2">
                La nueva fecha debe ser posterior a la fecha actual de finalización.
              </p>
            )}
        </div>
      )}

      {/* Formulario de creación */}
      {mostrarFormularioSubasta && (
        <div className="bg-white rounded-2xl shadow-sm p-6 mb-6">
          <h3 className="text-lg font-bold text-gray-700 mb-4">
            Crear nueva subasta
          </h3>

          <form className="grid grid-cols-1 md:grid-cols-2 gap-4">

          <div className="md:col-span-2">
            <label
              htmlFor="buscar-producto-subasta"
              className="block text-sm font-semibold text-gray-600 mb-1"
            >
              Buscar producto
            </label>

            <div className="flex gap-2 mb-2">
              <input
                id="buscar-producto-subasta"
                type="text"
                value={busquedaProducto}
                onChange={(e) => {
                  setBusquedaProducto(e.target.value)
                  setProductoSubasta('')
                }}
                placeholder="Buscar por nombre del producto..."
                disabled={cargandoProductos || errorProductos}
                className="flex-1 min-w-0 border border-gray-300 rounded-lg px-3 py-2 outline-none focus:border-cyan-400 disabled:bg-gray-100"
              />

              {busquedaProducto && (
                <button
                  type="button"
                  onClick={() => {
                    setBusquedaProducto('')
                    setProductoSubasta('')
                  }}
                  className="px-4 py-2 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 font-semibold"
                >
                  Limpiar
                </button>
              )}
            </div>

            {cargandoProductos ? (
              <p className="text-sm text-gray-500 mb-3">
                Cargando productos disponibles...
              </p>
            ) : errorProductos ? (
              <p className="text-sm text-red-600 mb-3">
                No se pudieron cargar los productos.
                Cerrá y volvé a abrir el formulario.
              </p>
            ) : (
              <p className="text-sm text-gray-500 mb-3">
                Mostrando {productosFiltrados.length} de{' '}
                {productosDisponibles.length} productos aptos para subastar
              </p>
            )}

            <label
              htmlFor="producto-subasta"
              className="block text-sm font-semibold text-gray-600 mb-1"
            >
              Producto
            </label>

            <select
              id="producto-subasta"
              value={productoSubasta}
              onChange={(e) => setProductoSubasta(e.target.value)}
              disabled={
                cargandoProductos ||
                errorProductos ||
                productosFiltrados.length === 0
              }
              className="w-full border border-gray-300 rounded-lg px-3 py-2 disabled:bg-gray-100"
              required
            >
              <option value="">
                {cargandoProductos
                  ? 'Cargando productos...'
                  : productosFiltrados.length === 0
                    ? 'No hay productos disponibles'
                    : 'Seleccioná un producto'}
              </option>

              {productosFiltrados.map((p) => (
                <option key={p.id} value={p.id}>
                  #{p.id} - {p.nombre}
                </option>
              ))}
            </select>

            {!cargandoProductos &&
              !errorProductos &&
              productosFiltrados.length === 0 && (
                <p className="text-sm text-gray-500 mt-2">
                  {productosDisponibles.length === 0
                    ? 'Actualmente no hay productos aptos para subastar.'
                    : 'No se encontraron productos con ese nombre.'}
                </p>
              )}

            {productoSubasta && (
              <div className="mt-3 p-3 rounded-lg bg-cyan-50">
                <p className="text-sm font-semibold text-cyan-800">
                  Precio de catálogo: ${
                    Number(
                      productosDisponibles.find(
                        (p) => String(p.id) === productoSubasta
                      )?.precio ?? 0
                    ).toLocaleString('es-AR')
                  }
                </p>
              </div>
            )}
          </div>
            <div>
              <label className="block text-sm font-semibold text-gray-600 mb-1">
                Precio base ($)
              </label>

              <input
                type="number"
                min="1"
                step="0.01"
                value={precioBaseSubasta}
                onChange={(e) => setPrecioBaseSubasta(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2"
                placeholder="Ej. 50000"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-600 mb-1">
                Fecha y hora de inicio
              </label>

              <input
                type="datetime-local"
                min={ahora}
                value={fechaInicioSubasta}
                onChange={(e) => {
                  setFechaInicioSubasta(e.target.value)

                  if (
                    fechaFinSubasta &&
                    e.target.value >= fechaFinSubasta
                  ) {
                    setFechaFinSubasta('')
                  }
                }}
                className="w-full border border-gray-300 rounded-lg px-3 py-2"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-600 mb-1">
                Fecha y hora de finalización
              </label>

              <input
                type="datetime-local"
                min={fechaInicioSubasta || ahora}
                value={fechaFinSubasta}
                onChange={(e) => setFechaFinSubasta(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2"
                required
              />
            </div>

            <p className="md:col-span-2 text-sm text-gray-500">
              Todas las fechas y horas corresponden al horario argentino (UTC-3).
            </p>


            <div className="md:col-span-2 flex justify-end">
              <button
                type="button"
                onClick={handleCrearSubasta}
                disabled={
                  cargandoProductos ||
                  errorProductos ||
                  !productoSubasta
                }
                className="px-5 py-2 rounded-lg bg-cyan-100 text-cyan-700 hover:bg-cyan-200 font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Crear subasta
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Buscador y filtros */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <input
          type="text"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por ID o nombre del producto..."
          aria-label="Buscar subastas"
          className="flex-1 px-4 py-2 border border-gray-200 rounded-lg bg-white outline-none focus:border-cyan-400"
        />

        <select
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
          aria-label="Filtrar subastas por estado"
          className="px-4 py-2 border border-gray-200 rounded-lg bg-white outline-none focus:border-cyan-400"
        >
          <option value="todos">Todos los estados</option>

          {estados.map((estado) => (
            <option key={estado} value={estado}>
              {textosEstadoSubasta[estado]}
            </option>
          ))}
        </select>

        {hayFiltros && (
          <button
            type="button"
            onClick={limpiarFiltros}
            className="px-4 py-2 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 font-semibold text-sm transition-colors"
          >
            Limpiar filtros
          </button>
        )}
      </div>

      {/* Contador de resultados */}
      <p className="text-sm text-gray-500 mb-3">
        Mostrando {subastasFiltradas.length} de {subastas.length} subastas
      </p>

      {errorSubastas && (
        <div className="bg-red-50 text-red-600 rounded-xl p-3 mb-4">
          {errorSubastas}
        </div>
      )}

      {cargandoSubastas && (
        <p className="text-sm text-gray-500 mb-4">
          Cargando subastas...
        </p>
      )}

      {/* Tabla de subastas */}
      <div className="bg-white rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full">
          <thead style={{ backgroundColor: '#4DD9E8' }}>
            <tr>
              <th className="text-left px-4 py-3 text-white">ID</th>
              <th className="text-left px-4 py-3 text-white">Producto</th>
              <th className="text-left px-4 py-3 text-white">Precio base</th>
              <th className="text-left px-4 py-3 text-white">Precio actual</th>
              <th className="text-left px-4 py-3 text-white">Inicio</th>
              <th className="text-left px-4 py-3 text-white">Fin</th>
              <th className="text-left px-4 py-3 text-white">Estado</th>
              <th className="text-left px-4 py-3 text-white">Pujas</th>
              <th className="text-left px-4 py-3 text-white">Ganador</th>
              <th className="text-left px-4 py-3 text-white">Acciones</th>
            </tr>
          </thead>

          <tbody>
            {subastasFiltradas.map((s, i) => (
              <tr
                key={s.id}
                className={i % 2 === 0 ? 'bg-gray-50' : 'bg-white'}
              >
                <td className="px-4 py-3">{s.id}</td>

                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    {s.imagen && (
                      <img
                        src={s.imagen}
                        alt={s.producto}
                        className="w-12 h-12 object-cover rounded-lg"
                      />
                    )}
                    <span>{s.producto}</span>
                  </div>
                </td>

                <td className="px-4 py-3">
                  ${Number(s.precio_base).toLocaleString('es-AR')}
                </td>

                <td className="px-4 py-3 font-semibold">
                  ${Number(s.precio_actual).toLocaleString('es-AR')}
                </td>

                <td className="px-4 py-3">{formatearFechaHora(s.fecha_inicio)}</td>
                <td className="px-4 py-3">
                  {formatearFechaHora(s.fecha_fin)}

                  {(
                    obtenerEstadoSubasta(s, reloj) === 'en_curso' ||
                    obtenerEstadoSubasta(s, reloj) === 'programada'
                  ) && (
                    <CuentaRegresiva subasta={s} compacto />
                  )}
                </td>

                <td className="px-4 py-3">
                  <span
                    className={`px-2 py-1 rounded-full text-xs font-semibold ${
                      coloresEstadoSubasta[
                        obtenerEstadoSubasta(s, reloj)
                      ]
                    }`}
                  >
                    {
                      textosEstadoSubasta[
                        obtenerEstadoSubasta(s, reloj)
                      ]
                    }
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${
                      s.cantidad_pujas > 0
                        ? 'bg-cyan-100 text-cyan-700'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {s.cantidad_pujas ?? '—'}
                  </span>
                </td>                
                <td className="px-4 py-3">
                  {s.estado === 'finalizada' ? (
                    s.ganador_id ? (
                      <span className="font-semibold text-green-700">
                        {s.ganador_nombre || 'Nombre no disponible'}
                      </span>
                    ) : (
                      <span className="text-gray-500">
                        Sin ganador
                      </span>
                    )
                  ) : (
                    <span className="text-gray-400">—</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-col items-start gap-2">

                    {/* Ver detalle de la subasta */}
                    <a
                      href={`/subasta/${s.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-lg text-sm font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors"
                    >
                      Ver detalle
                    </a>

                    {/* Extender y cancelar subastas vigentes */}
                    {s.puede_cancelar === true &&
                      ['programada', 'en_curso'].includes(
                        obtenerEstadoSubasta(s, reloj)
                      ) && (
                        <>

                          <button
                            type="button"
                            onClick={() => {
                              setSubastaAExtender(s)
                              setNuevaFechaFin('')
                              mostrarMensaje('')

                              setTimeout(() => {
                                formularioExtenderRef.current?.scrollIntoView({
                                  behavior: 'smooth',
                                  block: 'center'
                                })
                              }, 100)
                            }}
                            className="px-3 py-2 rounded-lg text-sm font-semibold bg-cyan-100 text-cyan-700 hover:bg-cyan-200 transition-colors"
                          >
                            Extender
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              pedirConfirmacion({
                                titulo: 'Cancelar subasta',
                                mensaje: `¿Seguro que querés cancelar la subasta #${s.id} de "${s.producto}"? El producto volverá a estar disponible y se conservará el historial de pujas.`,
                                textoBoton: 'Sí, cancelar subasta',
                                accion: () => handleCancelarSubasta(s.id)
                              })
                            }
                            className="px-3 py-2 rounded-lg text-sm font-semibold bg-amber-100 text-amber-700 hover:bg-amber-200 transition-colors"
                          >
                            Cancelar
                          </button>

                        </>
                      )}

                    {/* Eliminar únicamente si el backend lo permite */}
                    {s.puede_eliminar === true &&
                      obtenerEstadoSubasta(s, reloj) !== 'finalizando' && (
                        <button
                          type="button"
                          onClick={() =>
                            pedirConfirmacion({
                              titulo: 'Eliminar subasta',
                              mensaje: `¿Seguro que querés eliminar la subasta #${s.id} de "${s.producto}"? Esta acción es permanente y no se puede deshacer.`,
                              textoBoton: 'Sí, eliminar subasta',
                              accion: () => handleEliminarSubasta(s.id)
                            })
                          }
                          className="px-3 py-2 rounded-lg text-sm font-semibold bg-rose-100 text-rose-600 hover:bg-rose-200 transition-colors"
                        >
                          Eliminar
                        </button>
                      )}

                    {/* Informar por qué no puede eliminarse */}
                    {s.puede_eliminar === false &&
                      s.cantidad_pujas > 0 && (
                        <span className="text-xs text-gray-500 max-w-40">
                          Historial de pujas protegido
                        </span>
                      )}

                    {obtenerEstadoSubasta(s, reloj) === 'finalizando' && (
                      <span className="text-xs text-gray-500">
                        Procesando resultado...
                      </span>
                    )}

                  </div>
                </td>
              </tr>
            ))}

            {!cargandoSubastas && subastasFiltradas.length === 0 && (
              <tr>
                <td colSpan="10" className="text-center px-4 py-8 text-gray-400">
                  {subastas.length === 0
                    ? 'No hay subastas para mostrar.'
                    : 'No se encontraron subastas con los filtros seleccionados.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default AdminSubastas
