import { useEffect, useState } from 'react'
// Recuerda datos en este navegador. Si no hay almacenamiento, sigue en memoria.
export function useGuardado(clave, inicial) {
  const [valor, setValor] = useState(() => {
    try { const t = localStorage.getItem('ahumakan-' + clave); return t ? JSON.parse(t) : inicial } catch { return inicial }
  })
  useEffect(() => { try { localStorage.setItem('ahumakan-' + clave, JSON.stringify(valor)) } catch { /* sin almacenamiento */ } }, [clave, valor])
  return [valor, setValor]
}
