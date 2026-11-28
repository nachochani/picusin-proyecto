
import { useEffect, useState, useCallback, useRef } from 'react'
import api from '../api'

function useConsultaPeriodica(
  url,
  intervalo = 5000,
  habilitado = true
) {
  const [datos, setDatos] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const solicitudRef = useRef(null)

  const actualizar = useCallback(async () => {
    if (!habilitado || !url) return

    // Cancelar una consulta anterior para evitar
    // que una respuesta vieja sobrescriba datos nuevos.
    solicitudRef.current?.abort()

    const controlador = new AbortController()
    solicitudRef.current = controlador

    try {
      const respuesta = await api.get(url, {
        signal: controlador.signal
      })

      if (!controlador.signal.aborted) {
        setDatos(respuesta.data)
        setError('')
      }

      return respuesta.data

    } catch (err) {
      if (!controlador.signal.aborted) {
        const detalle = err.response?.data?.detail

        setError(
          typeof detalle === 'string'
            ? detalle
            : 'No se pudo actualizar la información.'
        )
      }

    } finally {
      if (!controlador.signal.aborted) {
        setCargando(false)
      }

      if (solicitudRef.current === controlador) {
        solicitudRef.current = null
      }
    }
  }, [url, habilitado])

  useEffect(() => {
    setDatos(null)
    setError('')

    if (!habilitado || !url) {
      setCargando(false)
      return
    }

    setCargando(true)
    actualizar()

    const temporizador = setInterval(() => {
      if (!solicitudRef.current) {
        actualizar()
      }
    }, intervalo)

    return () => {
      clearInterval(temporizador)
      solicitudRef.current?.abort()
      solicitudRef.current = null
    }
  }, [actualizar, intervalo, habilitado, url])

  return {
    datos,
    cargando,
    error,
    actualizar
  }
}

export default useConsultaPeriodica
