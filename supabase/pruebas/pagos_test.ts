// deno test -A --no-check supabase/pruebas/pagos_test.ts — simula Supabase y Mercado Pago, sin red.
const P = 'a0000000-0000-4000-8000-000000000001'
let fila: Record<string, unknown> | undefined, pago: Record<string, unknown> | null, llamadas: { u: string; b: any }[] = []
const S = Deno.serve({ port: 8799, onListen() {} }, async (r) => {
  const u = new URL(r.url), b = r.method === 'GET' ? null : await r.json()
  llamadas.push({ u: r.method + ' ' + u.pathname, b })
  if (u.pathname === '/rest/v1/pedidos') return r.method === 'GET' ? Response.json(fila ? [fila] : []) : new Response(null, { status: 204 })
  if (u.pathname === '/checkout/preferences') return Response.json({ init_point: 'https://mp.test/pagar' })
  if (u.pathname.startsWith('/v1/payments/')) return pago ? Response.json(pago) : new Response('{}', { status: 404 })
  return Response.json('pagado')
})
for (const [k, v] of Object.entries({ SUPABASE_URL: 'http://localhost:8799', MP_API: 'http://localhost:8799', SUPABASE_SERVICE_ROLE_KEY: 's', MP_ACCESS_TOKEN: 'APP_USR-1-2-3-777', MP_WEBHOOK_SECRET: 'secreto', SITIO_URL: 'https://tienda.test' })) Deno.env.set(k, v)
const { pagar } = await import('../functions/pagar/index.ts')
const { aviso } = await import('../functions/mercadopago-aviso/index.ts')
const igual = (a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${JSON.stringify(a)} != ${JSON.stringify(b)}`) }
const pide = (pedido: string, volver = 'https://tienda.test/') => { llamadas = []; return pagar(new Request('http://x', { method: 'POST', body: JSON.stringify({ pedido, volver, total: 1 }) })) }
const nuevo = { folio: 'A00000', total: 400, envio: 30, estado: 'pendiente', pagado_en: null, creado_en: new Date().toISOString(), mp_enlace: null, mp_total: null }
async function avisa(id = '123', mal = false) {
  llamadas = []
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(mal ? 'otro' : 'secreto'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const v1 = [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(`id:${id};request-id:r1;ts:99;`)))].map((x) => x.toString(16).padStart(2, '0')).join('')
  return (await aviso(new Request(`http://x/?data.id=${id}&type=payment`, { method: 'POST', body: '{}', headers: { 'x-signature': `ts=99,v1=${v1}`, 'x-request-id': 'r1' } }))).status
}
const registros = () => llamadas.filter((x) => x.u.endsWith('registrar_pago')).map((x) => x.b)
const bueno = { id: 123, status: 'approved', external_reference: P, currency_id: 'MXN', collector_id: 777, transaction_amount: 400 }
Deno.test('cobra el total de la base y regresa a la tienda', async () => {
  fila = nuevo; const r = await pide(P); igual([r.status, await r.json()], [200, { enlace: 'https://mp.test/pagar' }])
  const b = llamadas.find((x) => x.u.includes('preferences'))!.b
  igual([b.items[0].unit_price, b.external_reference, b.back_urls.success, b.auto_return], [400, P, `https://tienda.test/?pago=listo&pedido=${P}`, 'approved'])
})
Deno.test('reutiliza el cobro si el total no cambió', async () => {
  fila = { ...nuevo, mp_enlace: 'https://mp.test/viejo', mp_total: '400.00' }; igual(await (await pide(P)).json(), { enlace: 'https://mp.test/viejo' }); igual(llamadas.length, 1)
  fila = { ...fila, total: 500 }; igual(await (await pide(P)).json(), { enlace: 'https://mp.test/pagar' })
})
Deno.test('rechaza lo que no se puede pagar', async () => {
  for (const x of [undefined, { ...nuevo, pagado_en: 'x' }, { ...nuevo, envio: null }, { ...nuevo, estado: 'cancelado' }, { ...nuevo, creado_en: new Date(Date.now() - 23 * 3600e3).toISOString() }]) { fila = x; igual((await pide(P)).status, 409) }
  igual((await pide('nada')).status, 400); fila = nuevo; igual((await pide(P, 'https://otra.test/')).status, 400)
})
Deno.test('registra solo pagos reales, propios y firmados', async () => {
  pago = bueno; igual(await avisa(), 200); igual(registros(), [{ pedido: P, pago: '123', estado_mp: 'approved', monto: 400 }])
  igual(await avisa('123', true), 401); igual(llamadas.length, 0)
  for (const x of [null, { ...bueno, collector_id: 5 }, { ...bueno, currency_id: 'USD' }, { ...bueno, external_reference: 'x' }]) { pago = x; igual(await avisa(), 200); igual(registros().length, 0) }
})
addEventListener('unload', () => S.shutdown())
