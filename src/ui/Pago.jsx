import { useState } from 'react'
import { pesos } from '../lib/pedido.js'

export default function Pago({ cobro }) {
  const [copiado, setCopiado] = useState('')
  const copiar = async (k, v) => { try { await navigator.clipboard.writeText(v); setCopiado(k) } catch { setCopiado('') } }
  const oxxo = cobro.metodo === 'oxxo'
  const grupos = oxxo ? cobro.numero.replace(/(.{4})(?=.)/g, '$1 ') : cobro.numero
  return (
    <div className="pago">
      <h3>{oxxo ? 'Deposita en OXXO' : 'Transfiere'} {pesos(+cobro.total)}</h3>
      <dl>{[[oxxo ? 'Número' : 'CLABE', grupos, cobro.numero], ['Titular', cobro.titular], ['Banco', cobro.banco], [oxxo ? 'Folio' : 'Concepto', cobro.folio, cobro.folio]].map(([k, v, copia]) => <div key={k}><dt>{k}</dt><dd>{v}</dd>
        {copia && <button type="button" className="enlace" onClick={() => copiar(k, copia)}>{copiado === k ? 'Copiado' : 'Copiar'}</button>}</div>)}</dl>
      {oxxo ? <ol><li>Di en caja: "quiero hacer un depósito" y muestra el número.</li><li>Paga en efectivo. OXXO cobra su comisión aparte.</li><li>Escribe tu folio en el ticket y mándale una foto al dueño por WhatsApp.</li></ol>
        : <p>Revisa que tu banco muestre el mismo titular y luego manda tu comprobante por WhatsApp.</p>}
      <p>Tu pago queda confirmado cuando el dueño lo ve en su cuenta.</p>
    </div>
  )
}
