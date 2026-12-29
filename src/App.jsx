import { Suspense, lazy, useEffect, useState } from 'react'
import { CAMBIO, VARIANTES, foto } from './datos.js'
import { CONFIG } from './config.js'
import { nivelCliente } from './lib/envio.js'
import { useGuardado } from './lib/guardado.js'
import { cargarTienda } from './lib/bd.js'
import { PREVIA } from './lib/ubicacion.js'
import { useCuenta } from './lib/cuenta.js'
import { pesos, resumen } from './lib/pedido.js'
import { Montanas, Titulo } from './ui/Piezas.jsx'
import { Formulas, Otros } from './ui/Catalogo.jsx'
import Calculadora from './ui/Calculadora.jsx'
import Pedido from './ui/Pedido.jsx'
import Cuenta from './ui/Cuenta.jsx'
import Regreso from './ui/Regreso.jsx'
import Dudas from './ui/Dudas.jsx'
import Beneficios from './ui/Beneficios.jsx'
import { Comentarios, Videos } from './ui/Comunidad.jsx'

// ?pago=...&pedido=... al volver de Mercado Pago.
const vuelta = (() => { const q = new URLSearchParams(location.search), pedido = q.get('pedido'); return !PREVIA && q.has('pago') && /^[0-9a-f-]{36}$/.test(pedido || '') ? { pedido, resultado: q.get('pago') } : null })()
const Dueno = lazy(() => import('./ui/Dueno.jsx'))

const lineas = (c) => resumen(c, VARIANTES).lineas.map((l) => `${l.cantidad} × ${l.nombre} ${l.presentacion}`).join(', ')

const Preparacion = () => (
  <section id="preparacion" className="seccion">
    <Titulo texto="Descongélalo en el refrigerador 12 horas antes y elige cómo dárselo.">Cómo prepararlo</Titulo>
    <div className="preparar">
      <article className="tarjeta"><img src={foto('cruda')} alt="Plato con alimento crudo" loading="lazy" /><div><h3>Crudo (BARF)</h3><p>Descongela y sirve frío.</p></div></article>
      <article className="tarjeta"><img src={foto('cocinada')} alt="Alimento sellándose en un sartén" loading="lazy" /><div><h3>Cocinado</h3><p>Sellado ligero de 3 a 5 minutos, sin condimentos.</p></div></article>
      <article className="tarjeta guardar"><h3>Guárdalo bien</h3><p><b>-18 °C</b>Congelado, hasta 6 meses</p><p><b>0 a 4 °C</b>Refrigerado, hasta 4 días</p><p>Cuando abras una bolsa, baja la siguiente al refrigerador, si se la acaba en esos 4 días.</p></article>
    </div>
    <p className="nota">Lleva carne cruda: lávate las manos y lava el plato, los utensilios y la superficie después de servir.</p>
  </section>
)

const Cambio = () => (
  <section id="cambio" className="seccion">
    <Titulo texto="Mezcla Ahumakan con sus croquetas y sube la cantidad poco a poco. Si algo le cae mal, ve más lento.">Cambia su alimento en siete días</Titulo>
    <ol className="platos">{CAMBIO.map(([dias, n]) => <li key={n} className="tarjeta"><h3>{dias}</h3><img src={foto(`plato${n}`)} alt="" loading="lazy" /><b className="grande">{n} %</b><p>Ahumakan</p><p className="resto">{n < 100 ? `y ${100 - n} % croqueta` : 'sin croqueta'}</p></li>)}</ol>
  </section>
)

