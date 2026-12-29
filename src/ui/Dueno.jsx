import { useCallback, useEffect, useState } from 'react'
import { VARIANTES } from '../datos.js'
import { CONFIG } from '../config.js'
import { bd } from '../lib/bd.js'
import { DIAS, REPETIR, diaSemana, fechaTexto, horaTexto, hoy, horariosDe, sumarDias } from '../lib/agenda.js'
import { enlaceWhatsApp, pesos, resumen } from '../lib/pedido.js'

const ESTADO = { pendiente: 'Por confirmar', confirmado: 'Confirmado', entregado: 'Entregado', cancelado: 'Cancelado' }
const cuando = (p) => p.entrega === 'punto' ? `en ${CONFIG.punto.nombre}` : p.entrega_dia ? `el ${fechaTexto(p.entrega_dia)}${p.entrega_hora ? ` a las ${horaTexto(p.entrega_hora)}` : ''}` : ''
const compra = (p) => resumen(Object.fromEntries(p.pedido_productos.map((x) => [x.producto_id, x.cantidad])), VARIANTES).lineas.map((l) => `${l.cantidad} × ${l.nombre} ${l.presentacion}`).join(', ')
const wa = (p, t) => enlaceWhatsApp('52' + p.telefono, t)
const nombre = (p) => p.nombre.split(' ')[0]
const ALERTA = { incompleto: 'Pagó de menos: revisa Mercado Pago.', 'pago doble': 'Pagó dos veces: devuélvele uno en Mercado Pago.', refunded: 'El pago se devolvió.', charged_back: 'El cliente desconoció el cargo: no entregues sin revisar.', cancelled: 'El pago se canceló.' }
const TEXTO = {
  confirmar: (p) => `Hola ${nombre(p)}, un gusto saludarte. ${p.automatico ? `Tu pedido de siempre está agendado ${cuando(p)}: ${compra(p)}. ¿Te lo llevamos?` : `Recibimos tu pedido ${p.folio}${cuando(p) ? ` para entregarlo ${cuando(p)}` : ''}: ${compra(p)}. Total: ${pesos(+p.total)}${p.envio === null ? ' más envío' : ''}. ¿Lo confirmamos?`}`,
  cobrar: (p, c) => `Hola ${nombre(p)}, te comparto los datos para transferir ${pesos(+p.total)} de tu pedido ${p.folio}.\nCLABE: ${c.clabe}\nBanco: ${c.banco}\nTitular: ${c.titular}\nFolio: ${p.folio}\n¿Me mandas tu comprobante, por favor?`,
  seguimiento: (p) => `Hola ${nombre(p)}, un gusto saludarte. ¿Cómo estás? ¿Cómo le fue a tu kanhijo con su alimento, le gustó? Cualquier duda, aquí estamos.`,
  recordatorio: (p) => `¡Qué tal, ${nombre(p)}! La comida de tu kanhijo ya está por terminarse. ¿Gustas que te agende un pedido?`,
}

function ejemplo() {
  const zona = CONFIG.zonas[0], libres = horariosDe(zona.dia, hoy(), CONFIG)
  const p = (i, x) => ({ id: 'e' + i, folio: 'EJEMP' + i, telefono: '4490000000', direccion: 'Calle de ejemplo ' + i, municipio: CONFIG.municipio, entrega: 'domicilio', zona_id: zona.id, entrega_dia: libres[i].dia, entrega_hora: libres[i].hora, envio: 30, total: 400, repetir_semanas: null, automatico: false, estado: 'pendiente', metodo_pago: 'entrega', creado_en: new Date().toISOString(), pedido_productos: [{ producto_id: 'pk6-mixto', cantidad: 1 }], ...x })
  const pedidos = [p(0, { nombre: 'Cliente Uno', estado: 'confirmado', repetir_semanas: 2, metodo_pago: 'mercadopago', pagado_en: hoy(), mp_pago_id: '1' }), p(1, { nombre: 'Cliente Dos', metodo_pago: 'mercadopago' }), p(3, { nombre: 'Cliente Tres', automatico: true, repetir_semanas: 2 })]
  return { pedidos, avisos: [{ id: 'a1', tipo: 'seguimiento', para_el: hoy(), pedidos: p(4, { nombre: 'Cliente Cuatro' }) }, { id: 'a2', tipo: 'recordatorio', para_el: hoy(), pedidos: p(5, { nombre: 'Cliente Cinco' }) }], comentarios: [{ id: 'c1', nombre: 'Cliente Seis', perro: 'Perro de ejemplo', estrellas: 5, texto: 'Comentario de ejemplo.' }], cerrados: [] }
}

