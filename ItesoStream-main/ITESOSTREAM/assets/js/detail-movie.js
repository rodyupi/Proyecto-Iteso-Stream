(async()=>{
 const id=new URLSearchParams(location.search).get('id');if(!id)return;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const main=document.querySelector('main');try{const r=await fetch(`/api/v1/movies/${encodeURIComponent(id)}`),d=await r.json();if(!r.ok)throw new Error(d.error||'Película no encontrada');const m=d.data;
 const h=main.querySelector('h1');if(h)h.textContent=m.title;const p=main.querySelector('.detail-copy p');if(p)p.textContent=m.description;
 const img=main.querySelector('.detail-character img');if(img&&m.thumbnail)img.src=m.thumbnail;
 const tags=main.querySelector('.detail-tags');if(tags)tags.innerHTML=[m.releaseYear,`${m.duration} min`,`Clasificación ${m.rating}`,m.genre].map(v=>`<span>${esc(v)}</span>`).join('');
 const play=main.querySelector('.detail-copy a.btn-success');if(play)play.href=`reproductor.html?id=${encodeURIComponent(id)}`;
 const sinopsis=main.querySelector('.info-panel p');if(sinopsis)sinopsis.textContent=m.description;
 }catch(e){const h=main?.querySelector('h1');if(h)h.textContent=e.message;}
})();
// Acción para guardar la película en favoritos.
(async()=>{const id=new URLSearchParams(location.search).get('id'),token=sessionStorage.getItem('itesostreamToken');const target=document.querySelector('.detail-copy');if(!id||!target||!token)return;const b=document.createElement('button');b.className='btn btn-outline-light ms-2';b.type='button';b.textContent='＋ Agregar a favoritos';target.querySelector('a.btn-success')?.after(b);b.onclick=async()=>{try{const r=await fetch('/api/v1/favorites',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({contentType:'movie',content:id})}),d=await r.json();if(!r.ok)throw new Error(d.error||'No se pudo guardar');b.textContent='✓ En favoritos';b.disabled=true;}catch(e){alert(e.message);}};})();