export default function App() {
  const [carrito, setCarrito] = useGuardado('carrito', {})
  const [perro, setPerro] = useGuardado('perro', { raza: 'Bull Terrier', peso: '25', etapa: 'adulto', objetivo: 'mantener' })
  const [datos, setDatos] = useGuardado('datos', {})
  const [pedidos, setPedidos] = useGuardado('pedidos', [])
  const [charla, setCharla] = useState([])
  const [prueba, setPrueba] = useState('')
  const cuenta = useCuenta()
  const [abierto, setAbierto] = useState(vuelta ? 'regreso' : cuenta.vencido ? 'cuenta' : null)
  const [, refrescar] = useState(0)
  const [ruta, setRuta] = useState(location.hash)
  useEffect(() => { const f = () => { setRuta(location.hash); if (location.hash === '#dueno') { setAbierto(null); scrollTo(0, 0) } }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  useEffect(() => { cargarTienda().then((si) => si && refrescar((n) => n + 1)).catch(() => {}) }, [])
  // Al entrar, los datos guardados en la cuenta llenan lo que esté vacío aquí.
  const { cliente } = cuenta
  useEffect(() => {
    if (cliente) setDatos((d) => ({ ...d, ...Object.fromEntries(['nombre', 'telefono', 'direccion', 'municipio', 'avisar'].filter((k) => !d[k] && cliente[k]).map((k) => [k, cliente[k]])) }))
  }, [cliente])
  const guardado = cuenta.perro
  useEffect(() => { if (guardado?.peso) setPerro((p) => p.nombre?.trim() ? p : { ...p, ...guardado, nombre: guardado.nombre || '', peso: String(guardado.peso) }) }, [guardado])
  const poner = (id, n) => setCarrito((c) => { const x = { ...c, [id]: n }; if (n <= 0) delete x[id]; return x })
  const sumar = (items, semanas) => { if (semanas) setDatos((d) => ({ ...d, sugerido: semanas })); setCarrito((c) => { const x = { ...c }; for (const [id, n] of Object.entries(items)) x[id] = (x[id] || 0) + n; return x }); setAbierto('pedido') }
  const ir = (id) => { setAbierto(null); setTimeout(() => document.getElementById(id)?.scrollIntoView(), 0) }
  const r = resumen(carrito, VARIANTES)
  // Con cuenta manda el historial de la base, y solo cuentan los pedidos confirmados por el dueño.
  const suyos = cuenta.registrado ? cuenta.pedidos.filter((p) => p.estado !== 'cancelado') : pedidos
  const ultimo = suyos.at(-1) || pedidos.at(-1)
  const repetir = (c) => { setCarrito(c); setAbierto('pedido') }
  const real = { ...nivelCliente(cuenta.registrado ? suyos.filter((p) => p.estado !== 'pendiente') : pedidos, CONFIG), registrado: cuenta.registrado }
  const nivel = prueba ? { ...real, [prueba]: true } : real
  const compra = { carrito, poner }
  // Los permisos reales están en la base; esto solo decide qué pantalla se ve.
  if (ruta === '#dueno' && (cuenta.dueno || PREVIA)) return <Suspense fallback={null}><Dueno salir={() => { location.hash = '' }} /></Suspense>
  return (
    <>
      <header className="portada">
        <nav><img src={foto('logo')} alt="Ahumakan, alimentación natural canina" /><div className="menu"><a href="#formulas">Fórmulas</a><a href="#calculadora">Calculadora</a><a href="#preparacion">Preparación</a><a href="#paquetes">Paquetes</a><a href="#beneficios">Beneficios</a><a href="#comentarios">Comentarios</a></div><button type="button" className="enlace" onClick={() => setAbierto('cuenta')}>{cuenta.registrado ? 'Mi cuenta' : 'Regístrate'}</button><button type="button" className="boton blanco" onClick={() => setAbierto('pedido')}>Mi pedido{r.piezas > 0 && ` (${r.piezas})`}</button></nav>
        <div className="entrada"><h1>Alimento BARF para tu compañero de camino</h1><div><p>No es solo carne. Lleva vísceras, verduras y omega, sin conservadores ni colorantes.</p><div className="fila"><a className="boton" href="#formulas">Elegir fórmula</a><a className="boton claro" href="#calculadora">Calcular porción</a></div></div></div>
        <Montanas atras="#12402a" frente="#fff" />
      </header>
      <main>
        <Formulas {...compra} />
        <Calculadora perro={perro} setPerro={setPerro} sumar={sumar} />
        <Preparacion />
        <Cambio />
        <Otros {...compra} />
        <section id="repetir" className="seccion">
          <Titulo texto="¿Ya pediste antes? Vuelve a pedir lo mismo con un toque.">Repite tu pedido</Titulo>
          <div className="tarjeta repetir">{ultimo
            ? <><div><h3>{new Date(ultimo.fecha).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' })}</h3><p>{lineas(ultimo.carrito)}</p></div><button type="button" className="boton" onClick={() => repetir(ultimo.carrito)}>Repetir</button></>
            : <><div><h3>Aquí aparecerá tu último pedido</h3><p>Cuando hagas el primero desde esta página, lo guardamos en este dispositivo.</p></div><a className="boton borde" href="#formulas">Hacer mi primer pedido</a></>}</div>
        </section>
        <Beneficios nivel={nivel} ultimo={ultimo} perro={perro} abrirCuenta={() => setAbierto('cuenta')} />
        <Videos />
        <Comentarios registrado={cuenta.registrado} />
      </main>
      <Montanas atras="#5d8468" frente="#12402a" />
      <footer><img src={foto('logo')} alt="" /><p className="lema">Juntos, más allá del camino</p><p>Entregas en todo Aguascalientes<br /><a href={`https://wa.me/${CONFIG.whatsapp}`} target="_blank" rel="noreferrer">WhatsApp {CONFIG.telefono}</a><br /><a href={`https://www.tiktok.com/@${CONFIG.tiktok}`} target="_blank" rel="noreferrer">TikTok @{CONFIG.tiktok}</a>{PREVIA && <><br /><a href="#dueno">Ver panel del dueño (ejemplo)</a></>}</p></footer>
      <div className={'fijo' + (r.piezas ? ' lleno' : '')}>
        {r.piezas > 0 && <button type="button" className="barra" onClick={() => setAbierto('pedido')}><span><b>{pesos(r.subtotal)}</b>{r.kg < CONFIG.envioGratisKg ? `Te faltan ${CONFIG.envioGratisKg - r.kg} kg para envío gratis` : 'Tu envío es gratis'}</span><i>Ver pedido</i></button>}
        <button type="button" className="boton dudas" onClick={() => setAbierto('dudas')}>¿Dudas?</button>
      </div>
      {abierto === 'pedido' && <Pedido {...compra} datos={datos} setDatos={setDatos} perro={perro} nivel={nivel} prueba={prueba} setPrueba={setPrueba} cerrar={() => setAbierto(null)} abrirCuenta={() => setAbierto('cuenta')} registrar={(p) => p ? setPedidos((l) => [...l, { ...p, fecha: Date.now() }]) : cuenta.cargar().catch(() => {})} />}
      {abierto === 'regreso' && <Regreso {...vuelta} alPagar={() => { setCarrito({}); cuenta.cargar().catch(() => {}) }} cerrar={() => { history.replaceState(null, '', location.pathname); setAbierto(null) }} />}
      {abierto === 'cuenta' && <Cuenta cuenta={cuenta} datos={datos} setDatos={setDatos} perro={perro} repetir={repetir} cerrar={() => setAbierto(null)} />}
      {abierto === 'dudas' && <Dudas charla={charla} setCharla={setCharla} cerrar={() => setAbierto(null)} ir={ir} />}
    </>
  )
}
