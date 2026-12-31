import { CONFIG } from '../config.js'
import { MUNICIPIOS } from './envio.js'
import { DIAS } from './agenda.js'
import { pesos } from './pedido.js'
const dias = (n) => 'los ' + DIAS[n] + (n > 5 ? 's' : '')
const limpiar = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

const semana = () => `Cada zona tiene su día: ${CONFIG.zonas.map((z) => `${z.nombre} ${dias(z.dia)}`).join(', ')}.`

// Respuestas fijas con datos de Ahumakan. Si nada coincide, pasa al dueño.
export function responder(pregunta, productos, pagos = {}) {
  const p = limpiar(pregunta)
  const hay = (...x) => x.some((w) => new RegExp('\\b' + w).test(p))
  if (hay('vomit', 'diarrea', 'sangre', 'enferm', 'medic', 'operad', 'rinon', 'renal', 'pancrea', 'diabet', 'gestan', 'embaraz', 'prena', 'lactan'))
    return { texto: 'Eso lo debe revisar tu médico veterinario antes de cambiarle la comida. Si es urgente, llévalo ya. Si quieres, también puedes contarle al dueño.', dueno: true }
  if (hay('alerg', 'hipoalerg', 'sensib', 'no puede comer', 'intoleran'))
    return { texto: 'Equino + Omega es libre de pollo, pero contiene huevo. También lleva equino, hígado de res y aceite de pescado. Si tu perro tiene una alergia diagnosticada, revisa los ingredientes con tu veterinario.', producto: 'equino' }
  if (hay('cura', 'remedio', 'medicina'))
    return { texto: 'Es alimento, no un medicamento: no cura enfermedades. Si tu perro tiene un problema de salud, revísalo con tu médico veterinario.' }
  if (hay('vegan', 'vegetarian', 'sin carne'))
    return { texto: 'No, todas nuestras fórmulas llevan carne. También llevan verduras, como camote, zanahoria y espinaca.', ir: 'formulas' }
  if (hay('gato', 'gatit', 'felin', 'minino'))
    return { texto: 'No, nuestras fórmulas son solo para perros. Los gatos necesitan otra nutrición.' }
  if (hay('no le gust', 'no se lo come', 'no se lo quiere', 'no lo quiere', 'no quiere comer', 'no lo come', 'lo rechaz', 'si no le gusta'))
    return { texto: 'Séllalo un poco en sartén para despertar el aroma, o agrégale nuestro sazonador de salmón o de res. Si deja de comer por completo o se ve decaído, llévalo a tu veterinario.', ir: 'preparacion', dueno: true }
  if (/lleg.*descongel/.test(p) || hay('mal estado', 'roto', 'rota', 'perforad', 'echado a perder', 'garantia', 'reembolso'))
    return { texto: 'Revísalo al recibirlo. Si llega roto o descongelado, mándale una foto al dueño por WhatsApp en ese momento: te lo repone o te devuelve tu dinero.', dueno: true }
  if (hay('hueso')) return { texto: 'No lleva hueso molido.', ir: 'formulas' }
  if (hay('conservador', 'quimic', 'colorante')) return { texto: 'No lleva conservadores, químicos ni colorantes. Por eso se mantiene congelado.' }
  if (hay('snack', 'premio', 'higadito', 'patita'))
    return { texto: 'Tenemos higaditos de res de 100 g y patitas de pollo de 150 g, a $80 la bolsa. Por ahora pídelos al dueño por WhatsApp.', dueno: true }
  if (hay('ingredient', 'que lleva', 'que contiene', 'barf', 'verdura', 'solo carne'))
    return { texto: 'BARF es comida natural y cruda. No es solo carne: lleva vísceras, verduras y omega. Cada fórmula muestra sus ingredientes.', ir: 'formulas' }
  // Pedidos ya hechos
  if (hay('cancel') || (hay('cambi', 'mover', 'modific') && hay('pedido', 'hora', 'el dia', 'mi dia', 'direccion', 'fecha')))
    return { texto: 'Puedes cambiarlo o cancelarlo hasta 24 horas antes de tu entrega. Escríbele al dueño por WhatsApp con tu nombre y tu folio.', dueno: true }
  if (hay('quincena', 'cada semana', 'cada mes', 'semanal', 'mensual', 'suscri', 'repetir', 'recurrente', 'automatic', 'cada 2', 'cada dos'))
    return { texto: 'Sí. Al hacer tu pedido eliges repetirlo cada semana, cada 2 o cada 4 semanas, y apartamos tu mismo día y hora. Pagas en cada entrega y puedes cancelar cuando quieras.' }
  // Pagos
  if (hay('segur', 'confiable', 'estafa', 'fraude') && hay('pag', 'tarjeta', 'linea', 'compr'))
    return pagos.mercadopago ? { texto: 'Sí. El pago se hace dentro de Mercado Pago, así que nosotros no vemos los datos de tu tarjeta. Nunca te pediremos tu NIP ni contraseñas.' }
      : { texto: 'Puedes pagar en efectivo cuando recibes tu pedido. Nunca te pediremos tu NIP ni contraseñas.' }
  if (hay('transfer', 'clabe', 'deposit', 'oxxo', 'tarjeta', 'mercado pago', 'pagar', 'pago', 'efectivo', 'terminal'))
    return pagos.mercadopago ? { texto: 'Al recibir pagas en efectivo. Si prefieres tarjeta, transferencia u OXXO, pagas antes en línea con Mercado Pago, con cualquier tarjeta, y tu pedido se confirma solo cuando llega el pago.' }
      : { texto: `Al recibir pagas en efectivo. ${pagos.transferencia ? 'También puedes elegir transferencia en tu pedido y te damos los datos.' : 'Otra forma de pago te la confirma el dueño.'}`, dueno: !pagos.transferencia }
  // Entregas
  if (hay('minim')) return { texto: `A domicilio la compra mínima es de ${pesos(CONFIG.compraMinima)}. Si quieres menos, puedes recogerlo gratis en ${CONFIG.punto.nombre}.`, ir: 'beneficios' }
  if (/llega.*congel/.test(p)) return { texto: 'Sí, llega congelado. Guárdalo de inmediato en el congelador.' }
  const municipio = MUNICIPIOS.find((m) => m !== CONFIG.municipio && p.includes(limpiar(m)))
  if (municipio) return CONFIG.envioMunicipios[municipio]
    ? { texto: `Sí llegamos a ${municipio}. El envío cuesta ${pesos(CONFIG.envioMunicipios[municipio])} y es gratis desde ${CONFIG.envioGratisKg} kg. El dueño te confirma el día y la hora.` }
    : { texto: `Para ${municipio}, el dueño te confirma el envío, el día y la hora.`, dueno: true }
  if (hay('recog', 'recoj', 'ubica', 'sucursal', 'donde estan', 'donde queda', 'local', 'tienda fisica', 'direccion'))
    return { texto: `Puedes recoger tu pedido gratis en ${CONFIG.punto.nombre}. El día y la hora los acuerdas con el dueño por WhatsApp.`, dueno: true }
  const zona = CONFIG.zonas.find((z) => hay(limpiar(z.nombre) + '\\b'))
  if (zona && hay('zona', 'entreg', 'dia', 'vivo', 'llegan', 'llevan')) return { texto: `En la zona ${zona.nombre} entregamos ${dias(zona.dia)}, de 2 pm a 9 pm. Al hacer tu pedido eliges una hora libre.` }
  const pedido = DIAS.findIndex((d) => d && hay(limpiar(d)))
  if (pedido > 0) {
    const z = CONFIG.zonas.filter((x) => x.dia === pedido).map((x) => x.nombre)
    return { texto: z.length ? `${dias(pedido).replace('los', 'Los')} entregamos en la zona ${z.join(' y ')}, de 2 pm a 9 pm.` : `${dias(pedido).replace('los', 'Los')} no entregamos. ${semana()}` }
  }
  if (hay('hoy', 'manana', 'horario', 'hora', 'que dia', 'cuando llega', 'cuando entreg', 'tardan', 'tarda', 'zona'))
    return { texto: `${semana()} Es de 2 pm a 9 pm, y al hacer tu pedido eliges una hora libre desde el día siguiente. El tiempo de entrega puede variar según la demanda y la distancia.`, dueno: true }
  if (hay('factura', 'queja', 'reclam', 'devol', 'dueno', 'persona', 'humano', 'mayoreo'))
    return { texto: 'Eso lo confirma el dueño. Te paso a su WhatsApp con esta conversación para que no repitas nada.', dueno: true }
  if (hay('envio', 'entrega', 'domicilio', 'reparto', 'llevan', 'costo de env'))
    return { texto: `A domicilio cuesta ${pesos(CONFIG.envioFijo)} en el municipio de ${CONFIG.municipio}, con compra mínima de ${pesos(CONFIG.compraMinima)}, y es gratis desde ${CONFIG.envioGratisKg} kg. También puedes recogerlo gratis en ${CONFIG.punto.nombre}.${Object.entries(CONFIG.envioMunicipios).map(([m, v]) => ` A ${m} cuesta ${pesos(v)}.`).join('')} En otros municipios el dueño te confirma el precio.`, ir: 'beneficios' }
  if (hay('registr', 'mi cuenta', 'correo'))
    return { texto: 'Registrarte es gratis y opcional: puedes pedir sin cuenta. Con tu correo tienes 5 % de descuento en compras de 10 kg o más y guardas tu historial.', ir: 'beneficios' }
  if (hay('recom', 'referi', 'invit'))
    return { texto: 'Si recomiendas Ahumakan y esa persona hace su primera compra, te llevas 1 kg gratis de Res + Pollo o de Pollo + Omega. Avísale al dueño por WhatsApp a quién recomendaste.', dueno: true }
  if (hay('frecuente', 'beneficio', 'descuento', 'promo'))
    return { texto: 'El envío es gratis desde 10 kg, y si recomiendas a alguien que compra te llevas 1 kg gratis. Con registro tienes 5 % de descuento en compras de 10 kg o más.', ir: 'beneficios' }
  if (hay('descongel', 'congel', 'dura', 'refri', 'conserv', 'caduc', 'guard'))
    return { texto: 'Congelado a -18 °C dura hasta 6 meses, y refrigerado de 0 a 4 °C hasta 4 días. Descongélalo en el refrigerador, no a temperatura ambiente.' }
  if (hay('cachorr'))
    return { texto: 'Sí, la calculadora da la porción para cachorros desde los 2 meses. Elige Cachorro y escribe sus meses. Cuál fórmula le conviene te lo dice el dueño.', ir: 'calculadora', dueno: true }
  if (hay('mejor') && hay('croqueta')) return { texto: 'Esa comparación te la explica mejor el dueño. Si quieres, puedes combinar los dos.', ir: 'cambio', dueno: true }
  if (hay('cuanto come', 'cuanto le doy', 'cuanto le toca', 'cantidad', 'porcion', 'racion', 'gramos', 'calcul'))
    return { texto: 'Depende de su peso, etapa y objetivo. La calculadora te lo dice en gramos.', ir: 'calculadora' }
  const visto = productos.find((x) => x.claves.some((c) => p.includes(c)))
  if (hay('precio', 'cuesta', 'vale', 'costo', 'cuanto') || visto) {
    if (visto) return visto.variantes.length
      ? { texto: `${visto.nombre}: ${visto.variantes.map((v) => `${v.presentacion} ${pesos(v.precio)}`).join(', ')}.`, producto: visto.id }
      : { texto: `El precio de ${visto.nombre} te lo confirma el dueño.`, dueno: true }
    return { texto: `Precio por kilo: ${productos.filter((x) => x.tipo === 'formula' && x.variantes.length).map((x) => `${x.nombre} ${pesos(x.variantes[0].precio)}`).join(', ')}. También hay medios kilos y paquetes con regalo.`, ir: 'formulas' }
  }
  if (hay('cocin', 'cocid', 'crud', 'hervir', 'sarten', 'microondas', 'como se da', 'como darlo', 'como lo doy', 'servir', 'prepar'))
    return { texto: 'Descongélalo en el refrigerador 12 horas antes. Crudo: sírvelo frío. Cocinado: séllalo de 3 a 5 minutos en sartén, sin condimentos. Después lávate las manos y lava el plato y lo que usaste.', ir: 'preparacion' }
  if (hay('croqueta', 'mezcl', 'cambi', 'transic', 'empez', 'mixt'))
    return { texto: 'Sí se puede combinar con croquetas. Para cambiarlo, empieza con 25 % de Ahumakan los días 1 y 2, 50 % los días 3 y 4, 75 % los días 5 y 6, y 100 % desde el día 7.', ir: 'cambio' }
  if (hay('gracias')) return { texto: 'Con gusto. Aquí estoy si te surge otra duda.' }
  if (hay('hola', 'buen', 'que tal')) return { texto: 'Hola. Pregúntame por precios, porciones, envíos o cómo darle el alimento.' }
  return { texto: 'No tengo esa respuesta. Mejor te paso con el dueño por WhatsApp.', dueno: true }
}
