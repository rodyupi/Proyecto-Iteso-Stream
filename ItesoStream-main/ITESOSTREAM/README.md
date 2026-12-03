# ITESOSTREAM

Plataforma académica para consultar un catálogo de películas y series, visualizar detalles y reproducir exclusivamente sus tráilers. Incluye API REST con Express, persistencia MongoDB/Mongoose, autenticación JWT y panel administrativo.

## Requisitos

- Node.js 18 o superior (recomendado Node.js 20 LTS).
- npm.
- MongoDB local o MongoDB Atlas.

## Instalación local

```bash
npm install
```

Copia `.env.example` a `.env` y configura:

- `MONGODB_URI`: cadena de conexión a MongoDB.
- `JWT_SECRET`: secreto privado aleatorio de al menos 32 caracteres.
- `PORT`: puerto HTTP (por defecto 3000).
- `NODE_ENV`: `development` durante desarrollo.

No subas `.env` a GitHub. El archivo está excluido por `.gitignore`.

## Inicializar la base de datos

Con `MONGODB_URI` configurada:

```bash
npm run seed
npm run create-admin
```

El seed crea las categorías base, películas de muestra, dos series de muestra, temporadas, episodios y tráilers relacionados. El comando `create-admin` solicita los datos para crear la primera cuenta administradora.

## Ejecutar

```bash
npm start
```

Abre `http://localhost:3000`.

Para desarrollo con reinicio al modificar el servidor:

```bash
npm run dev
```

## Verificación estática

```bash
npm run check
```

Revisa la sintaxis de todos los archivos JavaScript del proyecto. No sustituye las pruebas de integración contra una instancia real de MongoDB.

## Funcionalidades principales

- Registro, login, logout, perfil y cambio de contraseña.
- Roles `usuario` y `administrador`.
- Catálogo y búsqueda de películas y series.
- Categorías relacionadas con películas y series.
- Detalles y reproducción de tráilers de YouTube.
- CRUD administrativo de categorías, películas, series y tráilers.
- Gestión de temporadas y episodios.
- Favoritos e historial de reproducción por usuario.
- Desactivación lógica de películas y series.

## API REST

Prefijo: `/api/v1`

| Recurso | Rutas principales |
|---|---|
| Salud | `GET /health` |
| Autenticación | `/auth/register`, `/auth/login`, `/auth/me`, `/auth/me/password` |
| Usuarios admin | `/auth/users`, `/auth/users/:id` |
| Películas | `GET/POST /movies`, `GET/PATCH/DELETE /movies/:id`, `PATCH /movies/:id/status` |
| Series | `GET/POST /series`, `GET/PATCH/DELETE /series/:id` |
| Temporadas | `/series/:id/seasons`, `/seasons/:id` |
| Episodios | `/seasons/:id/episodes`, `/episodes/:id` |
| Categorías | `/categories`, `/categories/:id` |
| Tráilers | `/trailers`, `/trailers/:id` |
| Favoritos | `/favorites`, `/favorites/:id` |
| Historial | `GET/POST /history` |

Las operaciones administrativas requieren un Bearer token de un usuario con rol administrador. Los endpoints de favoritos e historial requieren autenticación.

## Despliegue

1. Configura `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` y `PORT` en el proveedor de hosting.
2. Usa un usuario MongoDB con permisos limitados a la base `itesostream` y autoriza únicamente las IP necesarias.
3. Ejecuta `npm install` y `npm run seed` una vez para inicializar el catálogo.
4. Crea el administrador con `npm run create-admin` en un entorno seguro, o ejecuta ese proceso localmente contra la misma base.
5. Ejecuta `npm start`.
6. Comprueba `GET /api/v1/health` y prueba login, catálogo, permisos y reproducción.
7. Configura HTTPS en el proveedor y mantén `.env` fuera del repositorio.

## Estructura

- `admin/`: panel administrativo.
- `pages/`: vistas públicas y cuenta.
- `assets/`: estilos y JavaScript del cliente.
- `server/models/`: esquemas Mongoose.
- `server/routes/`: endpoints REST.
- `server/repositories/`: persistencia de usuarios y películas.
- `server/scripts/`: seed y creación de administrador.
