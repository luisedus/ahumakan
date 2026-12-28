import { CONFIG } from '../config.js'
import { PRODUCTOS, VARIANTES } from '../datos.js'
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
  const [a, p] = await Promise.all([c.from('ajustes').select('*').single(), c.from('productos').select('*')])
  if (a.error || p.error) return false
  const x = a.data
  Object.assign(CONFIG, {
    maximoEnvio: +x.maximo_envio, descuentoEnvio: +x.descuento_envio, extraRegistro: +x.extra_registro, descuentoGrande: +x.descuento_grande,
    descuentoForaneo: +x.descuento_foraneo, compraGrandeKg: +x.compra_grande_kg, comprasPorMes: x.compras_por_mes, diasAvisoAntes: x.dias_aviso_antes,
    municipio: x.municipio, lluvia: x.lluvia, festivo: x.festivo,
    didi: x.didi_base === null ? null : { minimo: +x.didi_minimo, base: +x.didi_base, porKm: +x.didi_por_km },
  })
  const porId = Object.fromEntries(p.data.map((v) => [v.id, { precio: +v.precio, kg: +v.kg, agotado: !v.disponible }]))
  for (const v of [...PRODUCTOS.flatMap((q) => q.variantes), ...Object.values(VARIANTES)]) Object.assign(v, porId[v.id])
  return true
}

export async function guardarPedido(pedido) {
  if (!bd) return
  const { error } = await (await bd).rpc('crear_pedido', { pedido })
  if (error) throw error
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
