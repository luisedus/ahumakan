import { useEffect, useRef, useState } from 'react'
import { PRODUCTOS, foto } from '../datos.js'
import { CONFIG } from '../config.js'
import { responder } from '../lib/asistente.js'
import { enlaceWhatsApp } from '../lib/pedido.js'
import { Panel } from './Piezas.jsx'
const IR = { calculadora: 'Abrir la calculadora', formulas: 'Ver las fórmulas', cambio: 'Ver el cambio en 7 días', beneficios: 'Ver envíos y beneficios', preparacion: 'Ver cómo prepararlo' }

export default function Dudas({ charla, setCharla, cerrar, ir }) {
  const [texto, setTexto] = useState('')
  const fin = useRef(null)
  useEffect(() => { fin.current?.scrollIntoView({ block: 'end' }) }, [charla])
  const enviar = (t) => { if (t.trim()) { setCharla([...charla, { yo: true, texto: t.trim() }, responder(t, PRODUCTOS, CONFIG.pagos)]); setTexto('') } }
  const enlace = enlaceWhatsApp(CONFIG.whatsapp, 'Hola, tengo una duda. Esto pregunté en la página:\n' + charla.filter((m) => m.yo).slice(-6).map((m) => '• ' + m.texto).join('\n'))
  return (
    <Panel titulo="¿Dudas?" nota="Responde el asistente automático" cerrar={cerrar}>
      <div className="charla" aria-live="polite">
        <div className="bot">Hola. Pregúntame por precios, porciones, envíos o cómo darle el alimento.</div>
        {charla.map((m, i) => {
          const p = m.producto && PRODUCTOS.find((x) => x.id === m.producto)
          return <div key={i} className={m.yo ? 'yo' : 'bot'}>{m.texto}
            {p && <button type="button" className="mini" onClick={() => ir('formulas')}><img src={foto(p.foto || p.id)} alt="" />Ver {p.corto || p.nombre}</button>}
            {m.ir && <button type="button" className="boton borde" onClick={() => ir(m.ir)}>{IR[m.ir]}</button>}
            {m.dueno && <a className="boton" href={enlace} target="_blank" rel="noreferrer">Seguir por WhatsApp</a>}
          </div>
        })}
        <div ref={fin} />
      </div>
      <div className="chips sugeridas">{['¿Cuánto cuesta el envío?', '¿Cómo puedo pagar?', '¿Cómo se lo doy?', 'No puede comer pollo'].map((q) => <button type="button" key={q} onClick={() => enviar(q)}>{q}</button>)}</div>
      <form className="escribir" onSubmit={(e) => { e.preventDefault(); enviar(texto) }}><label htmlFor="duda" className="oculto">Tu duda</label><input id="duda" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe tu duda" autoComplete="off" /><button className="boton">Enviar</button></form>
    </Panel>
  )
}
