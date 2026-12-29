import { useEffect, useState } from 'react'
import { CONFIG } from '../config.js'
import { estadoPedido, pagarEnLinea } from '../lib/bd.js'
import { fechaTexto, horaTexto } from '../lib/agenda.js'
import { enlaceWhatsApp, pesos } from '../lib/pedido.js'
import { Panel } from './Piezas.jsx'

// Pantalla al volver de Mercado Pago. Lo que dice la dirección no cuenta: se pregunta a la base si el dinero llegó.
export default function Regreso({ pedido, resultado, alPagar, cerrar }) {
  const [e, setE] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let vivo = true, t, n = 0
    const ver = async () => {
      const x = await estadoPedido(pedido).catch(() => null)
      if (!vivo) return
      if (x) setE(x)
      if (x?.pagado) return alPagar()
      if (++n < 60) t = setTimeout(ver, n < 12 ? 2500 : 10000)
      else if (!x) setError('No encontramos tu pedido. Escríbele al dueño por WhatsApp.')
    }
    ver()
    return () => { vivo = false; clearTimeout(t) }
  }, [pedido])
  const wa = enlaceWhatsApp(CONFIG.whatsapp, `Hola, sobre mi pedido ${e?.folio || pedido.slice(0, 6).toUpperCase()}: `)
  const cita = e?.dia && e.hora && `${fechaTexto(e.dia)}, ${horaTexto(e.hora)}`
  const reintentar = async () => { setError(''); try { location.assign(await pagarEnLinea(pedido)) } catch { setError('Ese cobro ya no está disponible. Haz tu pedido de nuevo o escríbele al dueño.') } }
  return (
    <Panel titulo={e?.pagado ? 'Pago recibido' : resultado === 'fallo' ? 'No se hizo el pago' : 'Esperando tu pago'} nota={e ? `Folio ${e.folio}` : ''} cerrar={cerrar}>
      <div className="cuerpo" role="status">
        {e?.pagado ? <>
          <h3>{e.estado === 'cancelado' ? 'Tu pedido estaba cancelado' : 'Tu pedido quedó confirmado'}</h3>
          <p>{e.estado === 'cancelado' ? 'Recibimos tu pago. Escríbele al dueño para reagendar o devolverte el dinero.' : <>Recibimos {pesos(+e.total)}. {cita ? <>Te lo llevamos el <b>{cita}</b>.</> : e.entrega === 'punto' ? 'El día para recogerlo lo acuerdas por WhatsApp.' : 'El dueño te confirma la hora por WhatsApp.'}</>}</p>
        </> : resultado === 'fallo' ? <>
          <p>No se te cobró. Puedes intentarlo de nuevo con otra forma de pago.</p>
          <button type="button" className="boton" onClick={reintentar}>Intentar otra vez</button>
        </> : <>
          <h3>{e ? `Total: ${pesos(+e.total)}` : 'Revisando tu pedido…'}</h3>
          <p>Si pagaste con tarjeta, tarda unos segundos. Si elegiste OXXO o transferencia, paga con los datos que te dio Mercado Pago; tu pedido se confirma solo cuando llegue el dinero.</p>
          {cita && <p>Apartamos el <b>{cita}</b> por 24 horas desde que hiciste el pedido.</p>}
          <button type="button" className="boton borde" onClick={reintentar}>Volver a Mercado Pago</button>
        </>}
        {error && <p className="falta">{error}</p>}
        <a className={e?.pagado ? 'boton' : 'boton borde'} href={wa} target="_blank" rel="noreferrer">Escribirle al dueño</a>
      </div>
    </Panel>
  )
}
