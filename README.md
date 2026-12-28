# Ahumakan

Tienda de alimento BARF en Aguascalientes: catálogo, calculadora de porciones, pedido por WhatsApp y asistente de dudas.

```
npm install
npm run dev     # abrir en local
npm test        # probar cálculos
npm run build   # genera dist/
```

## Dónde se cambia cada cosa

| Qué | Archivo |
| --- | --- |
| WhatsApp, kcal, reglas de envío, lluvia y festivo | `src/config.js` |
| Productos, precios, ingredientes | `src/datos.js` |
| Tarifas del repartidor | `src/lib/envio.js` |
| Fórmulas de la calculadora | `src/lib/calculadora.js` |
| Respuestas del asistente | `src/lib/asistente.js` |
| Razas | `src/razas.js` |
| Comentarios publicados | `src/comentarios.js` |
| Carrusel de videos | `src/videos.js` |

Un producto con `variantes: []` muestra "Preguntar precio". La distancia se mide desde `punto` en `config.js`, con la ubicación del cliente o su dirección (OpenStreetMap).

DiDi no tiene API pública de precios: llena `didi` en `config.js` con una tarifa basada en cotizaciones reales.

`npm run build:previa` genera la versión sin mapas ni reproductor de TikTok, para vistas previas con red cerrada.

## Pendiente

- Supabase: clientes, pedidos, compras de los últimos 90 días y panel del dueño. Hoy el historial vive solo en el navegador del cliente.
- Recordatorios de recompra.
- Quitar el campo "Solo para esta prueba" de `src/ui/Pedido.jsx` antes de publicar.
