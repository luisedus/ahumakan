import { useEffect, useRef } from 'react'
export function Montanas({ atras, frente }) {
  return (
    <svg className="montanas" viewBox="0 0 1440 200" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 120 L150 60 L260 110 L430 20 L600 120 L760 70 L900 130 L1090 30 L1240 105 L1340 65 L1440 110 V200 H0Z" fill={atras} />
      <path d="M0 170 L180 115 L330 160 L520 95 L700 165 L880 120 L1040 170 L1220 105 L1440 165 V201 H0Z" fill={frente} />
    </svg>
  )
}
export const Titulo = ({ children, texto }) => <div className="titulo"><h2>{children}</h2><p>{texto}</p></div>
export function Contador({ n, cambiar, nombre }) {
  return (
    <div className="contador">
      <button type="button" onClick={() => cambiar(n - 1)} aria-label={`Quitar uno de ${nombre}`}>−</button>
      <b aria-live="polite">{n}</b>
      <button type="button" onClick={() => cambiar(n + 1)} aria-label={`Agregar uno de ${nombre}`}>+</button>
    </div>
  )
}
export function Panel({ titulo, nota, cerrar, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const antes = document.activeElement
    ref.current.focus()
    const tecla = (e) => {
      if (e.key === 'Escape') cerrar()
      if (e.key !== 'Tab') return
      const f = [...ref.current.querySelectorAll('button:not(:disabled),a[href],input,select')]
      const fin = e.shiftKey ? f[0] : f.at(-1)
      if (document.activeElement === fin || (e.shiftKey && document.activeElement === ref.current)) { e.preventDefault(); (e.shiftKey ? f.at(-1) : f[0]).focus() }
    }
    document.addEventListener('keydown', tecla)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', tecla); document.body.style.overflow = ''; antes?.focus?.() }
  }, [])
  return (
    <div className="velo" onClick={(e) => e.target === e.currentTarget && cerrar()}>
      <div className="panel" role="dialog" aria-modal="true" aria-label={titulo} tabIndex={-1} ref={ref}>
        <header><div><h2>{titulo}</h2><p>{nota}</p></div><button type="button" className="cerrar" onClick={cerrar} aria-label="Cerrar">×</button></header>
        {children}
      </div>
    </div>
  )
}