function Tarjeta({ p, cobro, cambiar, mover, pagar }) {
  const [editar, setEditar] = useState(false)
  const [d, setD] = useState({ dia: p.entrega_dia || '', hora: (p.entrega_hora || '').slice(0, 5) })
  const mapa = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.direccion}, ${p.municipio}, Aguascalientes`)}`
  return (
    <article className="tarjeta orden">
      <div className="fila2"><h3>{p.entrega_hora ? horaTexto(p.entrega_hora) : p.entrega === 'punto' ? 'Recoge en el punto' : 'Sin hora'}</h3><span className={'estado ' + p.estado}>{ESTADO[p.estado]}</span></div>
      <p><b>{p.nombre}</b>, {p.telefono}<br />{compra(p)}</p>
      {p.direccion && <p><a href={mapa} target="_blank" rel="noreferrer">{p.direccion}</a>{p.municipio !== CONFIG.municipio && `, ${p.municipio}`}</p>}
      <p><b className="grande">{pesos(+p.total)}</b> {p.envio === null ? 'más envío' : ''} <small>Folio {p.folio}{p.repetir_semanas && `. ${REPETIR.find(([n]) => n === p.repetir_semanas)[1]}`}</small></p>
      <p>{ALERTA[p.pago_estado] && <strong className="alerta">{ALERTA[p.pago_estado]} </strong>}{p.pagado_en && p.estado === 'cancelado' && <strong className="alerta">Pagó un pedido cancelado: reagéndalo o devuélvele el dinero. </strong>}{p.pagado_en ? <b>Pagado{p.mp_pago_id ? ' con Mercado Pago' : ''}</b> : p.metodo_pago === 'mercadopago' ? 'Esperando pago en Mercado Pago' : p.metodo_pago === 'transferencia' ? <b>Transferencia por revisar</b> : 'Paga al recibir'}{' '}{!p.mp_pago_id && <button type="button" className="enlace" onClick={() => (p.pagado_en || confirm('¿Ya viste el dinero en la cuenta o lo recibiste? No basta con la captura del cliente.')) && pagar(p)}>{p.pagado_en ? 'Quitar pagado' : 'Marcar pagado'}</button>}{!p.pagado_en && p.metodo_pago === 'transferencia' && p.envio !== null && cobro?.clabe && <a className="enlace" href={wa(p, TEXTO.cobrar(p, cobro))} target="_blank" rel="noreferrer">Mandar datos</a>}</p>
      <div className="botones">
        {p.estado === 'pendiente' && <><a className="boton borde" href={wa(p, TEXTO.confirmar(p))} target="_blank" rel="noreferrer">Escribirle</a><button type="button" className="boton" onClick={() => cambiar(p, 'confirmado')}>Confirmar</button></>}
        {p.estado === 'confirmado' && <><a className="boton borde" href={wa(p, `Hola ${nombre(p)}, `)} target="_blank" rel="noreferrer">Escribirle</a><button type="button" className="boton" onClick={() => cambiar(p, 'entregado')}>Entregado</button></>}
        {(p.estado === 'pendiente' || p.estado === 'confirmado') && <>{p.entrega !== 'punto' && <button type="button" className="enlace" onClick={() => setEditar(!editar)}>Cambiar horario</button>}<button type="button" className="enlace" onClick={() => confirm(`¿Cancelar el pedido de ${p.nombre}?${p.repetir_semanas ? ' También deja de repetirse.' : ''}`) && cambiar(p, 'cancelado')}>Cancelar pedido</button></>}
      </div>
      {editar && <form className="mover" onSubmit={async (e) => { e.preventDefault(); if (await mover(p, d)) setEditar(false) }}><input type="date" aria-label="Día" required value={d.dia} onChange={(e) => setD({ ...d, dia: e.target.value })} /><input type="time" aria-label="Hora" required step="1200" value={d.hora} onChange={(e) => setD({ ...d, hora: e.target.value })} /><button className="boton">Guardar</button></form>}
    </article>
  )
}

