require('dotenv').config();
const { connectDatabase } = require('../db');
const readline = require('readline');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const users = require('../repositories/userRepository');
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = q => new Promise(resolve => rl.question(q, resolve));
(async () => {
  try {
    await connectDatabase();
    console.log('\nCrear administrador inicial de ITESOSTREAM\n');
    const nombre = (await ask('Nombre: ')).trim();
    const apellido = (await ask('Apellido: ')).trim();
    const username = (await ask('Username: ')).trim();
    const email = (await ask('Correo: ')).trim().toLowerCase();
    const password = await ask('Contraseña (mínimo 8 caracteres): ');
    if (![nombre, apellido, username, email].every(Boolean) || password.length < 8 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Datos incompletos, correo inválido o contraseña demasiado corta.');
    const all = await users.findAll();
    if (all.some(u => u.username.toLowerCase() === username.toLowerCase() || u.email === email)) throw new Error('El username o correo ya existe.');
    const user = { id: crypto.randomUUID(), nombre, apellido, username, email, passwordHash: await bcrypt.hash(password, 12), tipo_usuario: 'administrador', fecha_registro: new Date().toISOString(), activo: true };
    await users.create(user);
    console.log(`\nAdministrador ${username} creado correctamente.`);
  } catch (e) { console.error(`\nNo se pudo crear el administrador: ${e.message}`); process.exitCode = 1; }
  finally { rl.close(); }
})();
