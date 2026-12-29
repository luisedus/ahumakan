import { useState } from 'react'
import { pesos } from '../lib/pedido.js'

export default function Pago({ cobro }) {
  const [copiado, setCopiado] = useState('')
  const copiar = async (k, v) => { try { await navigator.clipboard.writeText(v); setCopiado(k) } catch { setCopiado('') } }
  return (
    <div className="pago">
      <h3>Transfiere {pesos(+cobro.total)}</h3>
      <dl>{[['CLABE', cobro.clabe], ['Titular', cobro.titular], ['Banco', cobro.banco], ['Concepto', cobro.folio]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd>
        {(k === 'CLABE' || k === 'Concepto') && <button type="button" className="enlace" onClick={() => copiar(k, v)}>{copiado === k ? 'Copiado' : 'Copiar'}</button>}</div>)}</dl>
      <p>Antes de transferir, revisa que tu banco muestre el mismo titular. Luego manda tu comprobante por WhatsApp. Tu pago queda confirmado cuando el dueño lo ve en su cuenta.</p>
    </div>
  )
}
