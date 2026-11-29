
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

import Navbar from '../components/Navbar'
import useConsultaPeriodica from '../hooks/useConsultaPeriodica'

const etapasPedido = [
  { estado: 'pendiente', texto: 'Pendiente' },
  { estado: 'pagado', texto: 'Pagado' },
  { estado: 'enviado', texto: 'Enviado' },
  { estado: 'entregado', texto: 'Entregado' }
]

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

const formatoPrecio = (importe) =>
  Number(importe ?? 0).toLocaleString('es-AR', {
    style: 'currency',
    currency: 'ARS'
  })


// Seguimiento visual del pedido
function SeguimientoPedido({ estado }) {
  if (estado === 'cancelado') {
    return (
      <div className="bg-red-50 text-red-700 rounded-xl p-4 text-sm font-semibold">
        Este pedido fue cancelado.
      </div>
    )
  }

  const indiceActual = etapasPedido.findIndex(
    (etapa) => etapa.estado === estado
  )

  if (indiceActual === -1) {
    return (
      <p className="text-sm text-gray-500">
        Seguimiento no disponible.
      </p>
    )
  }

  return (
    <div className="mt-5">
      <h3 className="font-semibold text-gray-800 mb-4">
        Seguimiento del pedido
      </h3>

      <div className="flex items-start">
        {etapasPedido.map((etapa, indice) => {
          const completada = indice < indiceActual
          const actual = indice === indiceActual
          const alcanzada = indice <= indiceActual

          return (
            <div
              key={etapa.estado}
              className="relative flex-1 flex flex-col items-center"
              aria-current={actual ? 'step' : undefined}
            >
              {/* Línea entre etapas */}
              {indice < etapasPedido.length - 1 && (
                <div
                  className="absolute top-4 left-1/2 w-full h-1"
                  style={{
                    backgroundColor: completada
                      ? '#4DD9E8'
                      : '#E5E7EB'
                  }}
                />
              )}

              {/* Círculo */}
              <div
                className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                  alcanzada
                    ? 'text-white'
                    : 'bg-gray-200 text-gray-400'
                } ${
                  actual
                    ? 'ring-4 ring-cyan-100'
                    : ''
                }`}
                style={
                  alcanzada
                    ? { backgroundColor: '#4DD9E8' }
                    : {}
                }
              >
                {completada ? '✓' : indice + 1}
              </div>

              {/* Nombre de la etapa */}
              <span
                className={`mt-2 text-[10px] sm:text-xs text-center ${
                  actual
                    ? 'font-bold text-gray-800'
                    : alcanzada
                      ? 'text-gray-700'
                      : 'text-gray-400'
                }`}
              >
                {etapa.texto}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}


// Información según el estado del pedido
function InformacionPedido({ pedido }) {
  const mensajes = {
    pendiente:
      pedido.origen === 'subasta'
        ? 'Ganaste la subasta. Realizá el pago desde Mis subastas para que podamos preparar tu pedido.'
        : 'Estamos esperando la confirmación del pago de tu pedido.',

    pagado:
      'Recibimos tu pago correctamente. Estamos preparando tu pedido para el envío.',

    enviado:
      'Tu pedido fue despachado. Si fue enviado por Correo Argentino, podrás consultar el seguimiento mediante el correo electrónico que te envíe el servicio de correo.',

    entregado:
      'Tu pedido fue entregado. ¡Gracias por tu compra!',

    cancelado:
      'Este pedido ya no se encuentra activo.'
  }

  const colores = {
    pendiente: 'bg-yellow-50 text-yellow-800',
    pagado: 'bg-green-50 text-green-800',
    enviado: 'bg-blue-50 text-blue-800',
    entregado: 'bg-green-50 text-green-800',
    cancelado: 'bg-gray-100 text-gray-600'
  }

  return (
    <div
      className={`mt-5 p-4 rounded-xl text-sm ${
        colores[pedido.estado] ||
        'bg-gray-50 text-gray-600'
      }`}
    >
      {mensajes[pedido.estado] ||
        'No hay información adicional disponible.'}
    </div>
  )
}


function MisPedidos() {
  const navigate = useNavigate()
  const token = localStorage.getItem('token')

  const {
    datos,
    cargando,
    error
  } = useConsultaPeriodica(
    '/api/mis-pedidos',
    5000,
    Boolean(token)
  )

  const pedidos = datos ?? []

  useEffect(() => {
    if (!token) {
      navigate('/login')
    }
  }, [token, navigate])

  if (!token) return null

  return (
    <>
      <Navbar />

      <main className="max-w-5xl mx-auto p-6">

        <h1
          className="text-3xl font-bold mb-2"
          style={{ color: '#FF4DB8' }}
        >
          Mis pedidos
        </h1>

        <p className="text-gray-500 mb-6">
          Consultá tus compras, subastas ganadas
          y el estado de tus envíos.
        </p>

        {error && (
          <p className="bg-red-100 text-red-700 p-3 rounded-xl mb-4">
            {error}
          </p>
        )}

        {cargando ? (
          <p className="text-gray-600">
            Cargando tus pedidos...
          </p>
        ) : pedidos.length === 0 ? (
          !error && (
            <div className="bg-white rounded-2xl shadow p-8 text-center">
              <p className="text-gray-600 mb-4">
                Todavía no tenés pedidos registrados.
              </p>

              <button
                onClick={() => navigate('/productos')}
                className="px-5 py-2 rounded-full text-white font-semibold"
                style={{ backgroundColor: '#4DD9E8' }}
              >
                Ver catálogo
              </button>
            </div>
          )
        ) : (
          <div className="space-y-5">

            {pedidos.map((pedido) => {
              const items = pedido.items ?? []

              const subtotal =
                pedido.subtotal ??
                items.reduce(
                  (acumulado, item) =>
                    acumulado + Number(item.subtotal ?? 0),
                  0
                )

              const descuento = Number(
                pedido.monto_descuento ?? 0
              )

              const esSubasta =
                pedido.origen === 'subasta'

              return (
                <div
                  key={pedido.id}
                  className="bg-white rounded-2xl shadow-md p-5"
                >

                  {/* Encabezado */}
                  <div className="flex flex-wrap justify-between gap-3 mb-4">

                    <div>
                      <h2 className="text-lg font-bold text-gray-800">
                        Pedido #{pedido.id}
                      </h2>

                      <p className="text-sm text-gray-500">
                        {pedido.creado_en
                          ? new Date(
                              pedido.creado_en
                            ).toLocaleString('es-AR')
                          : 'Fecha no disponible'}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-semibold ${
                            esSubasta
                              ? 'bg-purple-100 text-purple-700'
                              : 'bg-cyan-100 text-cyan-700'
                          }`}
                        >
                          {esSubasta
                            ? 'Subasta ganada'
                            : 'Compra del catálogo'}
                        </span>

                        {esSubasta && (
                          <span className="text-xs text-gray-500">
                            Subasta #{pedido.auction_id}
                          </span>
                        )}
                      </div>
                    </div>

                    <span
                      className={`px-3 py-1 rounded-full text-sm font-semibold h-fit ${
                        coloresEstado[pedido.estado] ||
                        'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {textosEstado[pedido.estado] ||
                        pedido.estado}
                    </span>
                  </div>

                  {/* Productos */}
                  <div className="space-y-3">
                    {items.map((item, indice) => (
                      <div
                        key={`${pedido.id}-${item.product_id}-${indice}`}
                        className="flex justify-between gap-4 border-t pt-3"
                      >
                        <div>
                          <p className="font-semibold text-gray-800">
                            {item.nombre}
                          </p>

                          <p className="text-sm text-gray-500">
                            Cantidad: {item.cantidad}
                            {' · '}
                            Precio unitario:{' '}
                            {formatoPrecio(
                              item.precio_unitario
                            )}
                          </p>
                        </div>

                        <p className="font-semibold whitespace-nowrap">
                          {formatoPrecio(item.subtotal)}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Importes */}
                  <div className="border-t mt-4 pt-4 space-y-2">

                    <div className="flex justify-between gap-4 text-gray-600">
                      <span>Subtotal</span>

                      <span>
                        {formatoPrecio(subtotal)}
                      </span>
                    </div>

                    {descuento > 0 && (
                      <div className="flex justify-between gap-4 text-green-700">
                        <span>
                          Descuento
                          {pedido.codigo_descuento
                            ? ` (${pedido.codigo_descuento})`
                            : ''}
                        </span>

                        <span>
                          -{formatoPrecio(descuento)}
                        </span>
                      </div>
                    )}

                    <div className="border-t pt-3 flex justify-between items-center gap-4">
                      <span className="font-semibold">
                        Total del pedido
                      </span>

                      <span
                        className="text-xl font-bold"
                        style={{ color: '#FF4DB8' }}
                      >
                        {formatoPrecio(pedido.total)}
                      </span>
                    </div>
                  </div>

                  {/* Seguimiento */}
                  <div className="border-t mt-5 pt-2">

                    <SeguimientoPedido
                      estado={pedido.estado}
                    />

                    <InformacionPedido
                      pedido={pedido}
                    />
                  </div>

                  {/* Acciones */}
                  {esSubasta && (
                    <div className="flex flex-wrap gap-3 mt-4">

                      {pedido.estado === 'pendiente' && (
                        <button
                          onClick={() =>
                            navigate('/mis-subastas')
                          }
                          className="px-5 py-2 rounded-full text-white font-semibold"
                          style={{
                            backgroundColor: '#FF4DB8'
                          }}
                        >
                          Ir a Mis subastas
                        </button>
                      )}

                      <button
                        onClick={() =>
                          navigate(
                            `/subasta/${pedido.auction_id}`
                          )
                        }
                        className="px-4 py-2 rounded-full border border-pink-400 text-pink-500 font-semibold hover:bg-pink-50"
                      >
                        Ver subasta
                      </button>

                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </main>
    </>
  )
}

export default MisPedidos

