import { useState } from 'react'
import { pesos } from '../lib/pedido.js'

export default function Pago({ cobro }) {
  const [copiado, setCopiado] = useState('')
  const copiar = async (k, v) => { try { await navigator.clipboard.writeText(v); setCopiado(k) } catch { setCopiado('') } }
  return (
    <div className="pago">
      <h3>Transfiere {pesos(+cobro.total)}</h3>
      <dl>{[['CLABE', cobro.clabe, cobro.clabe], ['Titular', cobro.titular], ['Banco', cobro.banco], ['Concepto', cobro.folio, cobro.folio]].map(([k, v, copia]) => <div key={k}><dt>{k}</dt><dd>{v}</dd>
        {copia && <button type="button" className="enlace" onClick={() => copiar(k, copia)}>{copiado === k ? 'Copiado' : 'Copiar'}</button>}</div>)}</dl>
      <p>Revisa que tu banco muestre el mismo titular y luego manda tu comprobante por WhatsApp.</p>
      <p>Tu pago queda confirmado cuando el dueño lo ve en su cuenta.</p>
    </div>
  )
}

