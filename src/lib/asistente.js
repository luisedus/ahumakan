import { pesos } from './pedido.js'
const limpiar = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

// Respuestas fijas con datos de Ahumakan. Si nada coincide, pasa al dueño.
export function responder(pregunta, productos) {
  const p = limpiar(pregunta)
  const hay = (...x) => x.some((w) => new RegExp('\\b' + w).test(p))
  if (hay('vomit', 'diarrea', 'sangre', 'enferm', 'medic', 'operad', 'rinon', 'renal', 'pancrea', 'diabet', 'gestan', 'embaraz', 'prena', 'lactan'))
    return { texto: 'Eso lo debe revisar tu médico veterinario antes de cambiarle la comida. Si es urgente, llévalo ya. Si quieres, también puedes contarle al dueño.', dueno: true }
  if (hay('alerg', 'hipoalerg', 'sensib', 'no puede comer', 'intoleran'))
    return { texto: 'Equino + Omega es libre de pollo. Lleva equino, hígado de res y aceite de pescado. Si tu perro tiene una alergia diagnosticada, revisa los ingredientes con tu veterinario.', producto: 'equino' }
  if (hay('hoy', 'manana', 'horario', 'hora', 'cuando llega', 'tardan', 'tarda'))
    return { texto: 'El tiempo de entrega puede variar según la demanda y la distancia. El dueño te confirma el tuyo. Te paso a su WhatsApp con esta conversación.', dueno: true }
  if (hay('factura', 'queja', 'reclam', 'devol', 'pagar', 'pago', 'tarjeta', 'transfer', 'efectivo', 'dueno', 'persona', 'humano', 'mayoreo'))
    return { texto: 'Eso lo confirma el dueño. Te paso a su WhatsApp con esta conversación para que no repitas nada.', dueno: true }
  if (hay('envio', 'entrega', 'domicilio', 'reparto', 'llevan', 'costo de env'))
    return { texto: 'Tienes 3 opciones: entrega gratis en Bodega Aurrera Haciendas, DiDi o Activa. En DiDi y Activa pagas la mitad; con Activa, desde $17.50 según la distancia. Si tu compra alcanza, el envío es gratis.', ir: 'beneficios' }
  if (hay('registr', 'mi cuenta', 'correo'))
    return { texto: 'Registrarte es gratis y opcional: puedes pedir sin cuenta. Con tu correo tienes 65 % menos en el envío, y 5 % de descuento en compras de 7 kg o más con envío gratis.', ir: 'beneficios' }
  if (hay('frecuente', 'beneficio', 'descuento', 'promo'))
    return { texto: 'Eres cliente frecuente si durante 3 meses compras al menos 2 veces al mes, o haces una compra grande cada 1 o 2 meses. Tu envío es gratis en el municipio de Aguascalientes, sin importar la distancia. En los demás municipios te descontamos 70 %.', ir: 'beneficios' }
  if (hay('cuanto come', 'cuanto le doy', 'cuanto le toca', 'cantidad', 'porcion', 'racion', 'gramos', 'calcul'))
    return { texto: 'Depende de su peso, etapa y objetivo. La calculadora te lo dice en gramos.', ir: 'calculadora' }
  const visto = productos.find((x) => x.claves.some((c) => p.includes(c)))
  if (hay('precio', 'cuesta', 'vale', 'costo', 'cuanto') || visto) {
    if (visto) return visto.variantes.length
      ? { texto: `${visto.nombre}: ${visto.variantes.map((v) => `${v.presentacion} ${pesos(v.precio)}`).join(', ')}.`, producto: visto.id }
      : { texto: `El precio de ${visto.nombre} te lo confirma el dueño.`, dueno: true }
    return { texto: 'El kilo de Res + Pollo y de Pollo + Omega cuesta $60, Alto Rendimiento $90, Equino + Omega $95 y Ternera $110. También hay medios kilos y paquetes con regalo.', ir: 'formulas' }
  }
  if (hay('cocin', 'cocid', 'crud', 'hervir', 'sarten', 'microondas', 'como se da', 'como darlo', 'como lo doy', 'servir', 'prepar'))
    return { texto: 'Descongélalo en el refrigerador de 12 a 24 horas. Crudo: sírvelo frío. Cocinado: séllalo de 3 a 5 minutos en sartén, sin condimentos. Después lávate las manos y lava el plato y lo que usaste.', ir: 'preparacion' }
  if (hay('descongel', 'congel', 'dura', 'refri', 'conserv', 'caduc', 'guard'))
    return { texto: 'Congelado a -18 °C dura hasta 6 meses, y refrigerado de 0 a 4 °C hasta 4 días. Descongélalo en el refrigerador, no a temperatura ambiente.' }
  if (hay('croqueta', 'mezcl', 'cambi', 'transic', 'empez', 'mixt'))
    return { texto: 'Sí se puede combinar con croquetas. Para cambiarlo, empieza con 25 % de Ahumakan los días 1 y 2, 50 % los días 3 y 4, 75 % los días 5 y 6, y 100 % desde el día 7.', ir: 'cambio' }
  if (hay('ingredient', 'que lleva', 'que contiene', 'barf', 'verdura', 'solo carne'))
    return { texto: 'BARF es comida natural y cruda. No es solo carne: lleva vísceras, verduras y omega. Cada fórmula muestra sus ingredientes.', ir: 'formulas' }
  if (hay('hola', 'buen', 'gracias')) return { texto: 'Con gusto. Pregúntame por precios, porciones, envíos o cómo darle el alimento.' }
  return { texto: 'No tengo esa respuesta. Mejor te paso con el dueño por WhatsApp.', dueno: true }
}
