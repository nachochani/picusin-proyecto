const unidades = [
  '', 'uno', 'dos', 'tres', 'cuatro',
  'cinco', 'seis', 'siete', 'ocho', 'nueve'
]

const especiales = [
  'diez', 'once', 'doce', 'trece', 'catorce',
  'quince', 'dieciséis', 'diecisiete',
  'dieciocho', 'diecinueve', 'veinte',
  'veintiuno', 'veintidós', 'veintitrés',
  'veinticuatro', 'veinticinco', 'veintiséis',
  'veintisiete', 'veintiocho', 'veintinueve'
]

const decenas = [
  '', '', '', 'treinta', 'cuarenta',
  'cincuenta', 'sesenta', 'setenta',
  'ochenta', 'noventa'
]

const centenas = [
  '', 'ciento', 'doscientos', 'trescientos',
  'cuatrocientos', 'quinientos', 'seiscientos',
  'setecientos', 'ochocientos', 'novecientos'
]

function apocopar(texto) {
  return texto
    .replace(/veintiuno$/, 'veintiún')
    .replace(/uno$/, 'un')
}

function convertirEntero(numero) {
  if (numero === 0) return 'cero'

  if (numero < 10) {
    return unidades[numero]
  }

  if (numero < 30) {
    return especiales[numero - 10]
  }

  if (numero < 100) {
    const decena = Math.floor(numero / 10)
    const resto = numero % 10

    return decenas[decena] +
      (resto ? ` y ${unidades[resto]}` : '')
  }

  if (numero === 100) return 'cien'

  if (numero < 1000) {
    const centena = Math.floor(numero / 100)
    const resto = numero % 100

    return centenas[centena] +
      (resto ? ` ${convertirEntero(resto)}` : '')
  }

  if (numero < 1000000) {
    const miles = Math.floor(numero / 1000)
    const resto = numero % 1000

    const textoMiles = miles === 1
      ? 'mil'
      : `${apocopar(convertirEntero(miles))} mil`

    return textoMiles +
      (resto ? ` ${convertirEntero(resto)}` : '')
  }

  const millones = Math.floor(numero / 1000000)
  const resto = numero % 1000000

  const textoMillones = millones === 1
    ? 'un millón'
    : `${apocopar(convertirEntero(millones))} millones`

  return textoMillones +
    (resto ? ` ${convertirEntero(resto)}` : '')
}

export default function numeroALetras(monto) {
  const valor = Number(monto)

  if (
    !Number.isFinite(valor) ||
    valor < 0 ||
    valor >= 1000000000000
  ) {
    return 'Importe fuera de rango'
  }

  const totalCentavos = Math.round(valor * 100)
  const pesos = Math.floor(totalCentavos / 100)
  const centavos = totalCentavos % 100

  if (pesos >= 1000000000000) {
    return 'Importe fuera de rango'
  }

  let texto = apocopar(convertirEntero(pesos))

  if (pesos === 1) {
    texto += ' peso'
  } else if (pesos > 0 && pesos % 1000000 === 0) {
    texto += ' de pesos'
  } else {
    texto += ' pesos'
  }

  if (centavos > 0) {
    texto += ` con ${apocopar(convertirEntero(centavos))}`
    texto += centavos === 1 ? ' centavo' : ' centavos'
  }

  return texto.charAt(0).toUpperCase() + texto.slice(1)
}