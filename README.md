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

## Base de datos (Supabase)

- `supabase/migrations/`: tablas, reglas y permisos. `supabase/pruebas/permisos.sql` las prueba y deshace todo al final.
- Los precios y las reglas de envío se cambian en las tablas `productos` y `ajustes`; los de `src/` son el respaldo si no hay conexión.
- La clave publicable de `src/lib/bd.js` puede ser pública. La clave secreta (`sb_secret_` o `service_role`) nunca va en este repo.
- El registro es **opcional**. Quien no se registra puede pedir igual. Recompensas: `extra_registro` y `descuento_grande` en `ajustes`.
- Un pedido entra como `pendiente` y cuenta para cliente frecuente cuando pasa a `confirmado`.
- Para dar acceso de dueño: que se registre en la página y ejecutar en el SQL Editor
  `insert into privado.duenos select id from auth.users where email = 'correo@del-dueno';`

## Pendiente

- Configurar SMTP y la URL del sitio en Supabase Auth: sin SMTP solo llegan correos al equipo del proyecto.
- Panel del dueño: confirmar pedidos, aprobar comentarios y mandar recordatorios.
- Aviso de privacidad.
- Quitar el campo "Solo para esta prueba" de `src/ui/Pedido.jsx` antes de publicar.
