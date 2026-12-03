// Guard de navegación del panel; la autorización real siempre se verifica en la API.
document.addEventListener('DOMContentLoaded',async()=>{
 const token=sessionStorage.getItem('itesostreamToken');
 if(!token){location.replace('../pages/cuenta/login.html');return;}
 try{const r=await fetch('/api/v1/auth/me',{headers:{Authorization:`Bearer ${token}`}});const d=await r.json();if(!r.ok||d.user?.tipo_usuario!=='administrador')throw new Error('No autorizado');}
 catch{sessionStorage.removeItem('itesostreamToken');sessionStorage.removeItem('itesostreamUser');location.replace('../pages/cuenta/login.html');}
});
