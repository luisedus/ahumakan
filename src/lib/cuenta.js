import { useCallback, useEffect, useState } from 'react'
import { bd, soyDueno } from './bd.js'

const vencido = typeof location !== 'undefined' && /[#&]error=/.test(location.hash)

// Registro opcional con correo. Sin sesión, la página funciona igual.
export function useCuenta() {
  const [sesion, setSesion] = useState(null)
  const [cliente, setCliente] = useState(null)
  const [perro, setPerro] = useState(null)
  const [pedidos, setPedidos] = useState([])
  const [dueno, setDueno] = useState(false)
  const uid = sesion?.user.id

  useEffect(() => {
    if (!bd) return
    let baja, vivo = true
    bd.then((c) => {
      if (!vivo) return
      baja = c.auth.onAuthStateChange((_, s) => setSesion(s)).data.subscription
    }).catch(() => {})
    return () => { vivo = false; baja?.unsubscribe() }
  }, [])

  const cargar = useCallback(async () => {
    if (!uid) { setCliente(null); setPerro(null); setPedidos([]); setDueno(false); return }
    soyDueno().then(setDueno).catch(() => {})
    const c = await bd
    const [a, b, d] = await Promise.all([
      c.from('clientes').select('correo,nombre,telefono,direccion,municipio,avisar').eq('id', uid).maybeSingle(),
      c.from('pedidos').select('id,folio,estado,total,kg,creado_en,pedido_productos(producto_id,cantidad)').eq('cliente_id', uid).order('creado_en').limit(200),
      c.from('perros').select('nombre,raza,peso,etapa,meses,anios,objetivo').eq('cliente_id', uid).maybeSingle(),
    ])
    setCliente(a.data)
    setPerro(d.data)
    setPedidos((b.data || []).map((p) => ({ id: p.id, folio: p.folio, estado: p.estado, total: +p.total, kg: +p.kg, fecha: Date.parse(p.creado_en), carrito: Object.fromEntries(p.pedido_productos.map((x) => [x.producto_id, x.cantidad])) })))
  }, [uid])
  useEffect(() => { cargar().catch(() => {}) }, [cargar])

  return {
    registrado: !!cliente, dueno, cliente, perro, pedidos, vencido, cargar,
    async entrar(correo) {
      const { error } = await (await bd).auth.signInWithOtp({ email: correo.trim(), options: { emailRedirectTo: location.origin + location.pathname } })
      if (error) throw error
    },
    async guardar(datos, p) {
      const c = await bd
      const a = await c.from('clientes').update(datos).eq('id', uid)
      const b = a.error ? a : await c.from('perros').upsert({ ...p, cliente_id: uid }, { onConflict: 'cliente_id' })
      if (b.error) throw b.error
      await cargar()
    },
    salir: async () => (await bd).auth.signOut({ scope: 'local' }),
  }
}
