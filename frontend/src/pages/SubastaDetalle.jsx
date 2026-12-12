
import { useState, useRef } from 'react'
import { Link, useParams } from 'react-router-dom'
import Navbar from '../components/Navbar'
import api from '../api'

import CuentaRegresiva, {
  obtenerEstadoSubasta,
  formatearFechaSubasta,
  textosEstadoSubasta,
  coloresEstadoSubasta
} from '../components/CuentaRegresiva'

import useConsultaPeriodica from '../hooks/useConsultaPeriodica'
import useReloj from '../hooks/useReloj'
import numeroALetras from '../utils/numeroALetras'

function SubastaDetalle() {
  const { id } = useParams()

  const {
    datos: subasta,
    cargando,
    error: errorCarga,
    actualizar: cargarSubasta
  } = useConsultaPeriodica(`/api/subastas/${id}`)

  const ahora = useReloj()

  const [monto, setMonto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [pujaPendiente, setPujaPendiente] = useState(null)

  const pujaEnCurso = useRef(false)

  const formatoPrecio = (precio) =>
    new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 2,
    }).format(precio)

  const formatoFecha = formatearFechaSubasta

  const validarPuja = (valor) => {
    if (!localStorage.getItem('token')) {
      return 'Tenés que iniciar sesión para realizar una puja.'
    }

    if (
      !subasta ||
      obtenerEstadoSubasta(subasta) !== 'en_curso'
    ) {
      return 'La subasta no está disponible para realizar pujas.'
    }

    if (!Number.isFinite(valor) || valor <= 0) {
      return 'Ingresá un importe válido.'
    }

    const minimo = Number(subasta.precio_actual) + 1000

    if (valor < minimo) {
      return `La puja mínima es de ${formatoPrecio(minimo)}.`
    }

    return ''
  }

  const ofertar = (e) => {
    e.preventDefault()

    if (pujaEnCurso.current || pujaPendiente !== null) return

    setError('')
    setMensaje('')

    const valor = Number(monto)
    const errorValidacion = validarPuja(valor)

    if (errorValidacion) {
      setError(errorValidacion)
      return
    }

    setPujaPendiente({
      subastaId: id,
      producto: subasta.producto,
      monto: valor
    })
  }

  const cancelarPuja = () => {
    if (pujaEnCurso.current) return

    setPujaPendiente(null)
  }

  const confirmarPuja = async () => {
    if (pujaEnCurso.current || !pujaPendiente) return

    if (pujaPendiente.subastaId !== id) {
      setPujaPendiente(null)
      return
    }

    const valor = pujaPendiente.monto
    const errorValidacion = validarPuja(valor)

    if (errorValidacion) {
      setError(errorValidacion)
      setPujaPendiente(null)
      return
    }

    pujaEnCurso.current = true
    setEnviando(true)
    setError('')
    setMensaje('')

    try {
      await api.post(
        `/api/subastas/${id}/pujas`,
        null,
        {
          params: {
            monto: valor
          }
        }
      )

      setMensaje('¡Tu puja se registró correctamente!')
      setMonto('')

      await cargarSubasta()

    } catch (err) {
      console.error(err)

      setError(
        err.response?.data?.detail ||
        'No se pudo registrar la puja.'
      )

      await cargarSubasta()

    } finally {
      setPujaPendiente(null)
      pujaEnCurso.current = false
      setEnviando(false)
    }
  }

  // Estado de carga
  if (cargando) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />

        <main className="container mx-auto px-4 py-12 text-center">
          <p className="text-gray-400">
            Cargando subasta...
          </p>
        </main>
      </div>
    )
  }

  // Subasta no encontrada
  if (!subasta) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />

        <main className="container mx-auto px-4 py-12">
          <p className="text-red-500 mb-4">
            {errorCarga || 'Subasta no encontrada.'}
          </p>

          <Link
            to="/subastas"
            className="font-semibold hover:underline"
            style={{ color: '#FF4DB8' }}
          >
            ← Volver a las subastas
          </Link>
        </main>
      </div>
    )
  }

  const estadoVisual = obtenerEstadoSubasta(
    subasta,
    ahora
  )

  const estadoTexto = textosEstadoSubasta[estadoVisual]

  const token = localStorage.getItem('token')
  const precioMinimo = Number(subasta.precio_actual) + 1000

  const pujas = subasta.pujas ?? []

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <main className="container mx-auto max-w-5xl px-4 py-8">

        {/* Volver al listado */}
        <Link
          to="/subastas"
          className="inline-block mb-6 font-semibold hover:underline"
          style={{ color: '#FF4DB8' }}
        >
          ← Volver a las subastas
        </Link>

        {/* Producto */}
        <div className="mb-6">
          <h1
            className="text-3xl md:text-4xl font-bold mb-3"
            style={{ color: '#FF4DB8' }}
          >
            {subasta.producto}
          </h1>

          {/* Imagen del producto */}
          <div className="w-full max-w-2xl h-64 md:h-80 mb-5 rounded-2xl overflow-hidden bg-gray-100 flex items-center justify-center">

            {subasta.imagen &&
            subasta.imagen.includes('instagram') ? (
              <a
                href={subasta.imagen}
                target="_blank"
                rel="noreferrer"
                className="w-full h-full flex items-center justify-center hover:bg-gray-200 transition"
              >
                <span className="text-gray-500 font-semibold">
                  📷 Ver imagen
                </span>
              </a>
            ) : subasta.imagen ? (
              <img
                src={subasta.imagen}
                alt={subasta.producto}
                className="w-full h-full object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = 'none'
                  e.currentTarget.nextElementSibling.style.display = 'flex'
                }}
              />
            ) : null}

            <div
              className="w-full h-full items-center justify-center text-gray-400"
              style={{
                display: subasta.imagen ? 'none' : 'flex',
              }}
            >
              <span
                className="text-5xl"
                aria-hidden="true"
              >
                📦
              </span>

              <span className="sr-only">
                Producto sin imagen
              </span>
            </div>
          </div>

          {/* Estado de la subasta */}
          <span
            className={`inline-block rounded-full px-4 py-1 text-sm font-bold ${coloresEstadoSubasta[estadoVisual]}`}
          >
            {estadoTexto}
          </span>
        </div>

        {/* Precio e información */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">

          {/* Precio */}
          <section className="bg-white rounded-2xl shadow-md p-6">

            <p className="text-gray-500 font-medium mb-2">
              {estadoVisual === 'finalizada' &&
              subasta.ganador_id
                ? 'Oferta ganadora'
                : 'Precio actual'}
            </p>

            <p
              className="text-3xl md:text-4xl font-bold break-words"
              style={{ color: '#FF4DB8' }}
            >
              {formatoPrecio(subasta.precio_actual)}
            </p>

            <div className="border-t border-gray-100 mt-5 pt-4">
              <p className="text-gray-500 text-sm">
                Precio base
              </p>

              <p className="text-lg font-semibold text-gray-800">
                {formatoPrecio(subasta.precio_base)}
              </p>
            </div>
          </section>

          {/* Información y cuenta regresiva */}
          <section className="bg-white rounded-2xl shadow-md p-6">

            <h2 className="text-lg font-bold text-gray-800 mb-4">
              Información de la subasta
            </h2>

            <div className="space-y-4">

              <div>
                <p className="text-sm text-gray-500">
                  Fecha y hora de inicio
                </p>

                <p className="font-semibold text-gray-800">
                  {formatoFecha(subasta.fecha_inicio)}
                </p>
              </div>

              <div>
                <p className="text-sm text-gray-500">
                  Fecha y hora de finalización
                </p>

                <p className="font-semibold text-gray-800">
                  {formatoFecha(subasta.fecha_fin)}
                </p>
              </div>

              {subasta.estado === 'activa' && (
                <CuentaRegresiva subasta={subasta} />
              )}

            </div>
          </section>
        </div>

        {/* Aviso: subasta programada */}
        {estadoVisual === 'programada' && (
          <div className="bg-blue-50 border border-blue-200 text-blue-700 rounded-xl p-4 mb-6">
            La subasta todavía no comenzó. Podrás realizar
            pujas cuando llegue el horario de inicio.
          </div>
        )}

        {/* Aviso: procesando resultado */}
        {estadoVisual === 'finalizando' && (
          <div className="bg-amber-50 border border-amber-200 text-amber-700 rounded-xl p-4 mb-6">
            El tiempo de la subasta terminó.
            Estamos procesando el resultado.
          </div>
        )}

        {/* Aviso: subasta cancelada */}
        {estadoVisual === 'cancelada' && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-6">
            Esta subasta fue cancelada.
          </div>
        )}

        {/* Formulario de pujas */}
        {estadoVisual === 'en_curso' && (
          <section className="bg-white rounded-2xl shadow-md p-6 mb-6">

            <h2 className="text-xl font-bold text-gray-800 mb-2">
              Realizar una puja
            </h2>

            <p className="text-gray-500 text-sm mb-5">
              Tu oferta debe superar el precio actual
              por al menos $1.000.
            </p>

            {/* Importe mínimo */}
            <div
              className="rounded-xl p-4 mb-5"
              style={{ backgroundColor: '#FFF0F9' }}
            >
              <p className="text-sm text-gray-600">
                Tu puja mínima
              </p>

              <p
                className="text-2xl font-bold"
                style={{ color: '#FF4DB8' }}
              >
                {formatoPrecio(precioMinimo)}
              </p>
            </div>

            <form onSubmit={ofertar}>

              <label
                htmlFor="monto"
                className="block text-sm font-semibold text-gray-700 mb-2"
              >
                Tu oferta en pesos
              </label>

              <input
                id="monto"
                type="number"
                min={precioMinimo}
                step="0.01"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                disabled={enviando || !token || pujaPendiente !== null}
                required
                className="w-full max-w-md border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-pink-300 disabled:bg-gray-100 disabled:cursor-not-allowed"
                placeholder="Ingresá el monto de tu oferta"
              />

              <button
                type="submit"
                disabled={
                  enviando ||
                  !token ||
                  pujaPendiente !== null ||
                  estadoVisual !== 'en_curso'
                }
                className="block mt-4 px-6 py-3 rounded-full text-white font-semibold hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ backgroundColor: '#4DD9E8' }}
              >
                {enviando
                  ? 'Enviando...'
                  : 'Realizar puja'}
              </button>
            </form>

            {/* Usuario sin sesión */}
            {!token && (
              <p className="mt-4 text-sm text-gray-500">
                Para ofertar, primero tenés que{' '}

                <Link
                  to="/login"
                  className="font-semibold hover:underline"
                  style={{ color: '#FF4DB8' }}
                >
                  iniciar sesión
                </Link>.
              </p>
            )}
          </section>
        )}

        {/* Error de actualización */}
        {errorCarga && (
          <div className="bg-amber-50 border border-amber-200 text-amber-700 rounded-xl p-4 mb-6">
            No se pudo actualizar la información de la subasta.
            Los datos mostrados podrían estar desactualizados.
          </div>
        )}

        {/* Error al realizar una puja */}
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 rounded-xl p-4 mb-6">
            {error}
          </div>
        )}

        {/* Mensaje de éxito */}
        {mensaje && (
          <div className="bg-green-50 border border-green-200 text-green-700 rounded-xl p-4 mb-6">
            {mensaje}
          </div>
        )}

        {/* Resultado de la subasta */}
        {subasta.estado === 'finalizada' && (
          <section className="bg-white rounded-2xl shadow-md p-6 mb-6">

            <h2 className="text-lg font-bold text-gray-800 mb-4">
              Resultado de la subasta
            </h2>

            {subasta.ganador_id ? (
              <div className="bg-green-50 border border-green-100 rounded-xl p-5">

                <p className="text-sm font-semibold text-green-700 mb-1">
                  Ganador de la subasta
                </p>

                <p className="text-xl font-bold text-green-800">
                  {subasta.ganador_nombre ||
                    'Nombre no disponible'}
                </p>

                <div className="border-t border-green-200 mt-4 pt-4">

                  <p className="text-sm text-green-700">
                    Oferta ganadora
                  </p>

                  <p className="text-2xl font-bold text-green-800">
                    {formatoPrecio(
                      pujas.find(
                        (puja) =>
                          puja.usuario_id === subasta.ganador_id
                      )?.monto ?? subasta.precio_actual
                    )}
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-gray-600 font-medium">
                  La subasta finalizó sin pujas.
                </p>
              </div>
            )}
          </section>
        )}

        {/* Historial de pujas */}
        <section className="bg-white rounded-2xl shadow-md p-6">

          <div className="flex justify-between items-center gap-3 mb-4">

            <h2 className="text-xl font-bold text-gray-800">
              Historial de pujas
            </h2>

            <span className="text-sm text-gray-500">
              {pujas.length}{' '}
              {pujas.length === 1 ? 'puja' : 'pujas'}
            </span>
          </div>

          {pujas.length === 0 ? (
            <p className="text-gray-400 py-4">
              Todavía no hay pujas para esta subasta.
            </p>
          ) : (
            <ul className="divide-y divide-gray-100">

              {pujas.map((puja, index) => (
                <li
                  key={puja.id}
                  className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 py-4"
                >

                  <div className="flex items-center gap-3">

                    <span
                      className="flex items-center justify-center w-9 h-9 rounded-full font-bold text-sm"
                      style={{
                        backgroundColor:
                          index === 0 ? '#FFF0F9' : '#F3F4F6',
                        color:
                          index === 0 ? '#FF4DB8' : '#6B7280',
                      }}
                    >
                      {index + 1}
                    </span>

                    <div>
                      <p className="font-bold text-gray-800">
                        {formatoPrecio(puja.monto)}
                      </p>

                      <p className="text-sm text-gray-500">
                        Usuario:{' '}
                        {puja.usuario_nombre ||
                          'Nombre no disponible'}
                      </p>

                      {index === 0 &&
                        estadoVisual === 'en_curso' && (
                          <p className="text-xs font-semibold text-green-600 mt-1">
                            Mejor oferta actual
                          </p>
                        )}

                      {index === 0 &&
                        estadoVisual === 'finalizada' &&
                        puja.usuario_id === subasta.ganador_id && (
                          <p className="text-xs font-semibold text-green-600 mt-1">
                            Oferta ganadora
                          </p>
                        )}
                    </div>
                  </div>

                  <p className="text-sm text-gray-400 sm:text-right">
                    {puja.creado_en
                      ? String(puja.creado_en)
                          .replace('T', ' ')
                          .slice(0, 19)
                      : ''}
                  </p>

                </li>
              ))}

            </ul>
          )}
        </section>
      </main>

      {/* Modal de confirmación de puja */}
      {pujaPendiente !== null && (
        <div
          className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-confirmar-puja"
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6"
          >
            <h2
              id="titulo-confirmar-puja"
              className="text-2xl font-bold text-gray-800 mb-3"
            >
              Confirmar puja
            </h2>

            <p className="text-gray-600 mb-4">
              ¿Estás seguro de que querés realizar esta puja?
            </p>

            <p className="text-sm text-gray-500">
              Producto
            </p>

            <p className="font-semibold text-gray-800 mb-4 break-words">
              {pujaPendiente.producto}
            </p>

            <div
              className="rounded-xl p-5 text-center mb-5"
              style={{ backgroundColor: '#FFF0F9' }}
            >
              <p className="text-sm text-gray-600 mb-1">
                Importe de tu puja
              </p>

              <p
                className="text-3xl font-bold break-words"
                style={{ color: '#FF4DB8' }}
              >
                {formatoPrecio(pujaPendiente.monto)}
              </p>

              <p className="text-base font-semibold text-gray-700 mt-2 break-words">
                {numeroALetras(pujaPendiente.monto)}
              </p>

              <p className="text-xs text-gray-500 mt-2">
                Pesos argentinos (ARS)
              </p>

              <p className="text-xs text-gray-500 mt-2">
                Pesos argentinos (ARS)
              </p>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6">
              <p className="text-sm text-amber-800">
                Si ganás la subasta, deberás realizar la compra
                por el importe ofertado. Verificá que el monto
                ingresado sea correcto antes de confirmar.
              </p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-3">
              <button
                type="button"
                onClick={cancelarPuja}
                disabled={enviando}
                className="flex-1 border border-gray-300 rounded-full px-4 py-3 font-semibold text-gray-600 hover:bg-gray-100 disabled:opacity-50"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={confirmarPuja}
                disabled={enviando}
                className="flex-1 rounded-full px-4 py-3 font-semibold text-white hover:opacity-90 disabled:opacity-50"
                style={{ backgroundColor: '#FF4DB8' }}
              >
                {enviando ? 'Enviando...' : 'Confirmar puja'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default SubastaDetalle