export default function Dueno({ salir }) {
  const [x, setX] = useState(bd ? null : ejemplo)
  const [vista, setVista] = useState('confirmar')
  const [dia, setDia] = useState(null)
  const [error, setError] = useState('')
  const cargar = useCallback(async () => {
    if (!bd) return
    const c = await bd
    const campos = 'id,folio,nombre,telefono,direccion,municipio,entrega,zona_id,entrega_dia,entrega_hora,envio,total,metodo_pago,pagado_en,pago_estado,mp_pago_id,repetir_semanas,automatico,estado,creado_en,pedido_productos(producto_id,cantidad)'
    const r = await Promise.all([
      c.from('pedidos').select(campos).or(`estado.in.(pendiente,confirmado),entrega_dia.eq.${hoy()},and(estado.eq.cancelado,pago_estado.eq.approved,pagado_en.not.is.null)`).order('entrega_dia').order('entrega_hora').limit(500),
      c.from('avisos').select(`id,tipo,para_el,pedidos(${campos})`).is('enviado_en', null).lte('para_el', hoy()).order('para_el').limit(100),
      c.from('comentarios').select('id,nombre,perro,estrellas,texto').eq('aprobado', false).order('creado_en').limit(50),
      c.from('dias_sin_entrega').select('dia').gte('dia', hoy()),
      c.from('cobro').select('clabe,titular,banco').maybeSingle(),
    ])
    const mal = r.find((q) => q.error)
    if (mal) return setError('No se pudo cargar. Revisa tu conexión.')
    setX({ pedidos: r[0].data, avisos: r[1].data, comentarios: r[2].data, cerrados: r[3].data.map((q) => q.dia), cobro: r[4].data })
  }, [])
  useEffect(() => { cargar(); const t = setInterval(cargar, 60000); return () => clearInterval(t) }, [cargar])
  if (!x) return <main className="dueno"><p role="status">{error || 'Cargando…'}</p></main>

  // En la vista previa los cambios solo se ven en pantalla.
  const hacer = async (accion, local) => {
    setError('')
    if (!bd) { setX(local); return true }
    const { error: e } = await accion(await bd)
    if (e) setError(e.code === '23505' ? 'Ese horario ya está ocupado. Elige otro.' : 'No se guardó. Intenta otra vez.')
    await cargar()
    return !e
  }
  const parche = (p, y) => hacer((c) => c.from('pedidos').update(y).eq('id', p.id), { ...x, pedidos: x.pedidos.map((q) => q.id === p.id ? { ...q, ...y } : q) })
  const acciones = { cobro: x.cobro, pagar: (p) => parche(p, { pagado_en: p.pagado_en ? null : new Date().toISOString() }), cambiar: (p, estado) => parche(p, { estado }), mover: (p, d) => parche(p, { entrega_dia: d.dia, entrega_hora: d.hora }) }
  const quitar = (tabla, id, y) => hacer((c) => y ? c.from(tabla).update(y).eq('id', id) : c.from(tabla).delete().eq('id', id), { ...x, [tabla]: x[tabla].filter((q) => q.id !== id) })

  const porConfirmar = x.pedidos.filter((p) => p.estado === 'pendiente' || (p.estado === 'cancelado' && p.pagado_en))
  const dias = Array.from({ length: 14 }, (_, i) => sumarDias(hoy(), i)).filter((d) => CONFIG.zonas.some((z) => z.dia === diaSemana(d)) || x.pedidos.some((p) => p.entrega_dia === d && p.estado !== 'cancelado'))
  const delDia = (d) => x.pedidos.filter((p) => p.entrega_dia === d && p.estado !== 'cancelado')
  const elegido = dia || dias[0]
  const zonaDe = (d) => CONFIG.zonas.filter((z) => z.dia === diaSemana(d)).map((z) => z.nombre).join(' y ')
  const ruta = delDia(elegido)
  const cerrado = x.cerrados.includes(elegido)
  const sueltos = x.pedidos.filter((p) => p.estado === 'confirmado' && (!p.entrega_dia || p.entrega_dia < hoy()))
  return (
    <main className="dueno">
      <header><h1>Panel de Ahumakan</h1><button type="button" className="enlace" onClick={salir}>Ver la tienda</button></header>
      {!bd && <p className="falta">Datos de ejemplo. Lo que cambies aquí no se guarda.</p>}
      <div className="chips" role="group" aria-label="Sección">{[['confirmar', 'Por confirmar', porConfirmar.length], ['ruta', 'Ruta del día', 0], ['mensajes', 'Mensajes', x.avisos.length], ['comentarios', 'Comentarios', x.comentarios.length]].map(([k, t, n]) => <button type="button" key={k} aria-pressed={vista === k} onClick={() => setVista(k)}>{t}{n > 0 && ` (${n})`}</button>)}</div>
      {error && <p className="falta" role="alert">{error}</p>}
      {vista === 'confirmar' && <section>{porConfirmar.length ? porConfirmar.map((p) => <div key={p.id}><p className="dia">{p.entrega_dia ? fechaTexto(p.entrega_dia) : p.entrega === 'punto' ? 'Punto de entrega' : 'Falta asignar día'}{p.automatico && ', pedido repetido'}</p><Tarjeta p={p} {...acciones} /></div>) : <p>No hay pedidos por confirmar.</p>}</section>}
      {vista === 'ruta' && <section>
        <div className="chips" role="group" aria-label="Día">{dias.map((d) => <button type="button" key={d} aria-pressed={d === elegido} onClick={() => setDia(d)}>{fechaTexto(d, true)} ({delDia(d).length})</button>)}</div>
        <div className="fila2"><div><h2>{zonaDe(elegido) || 'Sin zona'}</h2><p>{ruta.length} de {CONFIG.agenda.porDia} entregas, {pesos(ruta.reduce((s, p) => s + +p.total, 0))}</p></div>
          <button type="button" className="boton borde" onClick={() => hacer((c) => cerrado ? c.from('dias_sin_entrega').delete().eq('dia', elegido) : c.from('dias_sin_entrega').insert({ dia: elegido }), { ...x, cerrados: cerrado ? x.cerrados.filter((d) => d !== elegido) : [...x.cerrados, elegido] })}>{cerrado ? 'Abrir este día' : 'No entregar este día'}</button></div>
        {cerrado && <p className="falta">Este día está cerrado: nadie más puede agendar.{ruta.length > 0 && ' Los pedidos que ya estaban hay que moverlos.'}</p>}
        {ruta.length ? ruta.map((p) => <Tarjeta key={p.id + p.entrega_hora} p={p} {...acciones} />) : <p>Sin entregas para este {DIAS[diaSemana(elegido)]}.</p>}
        {sueltos.length > 0 && <><h2>Sin cerrar</h2><p>Confirmados que ya pasaron de fecha o se recogen en el punto.</p>{sueltos.map((p) => <Tarjeta key={p.id} p={p} {...acciones} />)}</>}
      </section>}
      {vista === 'mensajes' && <section>{x.avisos.length ? x.avisos.map((a) => <article className="tarjeta orden" key={a.id}><h3>{a.pedidos.nombre}</h3><p>{TEXTO[a.tipo]?.(a.pedidos)}</p><div className="botones"><a className="boton borde" href={wa(a.pedidos, TEXTO[a.tipo]?.(a.pedidos) || '')} target="_blank" rel="noreferrer">Abrir WhatsApp</a><button type="button" className="boton" onClick={() => quitar('avisos', a.id, { enviado_en: new Date().toISOString() })}>Ya lo mandé</button></div></article>) : <p>No hay mensajes pendientes hoy.</p>}</section>}
      {vista === 'comentarios' && <section>{x.comentarios.length ? x.comentarios.map((c) => <article className="tarjeta orden" key={c.id}><h3>{c.nombre}, {c.estrellas} de 5</h3><p>{c.texto}{c.perro && <><br /><small>{c.perro}</small></>}</p><div className="botones"><button type="button" className="boton borde" onClick={() => confirm('¿Borrar este comentario?') && quitar('comentarios', c.id)}>Borrar</button><button type="button" className="boton" onClick={() => quitar('comentarios', c.id, { aprobado: true })}>Publicar</button></div></article>) : <p>No hay comentarios por revisar.</p>}</section>}
    </main>
  )
}
