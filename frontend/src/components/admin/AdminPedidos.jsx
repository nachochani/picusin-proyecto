
import { useState, Fragment } from 'react'
import api from '../../api'
import useConsultaPeriodica from '../../hooks/useConsultaPeriodica'

const textosEstado = {
  pendiente: 'Pendiente de pago',
  pagado: 'Pagado',
  enviado: 'Enviado',
  entregado: 'Entregado',
  cancelado: 'Cancelado'
}

const coloresEstado = {
  pendiente: 'bg-yellow-100 text-yellow-700',
  pagado: 'bg-green-100 text-green-700',
  enviado: 'bg-blue-100 text-blue-700',
  entregado: 'bg-green-100 text-green-700',
  cancelado: 'bg-red-100 text-red-700'
}

const formatearPrecio = (precio) =>
  Number(precio ?? 0).toLocaleString('es-AR', {
    style: 'currency',
    currency: 'ARS'
  })

const formatearFecha = (fecha) =>
  fecha
    ? new Date(fecha).toLocaleString('es-AR')
    : 'Fecha no disponible'

const normalizarTexto = (texto) =>
  String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()

function AdminPedidos({
  mostrarMensaje,
  pedirConfirmacion
}) {
  const {
    datos,
    cargando,
    error,
    actualizar: cargarPedidos
  } = useConsultaPeriodica('/admin/pedidos', 5000)

  const pedidos = datos ?? []

  const [busqueda, setBusqueda] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('todos')
  const [filtroOrigen, setFiltroOrigen] = useState('todos')
  const [pedidoExpandido, setPedidoExpandido] = useState(null)

  // Cantidad de pedidos por estado
  const indicadores = [
    {
      estado: 'pendiente',
      titulo: 'Pendientes de pago',
      color: 'text-yellow-600'
    },
    {
      estado: 'pagado',
      titulo: 'Pagados',
      color: 'text-green-600'
    },
    {
      estado: 'enviado',
      titulo: 'Enviados',
      color: 'text-blue-600'
    },
    {
      estado: 'entregado',
      titulo: 'Entregados',
      color: 'text-green-600'
    }
  ]

  // Cambiar el estado de un pedido
  const handleCambiarEstado = (pedido, estado) => {
    const configuraciones = {
      enviado: {
        titulo: 'Confirmar envío',
        mensaje: `¿Confirmás que despachaste el pedido #${pedido.id} correspondiente a ${pedido.usuario}?`,
        textoBoton: 'Confirmar envío',
        mensajeExito: 'Pedido marcado como enviado'
      },
      entregado: {
        titulo: 'Confirmar entrega',
        mensaje: `¿Confirmás que el cliente recibió el pedido #${pedido.id}?`,
        textoBoton: 'Confirmar entrega',
        mensajeExito: 'Pedido entregado correctamente'
      }
    }

    const config = configuraciones[estado]

    if (!config) return

    pedirConfirmacion({
      titulo: config.titulo,
      mensaje: config.mensaje,
      textoBoton: config.textoBoton,

      accion: async () => {
        await api.put(
          `/admin/pedidos/${pedido.id}/estado`,
          null,
          { params: { estado } }
        )

        mostrarMensaje(config.mensajeExito)

        await cargarPedidos()
      }
    })
  }

  // Aplicar buscador y filtros
  const pedidosFiltrados = pedidos.filter((pedido) => {
    const texto = normalizarTexto(busqueda)

    const coincideBusqueda =
      String(pedido.id).includes(texto) ||
      normalizarTexto(pedido.usuario).includes(texto) ||
      normalizarTexto(pedido.email).includes(texto) ||
      (pedido.items ?? []).some((item) =>
        normalizarTexto(item.nombre).includes(texto)
      )

    const coincideEstado =
      filtroEstado === 'todos' ||
      pedido.estado === filtroEstado

    const coincideOrigen =
      filtroOrigen === 'todos' ||
      pedido.origen === filtroOrigen

    return (
      coincideBusqueda &&
      coincideEstado &&
      coincideOrigen
    )
  })

  const limpiarFiltros = () => {
    setBusqueda('')
    setFiltroEstado('todos')
    setFiltroOrigen('todos')
  }

  const claseAccion =
    'text-cyan-600 hover:text-cyan-800 hover:underline font-semibold text-sm'

  return (
    <div>
      <div className="mb-5">
        <h2 className="text-xl font-bold text-gray-700">
          Pedidos
        </h2>

        <p className="text-sm text-gray-500 mt-1">
          Gestioná las compras del catálogo y las
          subastas adjudicadas.
        </p>
      </div>

      {/* Indicadores */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {indicadores.map((indicador) => (
          <button
            key={indicador.estado}
            type="button"
            onClick={() =>
              setFiltroEstado(
                filtroEstado === indicador.estado
                  ? 'todos'
                  : indicador.estado
              )
            }
            className={`bg-white rounded-xl shadow-sm p-4 text-left border-2 transition-colors ${
              filtroEstado === indicador.estado
                ? 'border-cyan-400'
                : 'border-transparent hover:border-gray-200'
            }`}
          >
            <p className="text-sm text-gray-500">
              {indicador.titulo}
            </p>

            <p
              className={`text-3xl font-bold mt-2 ${indicador.color}`}
            >
              {cargando
                ? '—'
                : pedidos.filter(
                    (p) => p.estado === indicador.estado
                  ).length}
            </p>
          </button>
        ))}
      </div>

      {/* Buscador y filtros */}
      <div className="flex flex-col lg:flex-row gap-3 mb-4">
        <input
          type="text"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por ID, cliente, email o producto..."
          aria-label="Buscar pedidos"
          className="flex-1 px-4 py-2 border border-gray-200 rounded-lg bg-white outline-none focus:border-cyan-400"
        />

        <select
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
          aria-label="Filtrar pedidos por estado"
          className="px-4 py-2 border border-gray-200 rounded-lg bg-white outline-none focus:border-cyan-400"
        >
          <option value="todos">
            Todos los estados
          </option>

          {Object.entries(textosEstado).map(
            ([valor, texto]) => (
              <option key={valor} value={valor}>
                {texto}
              </option>
            )
          )}
        </select>

        <select
          value={filtroOrigen}
          onChange={(e) => setFiltroOrigen(e.target.value)}
          aria-label="Filtrar pedidos por origen"
          className="px-4 py-2 border border-gray-200 rounded-lg bg-white outline-none focus:border-cyan-400"
        >
          <option value="todos">
            Todos los orígenes
          </option>
          <option value="catalogo">
            Catálogo
          </option>
          <option value="subasta">
            Subasta
          </option>
        </select>

        <button
          type="button"
          onClick={limpiarFiltros}
          className="px-4 py-2 rounded-lg bg-gray-100 text-gray-600 hover:bg-gray-200 font-semibold text-sm"
        >
          Limpiar filtros
        </button>
      </div>

      {error && (
        <p className="bg-red-100 text-red-700 p-3 rounded-lg mb-4">
          {error}
        </p>
      )}

      {!cargando && (
        <p className="text-sm text-gray-500 mb-3">
          Mostrando {pedidosFiltrados.length} de{' '}
          {pedidos.length} pedidos
        </p>
      )}

      {/* Tabla de pedidos */}
      <div className="bg-white rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm">

          <thead style={{ backgroundColor: '#4DD9E8' }}>
            <tr>
              {[
                'ID',
                'Cliente',
                'Origen',
                'Productos',
                'Total',
                'Fecha',
                'Estado',
                'Acciones'
              ].map((columna) => (
                <th
                  key={columna}
                  className="text-left px-4 py-3 text-white whitespace-nowrap"
                >
                  {columna}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {cargando ? (
              <tr>
                <td
                  colSpan={8}
                  className="text-center px-4 py-8 text-gray-500"
                >
                  Cargando pedidos...
                </td>
              </tr>
            ) : (
              <>
                {pedidosFiltrados.map((pedido, indice) => (
                  <Fragment key={pedido.id}>
                    <tr
                      className={
                        indice % 2 === 0
                          ? 'bg-gray-50'
                          : 'bg-white'
                      }
                    >
                      <td className="px-4 py-3 font-semibold">
                        #{pedido.id}
                      </td>

                      <td className="px-4 py-3 min-w-[150px]">
                        <p className="font-semibold">
                          {pedido.usuario}
                        </p>

                        <p className="text-xs text-gray-500 break-all">
                          {pedido.email}
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-semibold ${
                            pedido.origen === 'subasta'
                              ? 'bg-purple-100 text-purple-700'
                              : 'bg-cyan-100 text-cyan-700'
                          }`}
                        >
                          {pedido.origen === 'subasta'
                            ? 'Subasta'
                            : 'Catálogo'}
                        </span>

                        {pedido.auction_id != null && (
                          <p className="text-xs text-gray-500 mt-2">
                            Subasta #{pedido.auction_id}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3 min-w-[180px]">
                        {(pedido.items ?? []).map(
                          (item, i) => (
                            <p
                              key={`${item.product_id}-${i}`}
                              className="mb-1"
                            >
                              {item.cantidad} × {item.nombre}
                            </p>
                          )
                        )}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap font-semibold">
                        {formatearPrecio(pedido.total)}

                        <p
                          className={`text-xs mt-1 ${
                            pedido.pago_confirmado
                              ? 'text-green-600'
                              : 'text-yellow-600'
                          }`}
                        >
                          {pedido.pago_confirmado
                            ? 'Pago registrado'
                            : 'Sin pago confirmado'}
                        </p>
                      </td>

                      <td className="px-4 py-3 min-w-[130px] text-gray-600">
                        {formatearFecha(pedido.creado_en)}
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
                            coloresEstado[pedido.estado] ||
                            'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {textosEstado[pedido.estado] ||
                            pedido.estado}
                        </span>
                      </td>

                      <td className="px-4 py-3 min-w-[170px]">
                        <div className="flex flex-col items-start gap-2">

                          <button
                            type="button"
                            className="text-gray-600 hover:text-gray-800 hover:underline font-semibold"
                            aria-expanded={
                              pedidoExpandido === pedido.id
                            }
                            onClick={() =>
                              setPedidoExpandido(
                                pedidoExpandido === pedido.id
                                  ? null
                                  : pedido.id
                              )
                            }
                          >
                            {pedidoExpandido === pedido.id
                              ? 'Ocultar detalle'
                              : 'Ver detalle'}
                          </button>

                          {pedido.estado === 'pendiente' && (
                            <span className="text-yellow-600 text-xs font-semibold">
                              Esperando pago
                            </span>
                          )}

                          {pedido.estado === 'pagado' &&
                            pedido.pago_confirmado && (
                              <button
                                type="button"
                                className={claseAccion}
                                onClick={() =>
                                  handleCambiarEstado(
                                    pedido,
                                    'enviado'
                                  )
                                }
                              >
                                Marcar como enviado
                              </button>
                            )}

                          {pedido.estado === 'enviado' &&
                            pedido.pago_confirmado && (
                              <button
                                type="button"
                                className={claseAccion}
                                onClick={() =>
                                  handleCambiarEstado(
                                    pedido,
                                    'entregado'
                                  )
                                }
                              >
                                Confirmar entrega
                              </button>
                            )}

                          {['pagado', 'enviado'].includes(
                            pedido.estado
                          ) && !pedido.pago_confirmado && (
                            <span className="text-red-600 text-xs font-semibold">
                              Revisar pago del pedido
                            </span>
                          )}

                          {pedido.estado === 'entregado' && (
                            <span className="text-green-600 text-xs font-semibold">
                              Pedido completado
                            </span>
                          )}

                          {pedido.estado === 'cancelado' && (
                            <span className="text-gray-400 text-xs">
                              Sin acciones disponibles
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>

                    {/* Detalle expandible */}
                    {pedidoExpandido === pedido.id && (
                      <tr className="bg-cyan-50">
                        <td colSpan={8} className="p-5">
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

                            {/* Productos e importes */}
                            <div className="bg-white rounded-xl p-4">
                              <h3 className="font-bold text-gray-800 mb-3">
                                Detalle del pedido #{pedido.id}
                              </h3>

                              {(pedido.items ?? []).map(
                                (item, i) => (
                                  <div
                                    key={`${item.product_id}-${i}`}
                                    className="border-b py-3"
                                  >
                                    <p className="font-semibold">
                                      {item.nombre}
                                    </p>

                                    <p className="text-gray-500 text-xs mt-1">
                                      Cantidad: {item.cantidad}
                                      {' · '}
                                      Precio unitario:{' '}
                                      {formatearPrecio(
                                        item.precio_unitario
                                      )}
                                    </p>

                                    <p className="font-semibold mt-1">
                                      {formatearPrecio(
                                        item.subtotal
                                      )}
                                    </p>
                                  </div>
                                )
                              )}

                              <div className="space-y-2 mt-4">
                                <div className="flex justify-between gap-3">
                                  <span>Subtotal</span>
                                  <span>
                                    {formatearPrecio(
                                      pedido.subtotal
                                    )}
                                  </span>
                                </div>

                                {pedido.monto_descuento > 0 && (
                                  <div className="flex justify-between gap-3 text-green-700">
                                    <span>
                                      Descuento
                                      {pedido.codigo_descuento
                                        ? ` (${pedido.codigo_descuento})`
                                        : ''}
                                    </span>

                                    <span>
                                      -{formatearPrecio(
                                        pedido.monto_descuento
                                      )}
                                    </span>
                                  </div>
                                )}

                                <div className="flex justify-between gap-3 border-t pt-3 font-bold">
                                  <span>Total</span>
                                  <span
                                    style={{ color: '#FF4DB8' }}
                                  >
                                    {formatearPrecio(
                                      pedido.total
                                    )}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Información del pago */}
                            <div className="bg-white rounded-xl p-4">
                              <h3 className="font-bold text-gray-800 mb-3">
                                Información del pago
                              </h3>

                              {pedido.pago ? (
                                <div className="space-y-3">
                                  <p className="text-green-700 font-semibold">
                                    Pago aprobado
                                  </p>

                                  <p>
                                    <strong>ID del pago:</strong>{' '}
                                    #{pedido.pago.id}
                                  </p>

                                  <p>
                                    <strong>Tipo:</strong>{' '}
                                    {pedido.pago.tipo === 'subasta'
                                      ? 'Subasta'
                                      : 'Compra'}
                                  </p>

                                  <p>
                                    <strong>Método:</strong>{' '}
                                    {pedido.pago.metodo === 'demo'
                                      ? 'Pago simulado'
                                      : 'Mercado Pago'}
                                  </p>

                                  <p>
                                    <strong>Importe:</strong>{' '}
                                    {formatearPrecio(
                                      pedido.pago.monto
                                    )}
                                  </p>

                                  <p className="break-all">
                                    <strong>Referencia:</strong>{' '}
                                    {pedido.pago.referencia ||
                                      'No disponible'}
                                  </p>

                                  <p>
                                    <strong>Fecha de aprobación:</strong>{' '}
                                    {formatearFecha(
                                      pedido.pago.aprobado_en
                                    )}
                                  </p>
                                </div>
                              ) : (
                                <p className="text-yellow-700">
                                  Todavía no existe un pago
                                  aprobado para este pedido.
                                </p>
                              )}
                            </div>

                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}

                {pedidosFiltrados.length === 0 && (
                  <tr>
                    <td
                      colSpan={8}
                      className="text-center px-4 py-8 text-gray-400"
                    >
                      No se encontraron pedidos.
                    </td>
                  </tr>
                )}
              </>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default AdminPedidos
