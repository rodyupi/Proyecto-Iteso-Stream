# Cambios de la versión final (diciembre 2026)

## Limpieza del repositorio
- Se eliminó la copia duplicada `ItesoStream-main/ITESOSTREAM/`. Se conservó la versión de la raíz, que era la más reciente (catálogo generado desde la API, sin tarjetas de ejemplo fijas).
- El README y la guía de MongoDB pasaron a la raíz y a `docs/`. Se agregó el diseño de la API en `docs/diseno-api.md`.

## API alineada con el diseño entregado
Ahora existen las 47 rutas del documento de diseño (antes había 36):
- `/users/me`, `/users/me/password`, `/users`, `/users/:id`, `/users/:id/status`, `/users/:id/role` (antes solo existían bajo `/auth/users`, que se conservan como alias).
- `PATCH /series/:id/status`, `GET /trailers/:id` y `PATCH /trailers/:id/status`.
- `DELETE /series/:id` ahora elimina de verdad, en cascada con temporadas, episodios y tráiler, igual que películas. Para ocultar una serie sin borrarla se usa `/status`.

## Errores corregidos
- Un JSON mal formado o un id inválido (por ejemplo `/movies/abc`) respondía 500. Ahora responde 400 o 404 con un mensaje claro.
- Al editar una película con un campo obligatorio vacío se borraba la portada o el título. Ahora se ignora ese campo.
- `PATCH /movies/:id/status` sin el campo `activo` desactivaba la película. Ahora responde 400.
- No se podían crear temporadas de una serie inexistente ni episodios de una temporada inexistente (quedaban huérfanos).
- `/api/v1/health` respondía 503 cuando no había MongoDB configurado. Ahora siempre responde.
- Las rutas de API inexistentes devolvían HTML; ahora devuelven JSON 404.
- **Seguridad:** el servidor publicaba toda la carpeta del proyecto. Ahora solo publica `index.html`, `assets/`, `pages/` y `admin/`, así que `server/` y los datos locales ya no son accesibles desde el navegador.
- En Render el servidor activa `trust proxy` automáticamente, para que el límite de peticiones cuente por usuario y no de forma global.
- Al eliminar un usuario, película o serie también se eliminan sus favoritos. Al eliminar un usuario se borra además su historial.
- Front: enlaces rotos en el pie de página de todas las páginas internas, `undefined min` en el detalle de película, el historial que mostraba "Episodio" para cualquier contenido borrado y el reproductor que intentaba incrustar URLs que no son de YouTube.
- Front: el enlace "Administración" solo se muestra a administradores. Un usuario común que entra a `/admin` vuelve al inicio sin perder su sesión.
- Admin: botones Activar/Desactivar también para tráilers, y la tabla de categorías ya no muestra una columna de estado que no existe.

## Diferencias que se mantienen respecto a los documentos (se mencionan en la presentación)
- `GET /movies`, series y categorías son públicos, para que la portada muestre el catálogo sin iniciar sesión. El diseño marcaba películas como "Autenticado".
- Cerrar sesión no revoca el token en el servidor: el JWT dura 8 h y el cliente lo elimina.
- Los ids son ObjectId de MongoDB, no enteros. El modelo de películas mezcla nombres en inglés (`title`, `rating`) con los del documento (`imagen_portada`, `clasificacion_edad`), mientras que series está en español.
- No hay recuperación de contraseña ni una búsqueda combinada de películas y series: el buscador de la barra busca películas.
- Favoritos e historial se implementaron como extra (el documento decía "si se implementa").
- El mockup está en inglés e incluye secciones que no existen en la app ("Continue watching", "Trending").
- En Render las imágenes subidas como archivo se pierden al reiniciar; se recomienda usar URLs.

## Ajustes visuales para acercarse al mockup
- La portada del inicio y la ficha de película o serie ocupan todo el ancho, con imagen de fondo. Si el contenido tiene "URL de fondo" se muestra nítida; si no, se usa el póster difuminado y el póster a la derecha.
- Login y registro tienen el formulario a la izquierda y la imagen a la derecha, como el mockup.
- El reproductor tiene fondo oscuro.
- El detalle de película y de serie ahora se llena con datos reales: año, duración, director, categorías, temporadas y recomendaciones. Antes mostraba datos fijos de ejemplo, y el botón de tráiler y las recomendaciones no llevaban a la película correcta.
- El dashboard de administración muestra conteos y contenido reciente reales. Se quitaron los números inventados y los avisos de "demo" o "solo visual".
- Se agregó la opción `DNS_SERVERS` en `.env` para conectarse a Atlas desde Windows cuando falla la consulta DNS.
