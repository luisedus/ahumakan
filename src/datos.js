const img = import.meta.glob('./img/*.webp', { eager: true, import: 'default' })
export const foto = (n) => img[`./img/${n}.webp`]
const f = (id, kilo, medio) => [
  { id: `${id}-1`, presentacion: '1 kg', kg: 1, precio: kilo },
  { id: `${id}-05`, presentacion: '500 g', kg: 0.5, precio: medio },
]
// Sin variantes = precio pendiente: la tarjeta manda a preguntar por WhatsApp.
export const PRODUCTOS = [
  { id: 'res', tipo: 'formula', nombre: 'Res + Pollo', lema: 'Fórmula original', color: '#12402a', claves: ['res + pollo', 'res y pollo', 'res con pollo'], lleva: 'Con hígado, riñón, camote, zanahoria, calabaza, espinaca, huevo, chía, linaza y omega 3 de pescado', variantes: f('res', 60, 35) },
  { id: 'pollo', tipo: 'formula', nombre: 'Pollo + Omega', lema: 'Mi primera proteína', color: '#ee6a12', oscuro: true, claves: ['pollo + omega', 'pollo y omega', 'pollo omega'], lleva: 'Con molleja, hígado de res, camote, zanahoria, calabaza, espinaca, huevo y aceite de pescado', variantes: f('pollo', 60, 35) },
  { id: 'ternera', tipo: 'formula', nombre: 'Ternera', lema: 'Proteína de alto valor', color: '#8f1216', claves: ['ternera'], lleva: 'Con corazón, molleja, camote, zanahoria, calabaza, espinaca, huevo y aceite de pescado', variantes: f('ternera', 110, 60) },
  { id: 'equino', tipo: 'formula', nombre: 'Equino + Omega', lema: 'Libre de pollo, contiene huevo', color: '#561774', claves: ['equino', 'caballo'], lleva: 'Con hígado de res, camote, zanahoria, calabaza, espinaca, huevo y aceite de pescado', variantes: f('equino', 95, 50) },
  { id: 'alto', tipo: 'formula', nombre: 'Alto Rendimiento', lema: 'Ternera, equino y pollo', color: '#2b2320', claves: ['alto rendimiento', 'rendimiento'], lleva: 'Con omega 3 de pescado en polvo, huevo, camote, zanahoria y espinaca', variantes: f('alto', 90, 50) },
  { id: 'pk10', tipo: 'paquete', nombre: '10 kg + ½ kg de regalo', corto: 'Paquete 10 kg + ½', foto: 'res', lema: 'Elige una fórmula o combina las dos', claves: ['paquete', '10 kg', '10 kilos'], variantes: [{ id: 'pk10', presentacion: 'Res + Pollo', kg: 10.5, precio: 590 }, { id: 'pk10-pollo', presentacion: 'Pollo + Omega', kg: 10.5, precio: 590 }, { id: 'pk10-mixto', presentacion: 'Mitad y mitad', kg: 10.5, precio: 590 }] },
  { id: 'pk6', tipo: 'paquete', nombre: '6 kg + ½ kg de regalo', corto: 'Paquete 6 kg + ½', foto: 'res', lema: 'Elige una fórmula o combina las dos', claves: ['6 kg', '6 kilos'], variantes: [{ id: 'pk6', presentacion: 'Res + Pollo', kg: 6.5, precio: 370 }, { id: 'pk6-pollo', presentacion: 'Pollo + Omega', kg: 6.5, precio: 370 }, { id: 'pk6-mixto', presentacion: 'Mitad y mitad', kg: 6.5, precio: 370 }] },
  { id: 'aceite', tipo: 'extra', nombre: 'Aceite de salmón', lema: 'Omega 3 y 6, sobre su comida', claves: ['aceite', 'omega 3'], variantes: [
    { id: 'aceite-250', presentacion: '250 ml', kg: 0, precio: 180 }, { id: 'aceite-500', presentacion: '500 ml', kg: 0, precio: 350 }, { id: 'aceite-1000', presentacion: '1 litro', kg: 0, precio: 490 }] },
  { id: 'saz_salmon', tipo: 'extra', nombre: 'Sazonador de salmón', lema: 'Espolvorea sobre croquetas o BARF', claves: ['sazonador de salmon', 'sazonador'], variantes: [{ id: 'saz_salmon', presentacion: 'Pieza', kg: 0, precio: 80 }] },
  { id: 'saz_res', tipo: 'extra', nombre: 'Sazonador de res', lema: 'Espolvorea sobre croquetas o BARF', claves: ['sazonador de res'], variantes: [{ id: 'saz_res', presentacion: 'Pieza', kg: 0, precio: 80 }] },
]
export const VARIANTES = Object.fromEntries(PRODUCTOS.flatMap((p) => p.variantes.map((v) => [v.id, { ...v, nombre: p.corto || p.nombre, foto: p.foto || p.id }])))
export const CAMBIO = [['Días 1 y 2', 25], ['Días 3 y 4', 50], ['Días 5 y 6', 75], ['Día 7 en adelante', 100]]
