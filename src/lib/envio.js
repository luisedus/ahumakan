export const MUNICIPIOS = ['Aguascalientes', 'Jesús María', 'San Francisco de los Romo', 'Asientos', 'Calvillo', 'Cosío', 'El Llano', 'Pabellón de Arteaga', 'Rincón de Romos', 'San José de Gracia', 'Tepezalá']

// cliente === null significa que el dueño confirma el precio.
export function opcionesEnvio({ municipio, kg }, config) {
  const muni = municipio || config.municipio
  const precio = muni === config.municipio ? config.envioFijo : config.envioMunicipios[muni] ?? null
  const gratis = kg >= config.envioGratisKg
  return [
    { id: 'punto', nombre: config.punto.nombre, cliente: 0, motivo: config.punto.nombre },
    { id: 'domicilio', nombre: 'A domicilio', cliente: precio === null ? null : gratis ? 0 : precio,
      motivo: precio === null ? 'El dueño te confirma el precio para tu municipio' : gratis ? `Gratis por llevar ${config.envioGratisKg} kg o más` : `Gratis desde ${config.envioGratisKg} kg` },
  ]
}

// Registrados: descuento en compras grandes cuyo envío sale gratis.
export const descuentoCompra = ({ envio, kg, subtotal, nivel }, config) =>
  nivel?.registrado && envio?.cliente === 0 && kg >= config.envioGratisKg ? Math.round(subtotal * config.descuentoGrande * 100) / 100 : 0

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
