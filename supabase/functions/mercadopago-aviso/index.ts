// Mercado Pago avisa aquí. No se confía en el aviso: se consulta el pago directo a Mercado Pago.
const env = (k: string) => Deno.env.get(k) ?? ''
const MP = env('MP_API') || 'https://api.mercadopago.com'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const fin = (texto: string, status = 200) => new Response(texto, { status })

async function firmaValida(req: Request, id: string, secreto: string) {
  const partes = Object.fromEntries((req.headers.get('x-signature') ?? '').split(',').map((x) => x.split('=').map((y) => y.trim())))
  const rid = req.headers.get('x-request-id')
  const texto = `id:${id.toLowerCase()};${rid ? `request-id:${rid};` : ''}ts:${partes.ts};`
  const llave = await crypto.subtle.importKey('raw', new TextEncoder().encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
  const v1 = /^[0-9a-f]{64}$/.test(partes.v1 ?? '') ? partes.v1 : '00'
  return crypto.subtle.verify('HMAC', llave, Uint8Array.from(v1.match(/../g)!, (h: string) => parseInt(h, 16)), new TextEncoder().encode(texto))
}

export async function aviso(req: Request): Promise<Response> {
  if (req.method !== 'POST') return fin('ok')
  const token = env('MP_ACCESS_TOKEN'), secreto = env('MP_WEBHOOK_SECRET')
  if (!token || !secreto) return fin('sin configurar', 503)
  const u = new URL(req.url)
  const cuerpo = await req.json().catch(() => ({}))
  const tipo = u.searchParams.get('type') ?? u.searchParams.get('topic') ?? cuerpo.type
  if (tipo !== 'payment') return fin('ok')
  const id = u.searchParams.get('data.id') ?? ''
  if (!/^\d{1,30}$/.test(id)) return fin('ok') // formato viejo (IPN): el mismo pago llega también como webhook
  if (!await firmaValida(req, id, secreto)) return fin('firma no válida', 401)

  const r = await fetch(`${MP}/v1/payments/${id}`, { headers: { authorization: `Bearer ${token}` } })
  if (r.status === 404) return fin('ok') // el botón "Simular" manda pagos que no existen
  if (!r.ok) return fin('reintentar', 502)
  const pago = await r.json()
  const dueno = token.match(/-(\d+)$/)?.[1]
  if (!UUID.test(pago.external_reference ?? '') || pago.currency_id !== 'MXN' || (dueno && String(pago.collector_id) !== dueno)) return fin('ok')

  const llave = env('SUPABASE_SERVICE_ROLE_KEY')
  const g = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/registrar_pago`, {
    method: 'POST', headers: { apikey: llave, authorization: `Bearer ${llave}`, 'content-type': 'application/json' },
    body: JSON.stringify({ pedido: pago.external_reference, pago: String(pago.id), estado_mp: pago.status, monto: pago.transaction_amount }),
  })
  if (!g.ok) { console.error('No se registró el pago', id, g.status); return fin('reintentar', 500) }
  return fin('ok')
}
if (import.meta.main) Deno.serve(aviso)
