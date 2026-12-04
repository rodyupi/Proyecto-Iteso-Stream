# ITESOSTREAM

Plataforma académica (Desarrollo Web, ITESO) para consultar un catálogo de películas y series, ver su detalle y reproducir **únicamente sus tráilers**. Incluye API REST con Express, persistencia en MongoDB (Mongoose), autenticación con JWT, contraseñas con bcrypt y un panel de administración.

## Tecnologías

| Capa | Herramientas |
|---|---|
| Front-end | HTML, CSS, Bootstrap 5 y JavaScript sin framework (`fetch` a la API) |
| Back-end | Node.js 18+ y Express 4 |
| Base de datos | MongoDB Atlas con Mongoose |
| Seguridad | JWT (8 h), bcrypt, helmet, límite de peticiones, validación de URLs y roles |
| Despliegue | Render (Web Service conectado a este repositorio) |

## Ejecutar en local

```bash
npm install
cp .env.example .env      # y llena MONGODB_URI y JWT_SECRET
npm run seed              # categorías, 10 películas, 2 series, temporadas, episodios y tráilers
npm run create-admin      # crea la primera cuenta de administrador
npm start                 # http://localhost:3000
```

- `npm run dev` reinicia el servidor al guardar cambios.
- `npm run check` revisa la sintaxis de todos los archivos JavaScript.
- Sin `MONGODB_URI` (solo en desarrollo) usuarios y películas se guardan en `server/data/*.json`; series, categorías y tráilers requieren MongoDB.
- `GET /api/v1/health` indica si el servidor está usando `mongodb` o `json-local`.

Guía paso a paso de MongoDB Atlas y Render: [`docs/MONGODB_ATLAS_Y_GITHUB.md`](docs/MONGODB_ATLAS_Y_GITHUB.md).

## API REST

Prefijo `/api/v1`. Las rutas marcadas como **Admin** requieren `Authorization: Bearer <token>` de un usuario con rol `administrador`; las marcadas como **Auth**, de cualquier usuario con sesión.

### Autenticación y usuarios
| Método | Ruta | Acceso |
|---|---|---|
| POST | `/auth/register`, `/auth/login` | Público |
| POST | `/auth/logout` · GET `/auth/me` | Auth |
| PATCH | `/users/me`, `/users/me/password` | Auth |
| GET | `/users`, `/users/:id` | Admin |
| PATCH | `/users/:id`, `/users/:id/status`, `/users/:id/role` | Admin |
| DELETE | `/users/:id` | Admin |

### Catálogo
| Recurso | Lectura (público) | Escritura (Admin) |
|---|---|---|
| Películas | `GET /movies?search=&categoryId=&sortBy=&order=&page=&limit=`, `GET /movies/:id` | `POST /movies`, `PATCH /movies/:id`, `PATCH /movies/:id/status`, `DELETE /movies/:id` |
| Series | `GET /series?search=&categoryId=`, `GET /series/:id` | `POST /series`, `PATCH /series/:id`, `PATCH /series/:id/status`, `DELETE /series/:id` |
| Temporadas | `GET /series/:id/seasons`, `GET /seasons/:id` | `POST /series/:id/seasons`, `PATCH /seasons/:id`, `DELETE /seasons/:id` |
| Episodios | `GET /seasons/:id/episodes`, `GET /episodes/:id` | `POST /seasons/:id/episodes`, `PATCH /episodes/:id`, `DELETE /episodes/:id` |
| Categorías | `GET /categories`, `GET /categories/:id` | `POST /categories`, `PATCH /categories/:id`, `DELETE /categories/:id` |
| Tráilers | `GET /movies/:id/trailer`, `GET /series/:id/trailer` | `GET /trailers`, `GET /trailers/:id`, `POST /trailers`, `PATCH /trailers/:id`, `PATCH /trailers/:id/status`, `DELETE /trailers/:id` |

`PATCH .../status` recibe `{ "activo": true | false }` (baja lógica: el contenido inactivo no aparece en el catálogo). `DELETE` elimina definitivamente; en series también borra temporadas, episodios y tráiler.

### Extras (Auth)
`GET/POST /favorites`, `DELETE /favorites/:id`, `GET/POST /history`.

### Alias por compatibilidad
`PATCH /auth/me`, `PATCH /auth/me/password` y `/auth/users*` siguen funcionando, pero las rutas documentadas son las de `/users`.

## Estructura

```
index.html            Página de inicio
pages/                Catálogo, detalle, reproductor y cuenta (login, registro, perfil)
admin/                Panel de administración
assets/               CSS y JavaScript del cliente
server/server.js      Arranque de Express, rutas y manejo de errores
server/routes/        auth, users, movies y resources (categorías, series, temporadas, episodios, tráilers, favoritos, historial)
server/models/        Esquemas de Mongoose
server/repositories/  Acceso a datos de usuarios y películas
server/scripts/       seed y create-admin
docs/                 Diseño de la API y guía de MongoDB Atlas / Render
```

## Despliegue en Render

- Root Directory vacío, Build `npm install`, Start `npm start`, Health Check Path `/api/v1/health`.
- Variables en Render (no en GitHub): `MONGODB_URI` y `JWT_SECRET`. Render pone `NODE_ENV=production` y `RENDER=true` (el servidor activa `trust proxy` automáticamente).
- Cada push a `main` hace un deploy nuevo; si falla, Render mantiene la versión anterior.
- En el plan gratuito el servicio se duerme tras 15 minutos sin visitas; ábrelo antes de una demo.
