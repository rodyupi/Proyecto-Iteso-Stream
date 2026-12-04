(async()=>{
 const grid=document.getElementById('catalogGrid');if(!grid)return;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 try{const r=await fetch('/api/v1/series?'+new URLSearchParams(location.search)),d=await r.json();if(!r.ok)throw new Error(d.error||'No se pudo cargar series.');
 const items=d.data||[];const st=document.getElementById('catalogStatus');if(st)st.textContent=`${items.length} serie(s) disponibles`;grid.innerHTML=items.map(s=>`<div class="col"><a class="content-card" href="../contenido/detalle-serie.html?id=${encodeURIComponent(s._id)}"><div class="poster"><img loading="lazy" alt="${esc(s.titulo)}" src="${esc(s.imagen_portada||'https://placehold.co/400x600?text=Sin+portada')}"><span class="poster-label">Serie</span><span class="poster-play">▶</span></div><div class="pt-2"><h3>${esc(s.titulo)}</h3><p>${esc(s.fecha_estreno?new Date(s.fecha_estreno).getFullYear():'')} · ${esc(s.clasificacion_edad||'')}</p></div></a></div>`).join('')||'<p class="text-secondary">Todavía no hay series registradas.</p>';
 }catch(e){grid.innerHTML=`<p class="text-secondary">${esc(e.message)}. Configura MongoDB para consultar el catálogo de series.</p>`;}
})();
