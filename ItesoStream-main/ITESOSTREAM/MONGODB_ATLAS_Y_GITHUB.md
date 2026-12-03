# Configuración de MongoDB Atlas y GitHub

## 1. Crear MongoDB Atlas

1. Crea un proyecto y un clúster gratuito en MongoDB Atlas.
2. En **Database Access**, crea un usuario exclusivo para ITESOSTREAM. Usa una contraseña larga y guárdala en un gestor de contraseñas.
3. En **Network Access**, agrega la IP desde la que ejecutarás la aplicación. Para una aplicación desplegada, agrega la IP de salida del hosting; evita `0.0.0.0/0` salvo que sea estrictamente necesario y entiendas la exposición.
4. En **Connect → Drivers**, selecciona Node.js y copia la cadena `mongodb+srv`.
5. Sustituye el usuario, contraseña y nombre de base de datos. Si la contraseña contiene caracteres reservados de URL, codifícala correctamente.

## 2. Configurar el proyecto

1. En la carpeta `ITESOSTREAM`, copia `.env.example` como `.env`.
2. Asigna la cadena a `MONGODB_URI`.
3. Genera un `JWT_SECRET` aleatorio de 32 caracteres o más.
4. Mantén `NODE_ENV=development` durante las pruebas locales.
5. Ejecuta `npm install`.
6. Ejecuta `npm run check`.
7. Ejecuta `npm run seed` para crear categorías, catálogo de muestra, relaciones, temporadas, episodios y tráilers.
8. Ejecuta `npm run create-admin` y crea una cuenta administrativa.
9. Ejecuta `npm start` y abre `http://localhost:3000`.
10. Verifica `http://localhost:3000/api/v1/health`.

## 3. Pruebas mínimas antes de publicar

- Registrar un usuario común y comprobar que no puede acceder a las rutas administrativas.
- Iniciar sesión como administrador y comprobar CRUD de películas, series, categorías y tráilers.
- Crear una serie, una temporada y dos episodios; editar y eliminar uno.
- Asociar categorías y tráilers a contenido.
- Desactivar una película y una serie y comprobar que desaparecen del catálogo y que sus URLs directas devuelven 404.
- Guardar y quitar favoritos.
- Reproducir un tráiler con sesión iniciada y comprobar que aparece en el historial.
- Reiniciar el servidor y comprobar que los datos persisten en MongoDB.

## 4. Subir a GitHub

Desde la carpeta `ITESOSTREAM`:

```bash
git init
git add .
git status
git commit -m "Prepare ITESOSTREAM V1 for MongoDB"
git branch -M main
git remote add origin https://github.com/USUARIO/ITESOSTREAM.git
git push -u origin main
```

Antes de `git commit`, revisa `git status` y confirma que `.env`, contraseñas, tokens, archivos privados y `node_modules/` no estén incluidos. `.gitignore` ya excluye `.env`, `node_modules/` y los archivos subidos a `server/uploads/`.

## 5. Variables del entorno de producción

Configúralas en el panel del hosting, no en GitHub:

- `NODE_ENV=production`
- `MONGODB_URI=...`
- `JWT_SECRET=...` (mínimo 32 caracteres, privado)
- `PORT` (si el proveedor lo requiere)
- `TRUST_PROXY=1` únicamente cuando la aplicación esté detrás de un proxy confiable.

En producción el servidor rechaza iniciar si falta `MONGODB_URI` o si `JWT_SECRET` no cumple los requisitos mínimos.
