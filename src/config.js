// Valores de respaldo. En el sitio mandan los de la tabla `ajustes` de Supabase.
export const CONFIG = {
  whatsapp: '524492038841',
  telefono: '449 203 8841',
  kcalPorKg: 1850,
  // Ahumakan paga todo el envío solo si cuesta hasta esta parte de la compra.
  // Ajustar cuando se conozca la ganancia por kilo.
  maximoEnvio: 0.2,
  // Parte del envío que paga Ahumakan a cualquier cliente.
  descuentoEnvio: 0.5,
  // Recompensas por registrar el correo, que es opcional.
  extraRegistro: 0.15,
  descuentoGrande: 0.05,
  // Cliente frecuente: 3 meses seguidos con 2 compras al mes, o con una compra grande cada 1 o 2 meses.
  comprasPorMes: 2,
  compraGrandeKg: 7,
  // El cliente frecuente tiene envío gratis en este municipio, sin importar la distancia.
  // En los demás recibe este descuento.
  municipio: 'Aguascalientes',
  descuentoForaneo: 0.7,
  // Tarifa de DiDi. No hay API pública de precios: se llena con cotizaciones reales, por ejemplo
  // { minimo: 0, base: 0, porKm: 0 }. Mientras sea null, el dueño confirma el precio.
  didi: null,
  // Recargos de Activa. Encender cuando apliquen.
  lluvia: false,
  festivo: false,
  // Entrega gratis y punto desde donde se mide la distancia.
  punto: {
    nombre: 'Bodega Aurrera Haciendas',
    direccion: 'Av. Siglo XXI 5190, Haciendas de Aguascalientes',
    mapa: 'https://maps.app.goo.gl/8GNc2xUwqaZg2MmY7',
    lat: 21.8879672,
    lng: -102.2507106,
  },
  tiktok: 'ahumakan19barfags',
  diasAvisoAntes: 5,
}
