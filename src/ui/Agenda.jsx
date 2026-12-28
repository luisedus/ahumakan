import { useEffect, useState } from 'react'
import { CONFIG } from '../config.js'
import { horariosLibres } from '../lib/bd.js'
import { DIAS, REPETIR, fechaTexto, horaTexto } from '../lib/agenda.js'

// El cliente elige su zona, y con ella su día. Solo ve horarios libres.
export default function Agenda({ datos, setDatos, cita, setCita, vuelta }) {
  const [libres, setLibres] = useState(null)
  const zona = CONFIG.zonas.find((z) => z.id === datos.zona)
  useEffect(() => {
    if (!zona) return
    let vivo = true
    setLibres(null)
    horariosLibres(zona).then((l) => { if (vivo) { setLibres(l); setCita((c) => ({ dia: l.some((x) => x.dia === c.dia) ? c.dia : l[0]?.dia, hora: '' })) } }).catch(() => vivo && setLibres([]))
    return () => { vivo = false }
  }, [zona?.id, vuelta])
  const dias = [...new Set((libres || []).map((x) => x.dia))]
  return (
    <div className="agenda">
      <label className="campo" htmlFor="zona">Tu zona de la ciudad<select id="zona" value={datos.zona || ''} onChange={(e) => { setDatos({ ...datos, zona: e.target.value }); setCita({ dia: '', hora: '' }) }}>
        <option value="" disabled>Elige una opción</option>
        {CONFIG.zonas.map((z) => <option key={z.id} value={z.id}>{z.nombre}, entregamos los {DIAS[z.dia]}{z.dia > 5 ? 's' : ''}</option>)}
        <option value="nose">No estoy seguro</option></select></label>
      {datos.zona === 'nose' && <p>El dueño te confirma tu día y tu hora por WhatsApp.</p>}
      {zona && !libres && <p role="status">Buscando horarios libres…</p>}
      {zona && libres && !dias.length && <p>No encontramos horarios libres ahora. Envía tu pedido y el dueño te propone uno.</p>}
      {dias.length > 0 && <>
        <div><b>Día de entrega</b><div className="chips" role="group" aria-label="Día de entrega">{dias.map((d) => <button type="button" key={d} aria-pressed={d === cita.dia} onClick={() => setCita({ dia: d, hora: '' })}>{fechaTexto(d, true)}</button>)}</div></div>
        <label className="campo" htmlFor="hora">Hora aproximada<select id="hora" value={cita.hora} onChange={(e) => setCita({ ...cita, hora: e.target.value })}>
          <option value="" disabled>Elige una hora libre</option>{libres.filter((x) => x.dia === cita.dia).map((x) => <option key={x.hora} value={x.hora}>{horaTexto(x.hora)}</option>)}</select></label>
        <div><b>¿Quieres repetirlo?</b><div className="chips" role="group" aria-label="Repetir pedido">{REPETIR.map(([n, t]) => <button type="button" key={n} aria-pressed={(datos.repetir || 0) === n} onClick={() => setDatos({ ...datos, repetir: n })}>{t}</button>)}</div>
          {datos.sugerido > 0 && <p>Según tu calculadora, te conviene {REPETIR.find(([n]) => n === datos.sugerido)[1].toLowerCase()}.</p>}
          {datos.repetir > 0 && <p>Apartamos tu mismo día y hora. Pagas en cada entrega, y puedes cancelar cuando quieras por WhatsApp.</p>}</div>
      </>}
      <p className="chico">El tiempo de entrega puede variar según la demanda y la distancia.</p>
    </div>
  )
}
