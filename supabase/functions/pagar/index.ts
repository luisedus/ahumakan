// Crea el cobro de un pedido en Mercado Pago y devuelve el enlace. El total sale de la base, nunca del navegador.
const env = (k: string) => Deno.env.get(k) ?? ''
const BASE = env('SUPABASE_URL')
const LLAVE = env('SUPABASE_SERVICE_ROLE_KEY')
const MP = env('MP_API') || 'https://api.mercadopago.com'
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' }
const responde = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...cors, 'content-type': 'application/json' } })
const cabeceras = { apikey: LLAVE, authorization: `Bearer ${LLAVE}`, 'content-type': 'application/json' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

// Solo regresa al cliente a la tienda (secreto SITIO_URL) o a los entornos de prueba.
function sitio(volver: string) {
  try {
    const u = new URL(volver)
    const permitidos = env('SITIO_URL').split(',').map((x) => x.trim()).filter(Boolean).map((x) => new URL(x).origin)
    if (permitidos.includes(u.origin) || u.hostname === 'localhost' || u.hostname.endsWith('.app.github.dev')) return u.origin + u.pathname
  } catch { /* dirección no válida */ }
  return null
}

export async function pagar(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  if (req.method !== 'POST') return responde({ error: 'Método no permitido' }, 405)
  const token = env('MP_ACCESS_TOKEN')
  if (!token) return responde({ error: 'El pago en línea no está configurado' }, 503)
  const { pedido, volver } = await req.json().catch(() => ({}))
  if (!UUID.test(pedido ?? '')) return responde({ error: 'Pedido no válido' }, 400)
  const regreso = sitio(volver ?? '')
  if (!regreso) return responde({ error: 'Sitio no permitido' }, 400)

  const fila = `${BASE}/rest/v1/pedidos?id=eq.${pedido}`
  const r = await fetch(`${fila}&select=folio,total,envio,estado,pagado_en,creado_en,mp_enlace,mp_total`, { headers: cabeceras })
  if (!r.ok) return responde({ error: 'No se pudo leer el pedido' }, 502)
  const [p] = await r.json()
  if (!p || p.pagado_en || p.envio === null || !['pendiente', 'confirmado'].includes(p.estado)) return responde({ error: 'Este pedido no se puede pagar en línea' }, 409)
  // La hora se aparta 24 horas: el cobro vence antes para que nadie pague sin horario.
  const vence = Date.parse(p.creado_en) + 23 * 3600_000
  if (vence < Date.now() + 1800_000) return responde({ error: 'Este pedido ya venció. Haz uno nuevo.' }, 409)
  // Reutiliza el cobro para no generar dos del mismo pedido.
  if (p.mp_enlace && Number(p.mp_total) === Number(p.total)) return responde({ enlace: p.mp_enlace })

  const fecha = new Date(vence).toISOString().replace('Z', '+00:00')
  const con = (x: string) => `${regreso}?pago=${x}&pedido=${pedido}`
  const m = await fetch(`${MP}/checkout/preferences`, {
    method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      items: [{ id: p.folio, title: `Pedido Ahumakan ${p.folio}`, quantity: 1, currency_id: 'MXN', unit_price: Number(p.total) }],
      external_reference: pedido, notification_url: `${BASE}/functions/v1/mercadopago-aviso`,
      back_urls: { success: con('listo'), pending: con('pendiente'), failure: con('fallo') },
      ...(regreso.startsWith('https:') ? { auto_return: 'approved' } : {}),
      expires: true, expiration_date_to: fecha, date_of_expiration: fecha,
    }),
  })
  const pref = await m.json().catch(() => null)
  if (!m.ok || !pref?.init_point) { console.error('Mercado Pago', m.status, pref?.message); return responde({ error: 'Mercado Pago no respondió' }, 502) }
  const g = await fetch(fila, { method: 'PATCH', headers: cabeceras, body: JSON.stringify({ metodo_pago: 'mercadopago', mp_enlace: pref.init_point, mp_total: p.total }) })
  if (!g.ok) return responde({ error: 'No se pudo guardar el cobro' }, 502)
  return responde({ enlace: pref.init_point })
}
if (import.meta.main) Deno.serve(pagar)
