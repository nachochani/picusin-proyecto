
import { useEffect, useState } from 'react'

function useReloj() {
  const [ahora, setAhora] = useState(() => Date.now())

  useEffect(() => {
    const intervalo = setInterval(() => {
      setAhora(Date.now())
    }, 1000)

    return () => clearInterval(intervalo)
  }, [])

  return ahora
}

export default useReloj
