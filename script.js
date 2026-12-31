(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const L = window.LuizaBlue;
  const {escape:esc, normalize:norm, discount:desconto, price, rating, seller, productUrl} = L;
  const categorias = CATEGORIAS;
  const buscas = ['vestido','bolsa','skincare','maquiagem','luminária','brincos','vaso','fone','garrafa','caderno'];
  const colecoes = [
    {nome:'Estilo e acessórios', categoria:'Acessórios'},
    {nome:'Cuidados diários', categoria:'Beleza'},
    {nome:'Casa acolhedora', categoria:'Casa & Decor'},
    {nome:'Rotina prática', categoria:'Tech & Praticidade'}
  ];
  const guias = [
    {titulo:'Como encontrar um produto do vídeo', texto:'Digite o código exibido no vídeo, como #01, na barra de busca. Abra a prévia para conferir os detalhes.'},
    {titulo:'Como comparar ofertas', texto:'Compare o preço total, o frete e as condições de entrega na plataforma antes de comprar.'},
    {titulo:'Como salvar seus favoritos', texto:'Toque no coração de um produto. Seus favoritos ficam salvos neste navegador e podem ser vistos pelo filtro Meus favoritos.'}
  ];
  let favoritos = L.favorites(), categoria = 'Todos', somenteFavoritos = false, limite = 5;
  const motion = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
  const oferta = p => L.offer(p,'Comprar');
  function render() {
    const q = norm($('query').value), platform = $('platform').value, sort = $('sort').value;
    const list = PRODUTOS.filter(p => {
      const matchCat = categoria === 'Todos' || (categoria === 'Promoções' ? desconto(p)>0 : p.categoria === categoria);
      const matchQuery = !q || norm(p.titulo).includes(q) || norm(p.codigo).replace(/^#/,'').includes(q.replace(/^#/,''));
      return matchCat && matchQuery && (platform === 'Todas' || p.loja === platform) && (!somenteFavoritos || favoritos.has(p.id));
    }).sort((a,b)=>sort==='preco' ? a.preco-b.preco : sort==='desconto' ? desconto(b)-desconto(a) : Number(b.destaque)-Number(a.destaque));
    $('products').innerHTML = list.slice(0,limite).map(p => {
      const saved = favoritos.has(p.id), off = desconto(p);
      return '<article class="card"><div class="photo"><a class="photoLink" href="'+productUrl(p.id)+'" aria-label="Ver '+esc(p.titulo)+'"><img src="'+esc(p.imagem)+'" alt="'+esc(p.titulo)+'" loading="lazy" decoding="async" width="400" height="400"></a>'+
        '<span class="code">'+esc(p.codigo)+'</span>'+(off ? '<span class="badge">−'+off+'%</span>' : '')+
        '<button class="fav" data-fav="'+esc(p.id)+'" aria-label="'+(saved?'Remover dos favoritos':'Salvar nos favoritos')+'" aria-pressed="'+saved+'">'+(saved?'♥':'♡')+'</button></div>'+
        '<div class="info"><div class="tags"><span class="tag">'+esc(p.categoria)+'</span>'+(p.destaque?'<span class="tag">Destaque</span>':'')+'</div>'+
        '<h3><a href="'+productUrl(p.id)+'">'+esc(p.titulo)+'</a></h3>'+rating(p)+price(p)+'<p class="shop seller">'+seller(p)+'</p>'+
        '<div class="cardActions"><button class="secondaryButton" data-detail="'+esc(p.id)+'">Visualização rápida</button>'+oferta(p)+'</div></div></article>';
    }).join('');
    $('empty').hidden = !!list.length;
    $('load').hidden = limite >= list.length;
    $('resultCount').textContent = list.length+' achadinhos encontrados';
    $('catalogTitle').textContent = somenteFavoritos ? 'Meus favoritos' : categoria !== 'Todos' ? categoria : q || platform !== 'Todas' ? 'Achadinhos encontrados' : 'Queridinhos da Luiza';
    $('favorites').setAttribute('aria-pressed',String(somenteFavoritos));
    document.querySelectorAll('[data-view="favoritos"]').forEach(b=>b.setAttribute('aria-pressed',String(somenteFavoritos)));
    document.querySelectorAll('[data-cat]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cat===categoria)));
  }
  function reset() {
    categoria='Todos'; somenteFavoritos=false; limite=5;
    $('query').value=''; $('platform').value='Todas'; $('sort').value='destaques';
  }
  function catalog() { $('catalog').scrollIntoView({behavior:motion(),block:'start'}); }
  function chooseCategory(c) { reset(); categoria=c; render(); catalog(); }
  function search(term) { reset(); $('query').value=term; render(); catalog(); }
  function platform(p) { reset(); $('platform').value=p; render(); catalog(); }
  function toggleFavorites() { somenteFavoritos=!somenteFavoritos; limite=5; render(); catalog(); }
  $('categoryNav').innerHTML = categorias.map(c=>'<button class="pill" data-cat="'+esc(c)+'" aria-pressed="false">'+esc(c)+'</button>').join('');
  $('categoryCards').innerHTML = categorias.filter(c=>c!=='Todos').map(c=>'<button class="tile" data-cat="'+esc(c)+'">'+esc(c)+'<small>Ver ofertas →</small></button>').join('');
  $('chips').innerHTML = buscas.map(s=>'<button class="pill" data-search="'+esc(s)+'">'+esc(s)+'</button>').join('');
  $('popular').innerHTML = buscas.map(s=>'<button class="tile" data-search="'+esc(s)+'">'+esc(s)+'<small>Buscar →</small></button>').join('');
  $('collections').innerHTML = colecoes.map((c,i)=>'<button class="tile" data-collection="'+i+'">'+esc(c.nome)+'<small>Explorar →</small></button>').join('');
  $('stores').innerHTML = ['Todas','Shopee','Mercado Livre','TikTok Shop'].map(p=>'<button class="pill" data-platform="'+esc(p)+'">'+esc(p)+'</button>').join('');
  $('articles').innerHTML = guias.map((g,i)=>'<button class="tile" data-guide="'+i+'">'+esc(g.titulo)+'<small>Ler guia →</small></button>').join('');
  function modal(html) { $('detailBody').innerHTML=html; $('detail').showModal(); }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button'); if (!b) return;
    const d=b.dataset;
    if (d.cat!==undefined) { chooseCategory(d.cat); return; }
    if (d.search!==undefined) { search(d.search); return; }
    if (d.collection!==undefined) { chooseCategory(colecoes[+d.collection].categoria); return; }
    if (d.platform!==undefined) { platform(d.platform); return; }
    if (d.guide!==undefined) { const g=guias[+d.guide]; modal('<h2 id="detailTitle">'+esc(g.titulo)+'</h2><p>'+esc(g.texto)+'</p>'); return; }
    if (d.fav!==undefined) {
      const id=d.fav; L.toggleFavorite(id); favoritos=L.favorites(); render();
      [...$('products').querySelectorAll('[data-fav]')].find(el=>el.dataset.fav===id)?.focus({preventScroll:true});
      return;
    }
    if (d.detail!==undefined) {
      const p=PRODUTOS.find(x=>x.id===d.detail); if (!p) return;
      modal('<img class="detailimg" src="'+esc(p.imagem)+'" alt="'+esc(p.titulo)+'"><p class="tag">'+esc(p.codigo)+' · '+esc(p.categoria)+'</p><h2 id="detailTitle">'+esc(p.titulo)+'</h2>'+rating(p)+price(p)+'<p class="seller">'+seller(p)+'</p><a class="secondaryButton" href="'+productUrl(p.id)+'">Ver página do produto</a>'+oferta(p)); return;
    }
    if (d.view==='ofertas') { chooseCategory('Todos'); return; }
    if (d.view==='frete') { $('stores').scrollIntoView({behavior:motion()}); return; }
    if (d.view==='blog') { $('blog').scrollIntoView({behavior:motion()}); return; }
    if (d.view==='favoritos') toggleFavorites();
  });
  $('query').addEventListener('input',()=>{ categoria='Todos'; somenteFavoritos=false; limite=5; render(); });
  $('searchForm').addEventListener('submit',e=>{e.preventDefault(); $('query').blur(); catalog();});
  ['platform','sort'].forEach(id=>$(id).addEventListener('change',()=>{limite=5; render();}));
  $('favorites').addEventListener('click',toggleFavorites);
  $('reset').addEventListener('click',()=>{reset();render();});
  $('all').addEventListener('click',()=>{reset();limite=Infinity;render();});
  $('load').addEventListener('click',()=>{limite+=5;render();});
  $('find').addEventListener('click',()=>$('query').focus());
  $('next').addEventListener('click',()=>{
    const nav=$('categoryNav'), end=nav.scrollLeft+nav.clientWidth>=nav.scrollWidth-2;
    nav.scrollTo({left:end?0:nav.scrollLeft+nav.clientWidth*.75,behavior:motion()});
  });
  $('close').addEventListener('click',()=>$('detail').close());
  $('detail').addEventListener('click',e=>{if(e.target===$('detail')) $('detail').close();});
  const params = new URLSearchParams(location.search);
  if (categorias.includes(params.get('categoria'))) categoria=params.get('categoria');
  if (params.has('busca')) { categoria='Todos'; $('query').value=params.get('busca'); }
  if (params.get('favoritos')==='1') somenteFavoritos=true;
  $('demoNote').hidden = typeof CATALOGO_DEMONSTRATIVO !== 'undefined' && !CATALOGO_DEMONSTRATIVO;
  window.addEventListener('storage',()=>{ favoritos=L.favorites(); render(); });
  render();
})();
