import { CONFIG } from '../config.js'
import { PRODUCTOS, VARIANTES } from '../datos.js'
import { hoy, horariosDe } from './agenda.js'
import { PREVIA } from './ubicacion.js'

// La clave publicable puede estar en el navegador: los permisos viven en la base (RLS).
const URL_BD = 'https://xjloakrpoqnzhnyhqneu.supabase.co'
const CLAVE = 'sb_publishable_Z8Yzdif2DjshNG1VcP5g1A_yzBVToXO'
// En la vista previa no hay red, así que no hay base.
export const bd = PREVIA ? null : import('@supabase/supabase-js').then((m) => m.createClient(URL_BD, CLAVE))
bd?.catch(() => {})

// Precios y reglas que el dueño cambia en la base. Si no responde, quedan los de los archivos.
export async function cargarTienda() {
  if (!bd) return false
  const c = await bd
  const [a, p, z, t] = await Promise.all([c.from('ajustes').select('*').single(), c.from('productos').select('*'), c.from('zonas').select('*').order('dia'), c.rpc('acepta_transferencia')])
  if (a.error || p.error || z.error) return false
  const x = a.data
  Object.assign(CONFIG, {
    envioFijo: +x.envio_fijo, envioGratisKg: +x.envio_gratis_kg, compraMinima: +x.compra_minima, descuentoGrande: +x.descuento_grande,
    compraGrandeKg: +x.compra_grande_kg, comprasPorMes: x.compras_por_mes, diasAvisoAntes: x.dias_aviso_antes, municipio: x.municipio, envioMunicipios: x.envio_municipios, pagos: { mercadopago: x.mercado_pago === true, transferencia: !x.mercado_pago && t.data === true },
    agenda: { inicio: x.hora_inicio.slice(0, 5), porHora: x.entregas_por_hora, porDia: x.entregas_por_dia, semanas: x.semanas_agenda }, zonas: z.data,
  })
  const porId = Object.fromEntries(p.data.map((v) => [v.id, { precio: +v.precio, kg: +v.kg, agotado: !v.disponible }]))
  for (const v of [...PRODUCTOS.flatMap((q) => q.variantes), ...Object.values(VARIANTES)]) Object.assign(v, porId[v.id])
  return true
}

export async function horariosLibres(zona) {
  if (!bd) return horariosDe(zona.dia, hoy(), CONFIG)
  const { data, error } = await (await bd).rpc('horarios_libres', { zona: zona.id })
  if (error) throw error
  return data.map((x) => ({ dia: x.dia, hora: x.hora.slice(0, 5) }))
}
export async function soyDueno() {
  if (!bd) return true
  const { data } = await (await bd).rpc('soy_dueno')
  return data === true
}

export async function guardarPedido(pedido) {
  if (!bd) throw new Error('La vista previa no aparta horarios')
  const { error } = await (await bd).rpc('crear_pedido', { pedido })
  if (error) throw error
}

const pide = async (nombre, datos) => { const { data, error } = await (await bd).rpc(nombre, datos); if (error) throw error; return data }
// Datos para transferir ese pedido, o null si no aplica.
export const pagarPorTransferencia = (pedido) => pide('pagar_por_transferencia', { pedido })
export const pagarAlRecibir = (pedido) => pide('pagar_al_recibir', { pedido })
export const estadoPedido = (pedido) => pide('estado_pedido', { pedido })
// Enlace de Mercado Pago para pagar ese pedido.
export async function pagarEnLinea(pedido) {
  const { data, error } = await (await bd).functions.invoke('pagar', { body: { pedido, volver: location.origin + location.pathname } })
  if (error || !data?.enlace) throw error || new Error('Sin enlace')
  return data.enlace
}

export async function leerComentarios() {
  if (!bd) return []
  const { data } = await (await bd).from('comentarios').select('id,nombre,perro,estrellas,texto').eq('aprobado', true).order('creado_en', { ascending: false }).limit(20)
  return data || []
}
export async function mandarComentario(c) {
  const { error } = await (await bd).from('comentarios').insert(c)
  if (error) throw error
}

export function nuevoId() {
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-')
}
