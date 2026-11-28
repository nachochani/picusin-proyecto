import useReloj from '../hooks/useReloj'

export function convertirFechaSubasta(fecha) {
  if (!fecha) return NaN

  const tieneZonaHoraria =
    /(?:Z|[+-]\d{2}:\d{2})$/i.test(fecha)

  return new Date(
    tieneZonaHoraria ? fecha : `${fecha}-03:00`
  ).getTime()
}

export function obtenerEstadoSubasta(
  subasta,
  ahora = Date.now()
) {
  if (subasta.estado !== 'activa') {
    return subasta.estado
  }

  const inicio = convertirFechaSubasta(
    subasta.fecha_inicio
  )

  const fin = convertirFechaSubasta(
    subasta.fecha_fin
  )

  if (!Number.isFinite(inicio) || !Number.isFinite(fin)) {
    return 'sin_fecha'
  }

  if (ahora < inicio) return 'programada'
  if (ahora >= fin) return 'finalizando'

  return 'en_curso'
}

export function formatearFechaSubasta(fecha) {
  const timestamp = convertirFechaSubasta(fecha)

  if (!Number.isFinite(timestamp)) {
    return 'No disponible'
  }

  return new Date(timestamp).toLocaleString('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  })
}

export const textosEstadoSubasta = {
  programada: 'Programada',
  en_curso: 'En curso',
  finalizando: 'Finalizando',
  finalizada: 'Finalizada',
  cancelada: 'Cancelada',
  sin_fecha: 'Horario no disponible'
}

export const coloresEstadoSubasta = {
  programada: 'bg-blue-100 text-blue-700',
  en_curso: 'bg-green-100 text-green-700',
  finalizando: 'bg-amber-100 text-amber-700',
  finalizada: 'bg-gray-200 text-gray-700',
  cancelada: 'bg-red-100 text-red-700',
  sin_fecha: 'bg-gray-100 text-gray-500'
}

function CuentaRegresiva({ subasta, compacto = false }) {
  const ahora = useReloj()

  const estado = obtenerEstadoSubasta(subasta, ahora)

  if (estado === 'cancelada') {
    return (
      <p className="text-sm font-semibold text-red-600">
        Subasta cancelada
      </p>
    )
  }

  if (estado === 'finalizada') {
    return (
      <p className="text-sm font-semibold text-gray-600">
        Subasta finalizada
      </p>
    )
  }

  if (estado === 'finalizando') {
    return (
      <p className="text-sm font-semibold text-amber-600">
        Finalizando subasta...
      </p>
    )
  }

  if (estado === 'sin_fecha') {
    return (
      <p className="text-sm text-gray-500">
        Horario no disponible
      </p>
    )
  }

  const fechaObjetivo = convertirFechaSubasta(
    estado === 'programada'
      ? subasta.fecha_inicio
      : subasta.fecha_fin
  )

  const segundosTotales = Math.max(
    0,
    Math.ceil((fechaObjetivo - ahora) / 1000)
  )

  const dias = Math.floor(segundosTotales / 86400)

  const horas = Math.floor(
    (segundosTotales % 86400) / 3600
  )

  const minutos = Math.floor(
    (segundosTotales % 3600) / 60
  )

  const segundos = segundosTotales % 60

  const formato = (valor) =>
    String(valor).padStart(2, '0')

  const titulo =
    estado === 'programada'
      ? 'Comienza en'
      : 'Finaliza en'

  const urgente =
    estado === 'en_curso' &&
    segundosTotales <= 300

  const unidades = [
    { valor: dias, etiqueta: 'Días' },
    { valor: horas, etiqueta: 'Horas' },
    { valor: minutos, etiqueta: 'Min' },
    { valor: segundos, etiqueta: 'Seg' },
  ]

  if (compacto) {
    return (
      <div className="mt-2">
        <p className="text-xs text-gray-500">
          {titulo}
        </p>

        <p
          className={`text-sm font-bold tabular-nums ${
            urgente ? 'text-red-600' : 'text-purple-600'
          }`}
        >
          {dias > 0 ? `${dias}d ` : ''}
          {formato(horas)}:
          {formato(minutos)}:
          {formato(segundos)}
        </p>
      </div>
    )
  }

  return (
    <div className="rounded-xl bg-gray-50 p-4">
      <p className="text-center text-sm font-semibold text-gray-600 mb-3">
        {titulo}
      </p>

      <div className="grid grid-cols-4 gap-2">
        {unidades.map((unidad) => (
          <div
            key={unidad.etiqueta}
            className="rounded-lg bg-white border border-gray-200 p-2 text-center"
          >
            <p
              className={`text-xl sm:text-2xl font-bold tabular-nums ${
                urgente
                  ? 'text-red-600'
                  : 'text-purple-600'
              }`}
            >
              {formato(unidad.valor)}
            </p>

            <p className="text-xs text-gray-500">
              {unidad.etiqueta}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

export default CuentaRegresiva
