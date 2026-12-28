export const pesos = (n) => '$' + n.toLocaleString('es-MX', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })
export const enlaceWhatsApp = (tel, texto) => `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`

export function resumen(carrito, variantes) {
  const lineas = Object.entries(carrito)
    .filter(([id, n]) => n > 0 && variantes[id])
    .map(([id, cantidad]) => ({ ...variantes[id], cantidad, total: variantes[id].precio * cantidad }))
  return {
    lineas,
    subtotal: lineas.reduce((s, l) => s + l.total, 0),
    kg: lineas.reduce((s, l) => s + l.kg * l.cantidad, 0),
    piezas: lineas.reduce((s, l) => s + l.cantidad, 0),
  }
}

export function mensajePedido({ lineas, subtotal, envio, distancia, datos }) {
  const total = subtotal + (envio.cliente ?? 0)
  return [
    'Hola, quiero hacer este pedido:',
    ...lineas.map((l) => `• ${l.cantidad} × ${l.nombre} ${l.presentacion}: ${pesos(l.total)}`),
    '',
    `Productos: ${pesos(subtotal)}`,
    `Entrega: ${envio.nombre}${envio.id !== 'punto' && distancia ? `, ${distancia}` : ''}`,
    `Envío: ${envio.cliente === null ? `por confirmar (${envio.motivo})` : envio.cliente === 0 ? 'gratis' : pesos(envio.cliente)}`,
    `Total: ${pesos(total)}${envio.cliente === null ? ' más envío' : ''}`,
    '',
    `Nombre: ${datos.nombre}`,
    ...(envio.id === 'punto' ? [] : [`Dirección: ${datos.direccion}, ${datos.municipio}`]),
    ...(datos.perro ? [`Mi perro: ${datos.perro}`] : []),
    ...(datos.avisar ? ['Sí quiero recibir recordatorios y avisos de mis beneficios por WhatsApp.'] : []),
  ].join('\n')
}
