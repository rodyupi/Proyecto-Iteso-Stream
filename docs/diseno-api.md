# Diseño de la REST API

## 1. Objetivo
La API conecta el Front-end con el Back-end y la base de datos de ItesoStream para consultar películas y series y reproducir sus tráileres. Incluye registro, autenticación, perfil, catálogo, búsqueda, categorías, temporadas, episodios y administración.

## 2. Convenciones
- Base URL: `/api/v1`
- JSON para solicitudes y respuestas.
- Token Bearer para endpoints protegidos.
- Roles: `usuario` y `administrador`.
- `GET` consulta; `POST` crea/ejecuta acciones; `PATCH` modifica parcialmente; `DELETE` elimina.

## 3. Endpoints

### Autenticación y perfil
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| POST | `/auth/register` | Público | Registrar usuario |
| POST | `/auth/login` | Público | Iniciar sesión |
| POST | `/auth/logout` | Autenticado | Cerrar sesión/revocar sesión |
| GET | `/auth/me` | Autenticado | Consultar usuario actual |
| PATCH | `/users/me` | Autenticado | Modificar perfil propio |
| PATCH | `/users/me/password` | Autenticado | Cambiar contraseña |
| GET | `/users` | Administrador | Listar usuarios |
| GET | `/users/{id}` | Administrador | Consultar usuario |
| PATCH | `/users/{id}` | Administrador | Modificar datos permitidos |
| PATCH | `/users/{id}/status` | Administrador | Activar/desactivar |
| PATCH | `/users/{id}/role` | Administrador | Cambiar rol |
| DELETE | `/users/{id}` | Administrador | Eliminar usuario |

### Películas
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/movies` | Autenticado | Listar, buscar, filtrar y ordenar |
| GET | `/movies/{id}` | Autenticado | Detalle |
| POST | `/movies` | Administrador | Crear |
| PATCH | `/movies/{id}` | Administrador | Editar |
| DELETE | `/movies/{id}` | Administrador | Eliminar |
| PATCH | `/movies/{id}/status` | Administrador | Activar/desactivar |

Parámetros sugeridos para `GET /movies`: `search`, `categoryId`, `sortBy`, `order`, `page`, `limit`.

### Series, temporadas y episodios
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/series` | Público | Listar series |
| GET | `/series/{id}` | Público | Detalle de serie |
| POST | `/series` | Administrador | Crear serie |
| PATCH | `/series/{id}` | Administrador | Editar serie |
| DELETE | `/series/{id}` | Administrador | Eliminar serie |
| PATCH | `/series/{id}/status` | Administrador | Activar/desactivar |
| GET | `/series/{id}/seasons` | Público | Listar temporadas |
| POST | `/series/{id}/seasons` | Administrador | Crear temporada |
| GET | `/seasons/{id}` | Público | Consultar temporada |
| PATCH | `/seasons/{id}` | Administrador | Editar temporada |
| DELETE | `/seasons/{id}` | Administrador | Eliminar temporada |
| GET | `/seasons/{id}/episodes` | Público | Listar episodios |
| POST | `/seasons/{id}/episodes` | Administrador | Crear episodio |
| GET | `/episodes/{id}` | Público | Consultar episodio |
| PATCH | `/episodes/{id}` | Administrador | Editar episodio |
| DELETE | `/episodes/{id}` | Administrador | Eliminar episodio |

### Categorías
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/categories` | Público | Listar |
| GET | `/categories/{id}` | Público | Detalle |
| POST | `/categories` | Administrador | Crear |
| PATCH | `/categories/{id}` | Administrador | Editar |
| DELETE | `/categories/{id}` | Administrador | Eliminar |

### Tráilers
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/trailers` | Administrador | Listar tráilers |
| GET | `/trailers/{id}` | Administrador | Consultar tráiler |
| GET | `/movies/{id}/trailer` | Público | Tráiler de película |
| GET | `/series/{id}/trailer` | Público | Tráiler de serie |
| POST | `/trailers` | Administrador | Crear tráiler |
| PATCH | `/trailers/{id}` | Administrador | Editar información o URL |
| PATCH | `/trailers/{id}/status` | Administrador | Activar/desactivar |
| DELETE | `/trailers/{id}` | Administrador | Eliminar |