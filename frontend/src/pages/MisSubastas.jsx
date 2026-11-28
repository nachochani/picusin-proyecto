
import { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'

import api from '../api'
import Navbar from '../components/Navbar'
import ModalPago from '../components/ModalPago'

import CuentaRegresiva, {
  obtenerEstadoSubasta,
  formatearFechaSubasta
} from '../components/CuentaRegresiva'

import useConsultaPeriodica from '../hooks/useConsultaPeriodica'
import useReloj from '../hooks/useReloj'

function MisSubastas() {
  const navigate = useNavigate()
  const token = localStorage.getItem('token')

  const {
    datos,
    cargando,
    error,
    actualizar
  } = useConsultaPeriodica(
    '/api/mis-subastas',
    5000,
    Boolean(token)
  )

  const subastas = datos ?? []
  const ahora = useReloj()

  const [modalPago, setModalPago] = useState(null)
  const [procesandoPago, setProcesandoPago] = useState(false)
  const [errorPago, setErrorPago] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [pagosConfirmados, setPagosConfirmados] = useState({})

  const pagoEnCurso = useRef(false)

  useEffect(() => {
    if (!token) {
      navigate('/login')
    }
  }, [token, navigate])

  const formatoPrecio = (precio) =>
    new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 2
    }).format(precio)

  const obtenerResultado = (subasta) => {
    const estado = obtenerEstadoSubasta(subasta, ahora)

    if (estado === 'cancelada') return 'Cancelada'
    if (estado === 'finalizando') return 'Finalizando'
    if (estado === 'programada') return 'Programada'

    if (estado === 'finalizada') {
      return subasta.resultado === 'Ganada'
        ? 'Ganada'
        : 'No ganada'
    }

    return subasta.resultado
  }

  const estiloResultado = (resultado) => {
    if (
      resultado === 'Ganada' ||
      resultado === 'Vas ganando'
    ) {
      return 'bg-green-100 text-green-700'
    }

    if (
      resultado === 'Superado' ||
      resultado === 'Finalizando'
    ) {
      return 'bg-yellow-100 text-yellow-700'
    }

    if (resultado === 'Cancelada') {
      return 'bg-red-100 text-red-700'
    }

    if (resultado === 'Programada') {
      return 'bg-blue-100 text-blue-700'
    }

    return 'bg-gray-100 text-gray-700'
  }

  const obtenerEstadoPedido = (subasta) => {
    if (
      pagosConfirmados[subasta.id] &&
      subasta.estado_pedido === 'pendiente'
    ) {
      return 'pagado'
    }

    return subasta.estado_pedido
  }

  const textosEstadoPedido = {
    pendiente: 'Pendiente de pago',
    pagado: 'Pagado',
    enviado: 'Enviado',
    cancelado: 'Cancelado',
    entregado: 'Entregado'
  }

  const estilosEstadoPedido = {
    pendiente: 'bg-yellow-100 text-yellow-700',
    pagado: 'bg-green-100 text-green-700',
    enviado: 'bg-blue-100 text-blue-700',
    cancelado: 'bg-red-100 text-red-700',
    entregado: 'bg-green-100 text-green-700'
  }

  const abrirModalPago = (subasta) => {
    if (!token) {
      navigate('/login')
      return
    }

    if (
      pagoEnCurso.current ||
      modalPago ||
      !subasta.puede_pagar ||
      obtenerEstadoPedido(subasta) !== 'pendiente'
    ) {
      return
    }

    const monto = Number(subasta.monto_a_pagar)

    if (
      subasta.monto_a_pagar == null ||
      !Number.isFinite(monto) ||
      monto <= 0
    ) {
      return
    }

    setMensaje('')
    setErrorPago('')

    setModalPago({
      subastaId: subasta.id,
      producto: subasta.producto,
      monto
    })
  }

  const cerrarModalPago = () => {
    if (pagoEnCurso.current) return

    setModalPago(null)
    setErrorPago('')
  }

  const confirmarPago = async () => {
    if (!modalPago || pagoEnCurso.current) return

    pagoEnCurso.current = true
    setProcesandoPago(true)
    setErrorPago('')

    try {
      const respuesta = await api.post(
        `/api/pagos/demo/subasta/${modalPago.subastaId}`
      )

      setPagosConfirmados((anteriores) => ({
        ...anteriores,
        [modalPago.subastaId]: true
      }))

      setModalPago(null)

      setMensaje(
        respuesta.data.mensaje ||
        'Subasta abonada correctamente'
      )

      await actualizar()

    } catch (err) {
      const detalle = err.response?.data?.detail

      setErrorPago(
        typeof detalle === 'string'
          ? detalle
          : 'No se pudo procesar el pago de la subasta'
      )

      await actualizar()

    } finally {
      pagoEnCurso.current = false
      setProcesandoPago(false)
    }
  }

  if (!token) return null

  return (
    <>
      <Navbar />

      <main className="max-w-5xl mx-auto p-6">
        <h1
          className="text-3xl font-bold mb-6"
          style={{ color: '#FF4DB8' }}
        >
          Mis subastas
        </h1>

        {mensaje && (
          <p
            role="status"
            className="bg-green-100 text-green-700 p-3 rounded-xl mb-4"
          >
            {mensaje}
          </p>
        )}

        {error && (
          <p className="bg-red-100 text-red-700 p-3 rounded-xl mb-4">
            {error}
          </p>
        )}

        {cargando ? (
          <p className="text-gray-600">
            Cargando tus subastas...
          </p>
        ) : subastas.length === 0 ? (
          !error && (
            <div className="bg-white rounded-2xl shadow p-8 text-center">
              <p className="text-gray-600 mb-4">
                Todavía no participaste en ninguna subasta.
              </p>

              <button
                onClick={() => navigate('/subastas')}
                className="px-5 py-2 rounded-full text-white font-semibold"
                style={{ backgroundColor: '#4DD9E8' }}
              >
                Ver subastas
              </button>
            </div>
          )
        ) : (
          <div className="space-y-5">
            {subastas.map((subasta) => {
              const resultado = obtenerResultado(subasta)
              const estadoPedido = obtenerEstadoPedido(subasta)

              const puedePagar =
                resultado === 'Ganada' &&
                subasta.puede_pagar &&
                estadoPedido === 'pendiente'

              const pedidoAbonado = [
                'pagado',
                'enviado',
                'entregado'
              ].includes(estadoPedido)

              return (
                <div
                  key={subasta.id}
                  className="bg-white rounded-2xl shadow-md p-5"
                >
                  <div className="flex flex-col sm:flex-row gap-5">

                    <div className="w-32 h-32 rounded-xl bg-gray-50 overflow-hidden flex items-center justify-center self-center shrink-0">

                      {subasta.imagen &&
                      subasta.imagen.includes('instagram') ? (
                        <a
                          href={subasta.imagen}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sm text-gray-500 font-semibold"
                        >
                          📷 Ver imagen
                        </a>
                      ) : subasta.imagen ? (
                        <img
                          src={subasta.imagen}
                          alt={subasta.producto}
                          className="w-full h-full object-contain"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none'
                            e.currentTarget.nextElementSibling.style.display = 'block'
                          }}
                        />
                      ) : null}

                      <span
                        className="text-4xl"
                        style={{
                          display: subasta.imagen ? 'none' : 'block'
                        }}
                      >
                        📦
                      </span>
                    </div>

                    <div className="flex-1">
                      <div className="flex flex-wrap justify-between gap-2 mb-3">
                        <h2 className="text-lg font-bold text-gray-800">
                          {subasta.producto}
                        </h2>

                        <span
                          className={`px-3 py-1 rounded-full text-sm font-semibold h-fit ${estiloResultado(resultado)}`}
                        >
                          {resultado}
                        </span>
                      </div>

                      <p className="text-gray-600">
                        Tu última puja:{' '}
                        <strong>
                          {formatoPrecio(subasta.mi_ultima_puja)}
                        </strong>
                      </p>

                      <p className="text-gray-600">
                        {subasta.estado === 'finalizada'
                          ? 'Importe final: '
                          : 'Precio actual: '}

                        <strong>
                          {formatoPrecio(subasta.precio_actual)}
                        </strong>
                      </p>

                      <p className="text-gray-600">
                        Cantidad de pujas realizadas:{' '}
                        {subasta.cantidad_pujas}
                      </p>

                      <p className="text-sm text-gray-500 mt-2">
                        Finalización:{' '}
                        {formatearFechaSubasta(subasta.fecha_fin)}
                      </p>

                      {subasta.estado === 'activa' && (
                        <CuentaRegresiva
                          subasta={subasta}
                          compacto
                        />
                      )}

                      {subasta.estado === 'finalizada' && (
                        <div className="mt-3 p-3 rounded-xl bg-gray-50 text-sm text-gray-700">

                          {resultado === 'Ganada' ? (
                            <>
                              <p className="font-semibold text-green-700">
                                ¡Ganaste esta subasta!
                              </p>

                              {subasta.pedido_id ? (
                                <>
                                  <div className="flex flex-wrap items-center gap-2 mt-3">
                                    <span>Estado del pedido:</span>

                                    <span
                                      className={`px-3 py-1 rounded-full text-xs font-semibold ${
                                        estilosEstadoPedido[estadoPedido] ||
                                        'bg-gray-100 text-gray-700'
                                      }`}
                                    >
                                      {textosEstadoPedido[estadoPedido] ||
                                        'No disponible'}
                                    </span>
                                  </div>

                                  <p className="mt-2">
                                    Pedido #{subasta.pedido_id}
                                  </p>

                                  {puedePagar && (
                                    <div className="mt-3">
                                      <p className="text-gray-500">
                                        Importe a abonar
                                      </p>

                                      <p
                                        className="text-2xl font-bold"
                                        style={{ color: '#FF4DB8' }}
                                      >
                                        {formatoPrecio(subasta.monto_a_pagar)}
                                      </p>
                                    </div>
                                  )}

                                  {pedidoAbonado && (
                                    <p className="mt-3 text-green-700 font-medium">
                                      El pago fue confirmado correctamente.
                                      Podés seguir tu pedido desde Mis pedidos.
                                    </p>
                                  )}
                                </>
                              ) : (
                                <p className="mt-2 text-yellow-700">
                                  El pedido asociado no está disponible.
                                  Contactá con la tienda.
                                </p>
                              )}
                            </>
                          ) : (
                            <p>
                              Ganador:{' '}
                              {subasta.ganador_id
                                ? subasta.ganador_nombre ||
                                  'Nombre no disponible'
                                : 'Sin ganador'}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-3 mt-4">

                        {puedePagar && (
                          <button
                            onClick={() => abrirModalPago(subasta)}
                            disabled={procesandoPago || Boolean(modalPago)}
                            className="px-5 py-2 rounded-full text-white font-semibold disabled:opacity-50"
                            style={{ backgroundColor: '#FF4DB8' }}
                          >
                            Pagar subasta
                          </button>
                        )}

                        {resultado === 'Ganada' && pedidoAbonado && (
                          <button
                            onClick={() => navigate('/mis-pedidos')}
                            className="px-5 py-2 rounded-full text-white font-semibold"
                            style={{ backgroundColor: '#4DD9E8' }}
                          >
                            Ver mis pedidos
                          </button>
                        )}

                        <button
                          onClick={() =>
                            navigate(`/subasta/${subasta.id}`)
                          }
                          className="px-4 py-2 rounded-full border border-pink-400 text-pink-500 font-semibold hover:bg-pink-50"
                        >
                          Ver subasta
                        </button>

                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </main>

      {modalPago && (
        <ModalPago
          titulo="Pagar subasta"
          descripcion={`Estás abonando la subasta ganada de ${modalPago.producto}.`}
          monto={modalPago.monto}
          procesando={procesandoPago}
          error={errorPago}
          onConfirmar={confirmarPago}
          onCancelar={cerrarModalPago}
        />
      )}
    </>
  )
}

export default MisSubastas


