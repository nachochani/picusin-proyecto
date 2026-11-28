
import { Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import CuentaRegresiva, {
  obtenerEstadoSubasta,
  formatearFechaSubasta,
  textosEstadoSubasta,
  coloresEstadoSubasta
} from '../components/CuentaRegresiva'
import useConsultaPeriodica from '../hooks/useConsultaPeriodica'
import useReloj from '../hooks/useReloj'

function Subastas() {
  const {
    datos,
    cargando,
    error
  } = useConsultaPeriodica('/api/subastas')

  const subastas = datos ?? []
  const ahora = useReloj()

  const formatoPrecio = (precio) =>
    new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 2,
    }).format(precio)

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <main className="container mx-auto max-w-6xl px-4 py-8">
        <header className="text-center mb-8">
          <h1
            className="text-4xl font-bold mb-3"
            style={{ color: '#FF4DB8' }}
          >
            Subastas
          </h1>

          <p className="text-gray-500">
            Descubrí los productos disponibles y seguí las ofertas.
          </p>
        </header>

        {cargando && (
          <p className="text-center text-gray-400 py-10">
            Cargando subastas...
          </p>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 rounded-xl p-4 mb-4">
            {error}
          </div>
        )}

        {!cargando && !error && subastas.length === 0 && (
          <div className="bg-white rounded-2xl shadow-md p-10 text-center">
            <p className="text-gray-500">
              No hay subastas disponibles por el momento.
            </p>
          </div>
        )}

        {!cargando && subastas.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {subastas.map((subasta) => {
              const estado = obtenerEstadoSubasta(
                subasta,
                ahora
              )

              return (
                <article
                  key={subasta.id}
                  className="bg-white rounded-2xl shadow-md overflow-hidden hover:shadow-xl transition-shadow duration-300 flex flex-col"
                >
                  <div className="h-48 bg-gray-100 flex items-center justify-center overflow-hidden">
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
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none'
                          e.currentTarget.nextElementSibling.style.display = 'flex'
                        }}
                      />
                    ) : null}

                    <div
                      className="w-full h-full items-center justify-center text-gray-400"
                      style={{
                        display: subasta.imagen ? 'none' : 'flex'
                      }}
                    >
                      <span className="text-5xl">📦</span>
                    </div>
                  </div>

                  <div className="p-5 flex flex-col flex-1">
                    <div className="flex justify-between items-start gap-3 mb-3">
                      <h2 className="text-xl font-bold text-gray-800">
                        {subasta.producto}
                      </h2>

                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${coloresEstadoSubasta[estado]}`}
                      >
                        {textosEstadoSubasta[estado]}
                      </span>
                    </div>

                    <p className="text-sm text-gray-500 mb-1">
                      {estado === 'finalizada' &&
                      subasta.ganador_id
                        ? 'Oferta ganadora'
                        : 'Precio actual'}
                    </p>

                    <p
                      className="text-2xl font-bold mb-4 break-words"
                      style={{ color: '#FF4DB8' }}
                    >
                      {formatoPrecio(subasta.precio_actual)}
                    </p>

                    <div className="border-t border-gray-100 pt-3 space-y-2">
                      <p className="text-sm text-gray-600">
                        <span className="font-semibold">
                          Precio base:
                        </span>{' '}
                        {formatoPrecio(subasta.precio_base)}
                      </p>

                      <p className="text-sm text-gray-600">
                        <span className="font-semibold">
                          Inicio:
                        </span>{' '}
                        {formatearFechaSubasta(subasta.fecha_inicio)}
                      </p>

                      <p className="text-sm text-gray-600">
                        <span className="font-semibold">
                          Finalización:
                        </span>{' '}
                        {formatearFechaSubasta(subasta.fecha_fin)}
                      </p>
                    </div>

                    {subasta.estado === 'activa' && (
                      <div className="mt-4">
                        <CuentaRegresiva subasta={subasta} />
                      </div>
                    )}

                    <div className="mt-auto pt-5">
                      {estado === 'finalizada' && (
                        <div className="rounded-xl bg-gray-50 p-3 mb-3 text-sm text-gray-600">
                          <p className="font-semibold">
                            {subasta.ganador_id
                              ? `Ganador: ${subasta.ganador_nombre || 'Nombre no disponible'}`
                              : 'Finalizó sin ganador'}
                          </p>
                        </div>
                      )}

                      {estado === 'cancelada' && (
                        <p className="text-sm text-red-600 mb-3">
                          Esta subasta fue cancelada.
                        </p>
                      )}

                      <Link
                        to={`/subasta/${subasta.id}`}
                        className="block w-full text-center px-4 py-3 rounded-full text-white font-semibold hover:opacity-90 transition"
                        style={{
                          backgroundColor:
                            estado === 'en_curso'
                              ? '#4DD9E8'
                              : '#FF4DB8'
                        }}
                      >
                        {estado === 'en_curso'
                          ? 'Ver subasta y ofertar'
                          : 'Ver detalles'}
                      </Link>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}

export default Subastas
