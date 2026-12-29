import { useState } from 'react'
import { PRODUCTOS, foto } from '../datos.js'
import { RAZAS } from '../razas.js'
import { CONFIG } from '../config.js'
import { ETAPAS, OBJETIVOS, aniosValidos, calcularPorcion, edadTexto, etapaCachorro, mejorCompra, mesesValidos, sugerirEtapa } from '../lib/calculadora.js'
import { pesos } from '../lib/pedido.js'
import { Titulo } from './Piezas.jsx'

// Los paquetes son de Res + Pollo o de Pollo + Omega.
const delPaquete = { res: /^pk\d+$/, pollo: /-pollo$/ }
const conPrecio = PRODUCTOS.filter((p) => p.tipo === 'formula' && p.variantes.length)
const paquetes = PRODUCTOS.filter((p) => p.tipo === 'paquete').flatMap((p) => p.variantes)
const num = (n) => Math.round(n).toLocaleString('es-MX')
const redondo = (n) => Math.round(n * 2) / 2

export default function Calculadora({ perro, setPerro, sumar }) {
  const [formula, setFormula] = useState('res')
  const [plazo, setPlazo] = useState(30)
  const cambiar = (k) => (e) => setPerro({ ...perro, [k]: e.target.value })
  const peso = parseFloat(perro.peso)
  const etapa = ETAPAS.find((e) => e.id === perro.etapa)
  const sinMeses = etapa.cachorro && !mesesValidos(perro.meses)
  const cambiarEtapa = (e) => setPerro({ ...perro, etapa: e.target.value === 'cachorro' ? etapaCachorro(mesesValidos(perro.meses) ? +perro.meses : 2) : e.target.value })
  const cambiarMeses = (e) => { const m = e.target.value; setPerro({ ...perro, meses: m, ...(mesesValidos(m) ? { etapa: etapaCachorro(+m) } : {}) }) }
  const base = { peso, etapa: perro.etapa }
  const metas = { bajar: parseFloat(perro.bajar) || redondo(peso * 0.9), subir: parseFloat(perro.subir) || redondo(peso * 1.1) }
  const r = sinMeses ? { error: perro.meses ? 'La calculadora de cachorros va de 2 a 18 meses.' : 'Escribe su edad en meses.' }
    : calcularPorcion({ ...base, objetivo: perro.objetivo, meta: metas[perro.objetivo] }, CONFIG.kcalPorKg)
  const edad = edadTexto(perro)
  const sugerencia = sugerirEtapa(perro)
  const quien = [perro.nombre?.trim(), edad].filter(Boolean).join(', ')
  const fija = etapa.cachorro || etapa.cuidado || !etapa.factor
  const usaMeta = !fija && metas[perro.objetivo] !== undefined
  const elegido = conPrecio.find((p) => p.id === formula)
  const compra = r.gramos && mejorCompra((r.gramos * plazo) / 1000, [...paquetes.filter((v) => delPaquete[formula]?.test(v.id)), ...elegido.variantes])
  const dias = compra && Math.floor((compra.kg * 1000) / r.gramos)
  const barras = r.gramos && !fija && OBJETIVOS.map((o) => ({ ...o, g: calcularPorcion({ ...base, objetivo: o.id, meta: metas[o.id] }, CONFIG.kcalPorKg).gramos })).filter((o) => o.g)
  const tope = barras && Math.max(...barras.map((b) => b.g))
  const texto = compra && Object.entries(compra.items).map(([id, n]) => {
    const v = [...paquetes, ...elegido.variantes].find((x) => x.id === id)
    return `${n} ${id.startsWith('pk') ? `paquete${n > 1 ? 's' : ''} de ${v.kg} kg` : `bolsa${n > 1 ? 's' : ''} de ${v.presentacion}`}`
  }).join(' y ')

  return (
    <section id="calculadora" className="seccion">
      <Titulo texto="Cuéntanos de tu lomito. Si no ves su raza, escríbela.">¿Cuánto debe comer?</Titulo>
      <div className="tarjeta calc">
        <div className="calcArriba">
          <div className="campos">
            <label htmlFor="nombrePerro"><span>Su nombre</span><input id="nombrePerro" maxLength="14" placeholder="Opcional" value={perro.nombre || ''} onChange={cambiar('nombre')} autoComplete="off" /></label>
            <label htmlFor="raza"><span>Raza</span><input id="raza" list="razas" value={perro.raza} onChange={cambiar('raza')} onFocus={(e) => e.target.select()} autoComplete="off" /></label>
            <datalist id="razas">{RAZAS.map((x) => <option key={x} value={x} />)}</datalist>
            <label htmlFor="etapa" className="ancho"><span>Etapa</span><select id="etapa" value={etapa.cachorro ? 'cachorro' : perro.etapa} onChange={cambiarEtapa}><option value="cachorro">Cachorro</option>{ETAPAS.filter((e) => !e.cachorro).map((e) => <option key={e.id} value={e.id}>{e.texto}</option>)}</select></label>
            {etapa.cachorro ? <label htmlFor="meses"><span>Edad en meses</span><input id="meses" type="number" inputMode="numeric" min="2" max="18" step="1" placeholder="2 a 18" value={perro.meses ?? ''} onChange={cambiarMeses} /></label>
              : <label htmlFor="anios"><span>Edad en años</span><input id="anios" type="number" inputMode="numeric" min="1" max="25" step="1" placeholder="Opcional" value={perro.anios ?? ''} onChange={cambiar('anios')} /></label>}
            <label htmlFor="peso"><span>Peso en kg</span><input id="peso" type="number" inputMode="decimal" min="0.5" max="110" step="0.5" value={perro.peso} onChange={cambiar('peso')} /></label>
            {etapa.id === 'cachorro3' && !sinMeses && <p className="ancho aviso12">Desde los 12 meses esto es para razas grandes. Si la suya es chica o mediana, elige Adulto.</p>}
            {!etapa.cachorro && perro.anios && !aniosValidos(perro.anios) && <p className="ancho aviso12">Escribe años completos, de 1 a 25. Si aún no cumple uno, elige Cachorro.</p>}
            {sugerencia && <p className="ancho aviso12">{sugerencia.texto} <button type="button" onClick={() => setPerro({ ...perro, etapa: sugerencia.etapa })}>{sugerencia.boton}</button></p>}
            {usaMeta && <label htmlFor="meta" className="ancho"><span>{perro.objetivo === 'bajar' ? 'Peso ideal' : 'Peso objetivo'} en kg</span><input id="meta" type="number" inputMode="decimal" step="0.5" value={perro[perro.objetivo] ?? ''} placeholder={String(metas[perro.objetivo] || '')} onChange={cambiar(perro.objetivo)} /></label>}
            <div className="objetivos" role="group" aria-label="Objetivo">
              {OBJETIVOS.map((o) => <button type="button" key={o.id} disabled={!!fija} aria-pressed={fija ? o.id === 'mantener' : perro.objetivo === o.id} onClick={() => setPerro({ ...perro, objetivo: o.id })}>{o.texto}</button>)}
            </div>
          </div>
          <div className="sol" />
          <img className="perro" src={foto('bull')} alt="" />
          <div className="respuesta" aria-live="polite">
            {r.gramos ? <><p>{perro.nombre?.trim() ? `A ${quien}, le tocan` : edad ? `A tu perro ${edad} le tocan` : 'Le tocan'}</p><b>{num(r.gramos)} g</b><p>al día, {num(r.kcal)} kcal</p></> : <p className="aviso">{r.error || 'Su porción la debe indicar un médico veterinario.'}</p>}
          </div>
        </div>
        {compra && <div className="calcAbajo">
          <div className="reparto">
            <p><b>{r.porque}</b>{etapa.cuidado && ' Es el mínimo de su rango. Su médico veterinario debe ajustar la cantidad.'}</p>
            <dl>
              {(r.tomas === 3 ? ['Mañana', 'Tarde', 'Noche'] : ['Mañana', 'Noche']).map((t) => <div key={t}><dt>{t}</dt><dd>{num(r.gramos / r.tomas)} g</dd></div>)}
              {[[7, 'Semana'], [15, 'Quincena'], [30, 'Mes']].map(([d, t]) => <div key={t}><dt>{t}</dt><dd>{((r.gramos * d) / 1000).toFixed(1)} kg</dd></div>)}
            </dl>
          </div>
          <div>
            <h3>¿Para cuánto tiempo quieres?</h3>
            <div className="chips" role="group" aria-label="Tiempo">{[[7, 'Prueba de una semana'], [15, 'Quincena'], [30, 'Mes']].map(([d, t]) => <button type="button" key={d} aria-pressed={d === plazo} onClick={() => setPlazo(d)}>{t}</button>)}</div>
            <div className="chips" role="group" aria-label="Fórmula para el cálculo">{conPrecio.map((p) => <button type="button" key={p.id} aria-pressed={p.id === formula} onClick={() => setFormula(p.id)}>{p.nombre}</button>)}</div>
            <p>{texto}. Son {compra.kg} kg y le duran {dias} días.</p>
            {dias >= 14 && <><div className="linea"><i style={{ width: `${((dias - CONFIG.diasAvisoAntes) / dias) * 100}%` }} /></div>
            <div className="extremos"><span>Hoy</span><span>Día {dias - CONFIG.diasAvisoAntes}: toca pedir</span><span>Día {dias}</span></div></>}
            <div className="cierre"><b className="grande">{pesos(compra.precio)}</b><button type="button" className="boton" onClick={() => sumar(compra.items, { 7: 1, 15: 2, 30: 4 }[plazo])}>Agregar</button></div>
          </div>
          {barras ? <div><h3>Si cambia su objetivo</h3><p>Gramos al día para el mismo perro.</p>
            <div className="barras">{barras.map((b) => <div key={b.id} className={b.id === perro.objetivo ? 'activa' : ''}><span>{b.texto}{metas[b.id] ? ` a ${metas[b.id]} kg` : ''}</span><div><i style={{ width: `${(b.g / tope) * 100}%` }} /></div><b>{num(b.g)} g</b></div>)}</div>
          </div> : etapa.cachorro ? <div><h3>Los cachorros cambian rápido</h3><p>Pésalo y vuelve a calcular cada 2 semanas. Si es de raza grande, su crecimiento lo debe supervisar un médico veterinario.</p></div>
            : <div><h3>Va de la mano de su veterinario</h3><p>Lo que necesita cambia con el número de cachorros y con la semana en que va.</p></div>}
        </div>}
      </div>
      <p className="nota">Es una guía orientativa con base en el NRC y las guías de la WSAVA. Observa la condición corporal de tu perro cada 2 semanas y ajusta ±10 %. Razas grandes en crecimiento, perros con enfermedades o hembras gestantes deben ser supervisados por un médico veterinario.</p>
    </section>
  )
}
