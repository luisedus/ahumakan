// Tarifas de Activa Delivery Service.
export const TRAMOS = [
  { hasta: 1.5, costo: 35, texto: 'Hasta 1.5 km' },
  { hasta: 3, costo: 40, texto: 'De 1.6 a 3 km' },
  { hasta: 5.5, costo: 50, texto: 'De 3.1 a 5.5 km' },
  { hasta: 8, costo: 60, texto: 'De 5.6 a 8 km' },
  { hasta: 10, costo: 70, texto: 'De 8.1 a 10 km' },
]
export const MUNICIPIOS = ['Aguascalientes', 'Jesús María', 'San Francisco de los Romo', 'Asientos', 'Calvillo', 'Cosío', 'El Llano', 'Pabellón de Arteaga', 'Rincón de Romos', 'San José de Gracia', 'Tepezalá']
export const KM_EXTRA = 5
export const RECARGO_LLUVIA = 20
export const RECARGO_FESTIVO = 20

export function tarifaRepartidor(km, { lluvia = false, festivo = false } = {}) {
  if (!(km > 0)) return null
  const tramo = TRAMOS.find((t) => km <= t.hasta)
  const base = tramo ? tramo.costo : 70 + Math.ceil(km - 10) * KM_EXTRA
  return base + (lluvia ? RECARGO_LLUVIA : 0) + (festivo ? RECARGO_FESTIVO : 0)
}

export function tarifaDidi(km, didi) {
  return didi && km > 0 ? Math.ceil(Math.max(didi.minimo, didi.base + didi.porKm * km)) : null
}

// Compra mínima para que Ahumakan pueda pagar todo el envío.
export const compraParaGratis = (tarifa, config) => Math.ceil(tarifa / config.maximoEnvio - 1e-9)

// Mejor descuento que le toca al cliente, de 0 a 1.
export function descuento({ municipio, subtotal = 0, tarifa, nivel }, config) {
  if (tarifa !== null && subtotal >= compraParaGratis(tarifa, config)) return { parte: 1, motivo: 'Gratis por el monto de tu compra' }
  if (nivel?.frecuente && municipio === config.municipio) return { parte: 1, motivo: 'Gratis por ser cliente frecuente' }
  if (nivel?.frecuente && !(nivel.registrado && config.descuentoEnvio + config.extraRegistro > config.descuentoForaneo)) return { parte: config.descuentoForaneo, motivo: `${Math.round(config.descuentoForaneo * 100)} % menos por ser cliente frecuente` }
  if (nivel?.registrado) { const parte = Math.min(1, config.descuentoEnvio + config.extraRegistro); return { parte, motivo: `${Math.round(parte * 100)} % menos por estar registrado` } }
  return { parte: config.descuentoEnvio, motivo: `${Math.round(config.descuentoEnvio * 100)} % menos, lo paga Ahumakan` }
}

// Registrados: descuento en la compra si es grande y su envío sale gratis.
export const descuentoCompra = ({ envio, kg, subtotal, nivel }, config) =>
  nivel?.registrado && envio?.cliente === 0 && kg >= config.compraGrandeKg ? Math.round(subtotal * config.descuentoGrande * 100) / 100 : 0

// cliente === null significa que falta la distancia o la tarifa.
export function opcionesEnvio({ km, municipio, subtotal, nivel }, config) {
  const armar = (id, nombre, tarifa) => {
    const d = descuento({ municipio: municipio || config.municipio, subtotal, tarifa, nivel }, config)
    return { id, nombre, tarifa, motivo: d.motivo, cliente: d.parte === 1 ? 0 : tarifa === null ? null : Math.round(tarifa * (1 - d.parte) * 100) / 100 }
  }
  return [
    { id: 'punto', nombre: config.punto.nombre, tarifa: 0, cliente: 0, motivo: 'Entrega gratis en este punto' },
    armar('didi', 'DiDi', tarifaDidi(km, config.didi)),
    armar('activa', 'Activa', tarifaRepartidor(km, config)),
  ]
}

// Distancia en línea recta por 1.3, que se aproxima al recorrido por calle.
export function distanciaKm(a, b) {
  const r = (g) => (g * Math.PI) / 180
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(h)) * 1.3
}

const DIA = 86400000
// Reglas del dueño: hay que cumplir 3 meses seguidos para ser cliente frecuente.
export function nivelCliente(pedidos, config, hoy = Date.now()) {
  const hace = pedidos.map((p) => ({ dias: (hoy - p.fecha) / DIA, kg: p.kg })).filter((p) => p.dias >= 0)
  const mes = (i) => hace.filter((p) => p.dias >= i * 30 && p.dias < (i + 1) * 30).length
  const antiguedad = Math.max(0, ...hace.map((p) => p.dias))
  const constante = [0, 1, 2].every((i) => mes(i) >= config.comprasPorMes)
  // Ningún hueco de más de 60 días sin compra grande en los últimos 90.
  const grandes = hace.filter((p) => p.kg >= config.compraGrandeKg && p.dias < 90).map((p) => p.dias).sort((a, b) => a - b)
  const grande = grandes.length > 0 && [0, ...grandes, 90].every((d, i, l) => i === 0 || d - l[i - 1] <= 60)
  return { frecuente: antiguedad >= 90 && (constante || grande), esteMes: mes(0) }
}
