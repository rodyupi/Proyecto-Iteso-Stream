// Registro público: el servidor siempre asigna tipo_usuario = usuario.
document.addEventListener('DOMContentLoaded', () => {
 const form = document.getElementById('registerForm'); if (!form) return;
 const box = document.getElementById('authMessage');
 form.addEventListener('submit', async e => {
  e.preventDefault(); const value = id => document.getElementById(id).value.trim();
  box.className = 'alert alert-info'; box.textContent = 'Creando cuenta…';
  try {
   const response = await fetch('/api/v1/auth/register', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ nombre:value('registerName'), apellido:value('registerSurname'), username:value('registerUsername'), email:value('registerEmail'), password:document.getElementById('registerPassword').value }) });
   const data = await response.json(); if (!response.ok) throw new Error(data.error || 'No se pudo crear la cuenta.');
   box.className = 'alert alert-success'; box.textContent = 'Cuenta creada. Ahora puedes iniciar sesión.'; form.reset();
   setTimeout(() => location.href = 'login.html', 1300);
  } catch (err) { box.className = 'alert alert-danger'; box.textContent = err.message; }
 });
});
