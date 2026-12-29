export const pesos = (n) => '$' + n.toLocaleString('es-MX', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })
export const enlaceWhatsApp = (tel, texto) => `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`

// Diez dígitos, o null. Acepta espacios, guiones y +52.
export const telefonoValido = (t) => { const d = (t || '').replace(/\D/g, '').replace(/^52(?=\d{10}$)|^521(?=\d{10}$)/, ''); return d.length === 10 ? d : null }

export function resumen(carrito, variantes) {
  const lineas = Object.entries(carrito)
    .filter(([id, n]) => n > 0 && variantes[id] && !variantes[id].agotado)
    .map(([id, cantidad]) => ({ ...variantes[id], cantidad, total: variantes[id].precio * cantidad }))
  return {
    lineas,
    subtotal: lineas.reduce((s, l) => s + l.total, 0),
    kg: lineas.reduce((s, l) => s + l.kg * l.cantidad, 0),
    piezas: lineas.reduce((s, l) => s + l.cantidad, 0),
  }
}

export function mensajePedido({ lineas, subtotal, envio, descuento = 0, datos, folio, cita }) {
  const total = subtotal - descuento + (envio.cliente ?? 0)
  return [
    `Hola, quiero hacer este pedido${folio ? ` (${folio})` : ''}:`,
    ...lineas.map((l) => `• ${l.cantidad} × ${l.nombre} ${l.presentacion}: ${pesos(l.total)}`),
    '',
    `Productos: ${pesos(subtotal)}`,
    ...(descuento ? [`Descuento por estar registrado: -${pesos(descuento)}`] : []),
    `Entrega: ${envio.nombre}${cita?.zona ? `, zona ${cita.zona}` : ''}`,
    ...(cita?.cuando ? [`Horario: ${cita.cuando}`] : []),
    ...(cita?.repetir ? [`Repetir: ${cita.repetir}`] : []),
    `Envío: ${envio.cliente === null ? 'por confirmar' : envio.cliente === 0 ? 'gratis' : pesos(envio.cliente)}`,
    `Total: ${pesos(total)}${envio.cliente === null ? ' más envío' : ''}`,
    ...(datos.pago ? [`Pago: ${datos.pago}`] : []),
    '',
    `Nombre: ${datos.nombre}`,
    ...(envio.id === 'punto' ? [] : [`Dirección: ${datos.direccion}, ${datos.municipio}`]),
    ...(datos.perro ? [`Mi perro: ${datos.perro}`] : []),
    ...(datos.avisar ? ['Sí quiero recibir recordatorios y avisos de mis beneficios por WhatsApp.'] : []),
  ].join('\n')
}
