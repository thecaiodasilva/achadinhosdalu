(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const L = window.LuizaBlue;
  const {escape:esc, normalize:norm, discount:desconto, price, rating, seller, productUrl} = L;
  const categorias = CATEGORIAS;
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
  let favoritos = L.favorites(), categoria = 'Todos', somenteFavoritos = false, limite = 5, ordenacaoManual = false;
  const motion = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
  const oferta = p => L.offer(p,'Comprar');
  function numeroVendidos(value) {
    const match = norm(value).match(/(\d+(?:[.,]\d+)*)(?:\s*(milhoes|milhao|mil|mi|k|m)\b)?/);
    if (!match) return 0;
    let raw = match[1];
    if (/^\d{1,3}(?:[.,]\d{3})+$/.test(raw)) raw = raw.replace(/[.,]/g,'');
    else {
      const last = Math.max(raw.lastIndexOf('.'),raw.lastIndexOf(','));
      if (last >= 0) raw = raw.slice(0,last).replace(/[.,]/g,'') + '.' + raw.slice(last+1);
    }
    const multiplier = {mil:1000,k:1000,milhoes:1000000,milhao:1000000,mi:1000000,m:1000000}[match[2]] || 1;
    return Math.round(Number(raw)*multiplier) || 0;
  }
  function embaralhar(items) {
    const copy = [...items];
    for (let i=copy.length-1; i>0; i--) {
      const j = Math.floor(Math.random()*(i+1));
      [copy[i],copy[j]] = [copy[j],copy[i]];
    }
    return copy;
  }
  // Sorteio único por carregamento. Empates preservam a ordem sorteada.
  const sorteados = embaralhar(PRODUTOS);
  const ranking = [...sorteados].sort((a,b)=>numeroVendidos(b.vendidos)-numeroVendidos(a.vendidos));
  const top = ranking.slice(0,3);
  const topIds = new Set(top.map(p=>p.id));
  const ordemInicial = [...top,...embaralhar(PRODUTOS.filter(p=>!topIds.has(p.id)))];
  const chaveBuscas = 'luizaBlue_buscas';
  const limparTermo = value => String(value ?? '').trim().replace(/\s+/g,' ').slice(0,80);
  const termoValido = value => (norm(value).match(/[a-z0-9]/g) || []).length >= 2;
  function lerHistorico() {
    try {
      const entries=JSON.parse(localStorage.getItem(chaveBuscas) || '[]');
      if (!Array.isArray(entries)) return [];
      const seen=new Set();
      return entries.filter(item=>{
        const key=norm(limparTermo(item?.termo));
        if (!key || !termoValido(key) || seen.has(key) || !Number.isFinite(item.quantidade) || item.quantidade<1) return false;
        seen.add(key); return true;
      }).map(item=>({termo:limparTermo(item.termo),quantidade:Math.floor(item.quantidade),ultima:Number(item.ultima)||0}));
    } catch { return []; }
  }
  let historico = lerHistorico(), buscaTimer = null, buscaDigitadaRegistrada = null;
  function correspondeBusca(p, value) {
    const q=norm(value);
    if (!q) return true;
    return norm(p.titulo).includes(q) || norm(p.categoria).includes(q) ||
      norm(p.codigo).replace(/^#/,'').includes(q.replace(/^#/,''));
  }
  function registrarBusca(value) {
    const termo=limparTermo(value), key=norm(termo);
    if (!termoValido(termo)) return;
    const existing=historico.find(item=>norm(item.termo)===key);
    if (existing) { existing.quantidade++; existing.ultima=Date.now(); }
    else historico.push({termo,quantidade:1,ultima:Date.now()});
    historico.sort((a,b)=>b.quantidade-a.quantidade || b.ultima-a.ultima);
    historico=historico.slice(0,80);
    try { localStorage.setItem(chaveBuscas,JSON.stringify(historico)); } catch {}
    renderBuscas();
  }
  const ignorarPalavras = new Set([
    'de','da','do','das','dos','com','para','por','em','na','no','nas','nos','a','o','as','os','e',
    'kit','kits','conjunto','conjuntos','jogo','jogos','pack','pacote','unidade','unidades','cor','cores',
    'novo','nova','novos','novas','original','tipo','modelo','multiuso'
  ]);
  function palavraProduto(titulo) {
    const words=String(titulo || '').match(/[\p{L}\p{N}]+/gu) || [];
    const useful=words.filter(word=>!/^\d/.test(word) && !ignorarPalavras.has(norm(word)) &&
      (norm(word).length>=3 || ['ar','tv','pc'].includes(norm(word))));
    if (!useful.length) return '';
    const term=['ar','tv','pc'].includes(norm(useful[0])) && useful[1] ? useful.slice(0,2).join(' ') : useful[0];
    return term.charAt(0).toLocaleUpperCase('pt-BR')+term.slice(1).toLocaleLowerCase('pt-BR');
  }
  function sugestoesBusca() {
    const seen=new Set(), terms=[];
    const add=value=>{
      const termo=limparTermo(value), key=norm(termo);
      if (terms.length>=8 || !termoValido(termo) || seen.has(key) || !PRODUTOS.some(p=>correspondeBusca(p,termo))) return;
      seen.add(key); terms.push(termo);
    };
    [...historico].sort((a,b)=>b.quantidade-a.quantidade || b.ultima-a.ultima).forEach(item=>add(item.termo));
    // Categorias presentes primeiro, ordenadas pela soma das vendas.
    const categoriasComVendas=new Map();
    for (const p of PRODUTOS) {
      if (!p.categoria || ['todos','promocoes'].includes(norm(p.categoria))) continue;
      categoriasComVendas.set(p.categoria,(categoriasComVendas.get(p.categoria)||0)+numeroVendidos(p.vendidos));
    }
    [...categoriasComVendas].sort((a,b)=>b[1]-a[1]).forEach(([categoria])=>add(categoria));
    ranking.forEach(p=>add(palavraProduto(p.titulo)));
    return terms;
  }
  function renderBuscas() {
    const terms=sugestoesBusca();
    $('chips').innerHTML=terms.map(s=>'<button class="pill" type="button" data-search="'+esc(s)+'">'+esc(s)+'</button>').join('');
    $('popular').innerHTML=terms.map(s=>'<button class="tile" type="button" data-search="'+esc(s)+'">'+esc(s)+'<small>Buscar →</small></button>').join('');
    $('buscasPopulares').hidden=!terms.length;
    $('maisBuscas').hidden=!terms.length;
  }
  function cancelarBuscaPendente() {
    if (buscaTimer!==null) clearTimeout(buscaTimer);
    buscaTimer=null; buscaDigitadaRegistrada=null;
  }
  function render() {
    const q = norm($('query').value), platform = $('platform').value, sort = $('sort').value;
    const padrao = categoria==='Todos' && !q && platform==='Todas' && !somenteFavoritos && !ordenacaoManual && sort==='auto';
    const list = (padrao ? ordemInicial : PRODUTOS).filter(p => {
      const matchCat = categoria === 'Todos' || (categoria === 'Promoções' ? desconto(p)>0 : p.categoria === categoria);
      const matchQuery = correspondeBusca(p,q);
      return matchCat && matchQuery && (platform === 'Todas' || p.loja === platform) && (!somenteFavoritos || favoritos.has(p.id));
    });
    if (!padrao) list.sort((a,b)=>sort==='preco' ? a.preco-b.preco : sort==='preco-desc' ? b.preco-a.preco : sort==='desconto' ? desconto(b)-desconto(a) : Number(b.destaque)-Number(a.destaque));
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
    cancelarBuscaPendente();
    categoria='Todos'; somenteFavoritos=false; limite=5; ordenacaoManual=false;
    $('query').value=''; $('platform').value='Todas'; $('sort').value='auto';
  }
  function catalog() { $('catalog').scrollIntoView({behavior:motion(),block:'start'}); }
  function chooseCategory(c) { reset(); categoria=c; render(); catalog(); }
  function search(term) { reset(); $('query').value=term; registrarBusca(term); render(); catalog(); }
  function platform(p) { reset(); $('platform').value=p; render(); catalog(); }
  function toggleFavorites() { somenteFavoritos=!somenteFavoritos; limite=5; render(); catalog(); }
  $('categoryNav').innerHTML = categorias.map(c=>'<button class="pill" data-cat="'+esc(c)+'" aria-pressed="false">'+esc(c)+'</button>').join('');
  $('categoryCards').innerHTML = categorias.filter(c=>c!=='Todos').map(c=>'<button class="tile" data-cat="'+esc(c)+'">'+esc(c)+'<small>Ver ofertas →</small></button>').join('');
  renderBuscas();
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
  $('query').addEventListener('input',()=>{
    categoria='Todos'; somenteFavoritos=false; limite=5; render();
    cancelarBuscaPendente();
    const termo=limparTermo($('query').value);
    if (!termoValido(termo)) return;
    // Registra o termo após uma pausa, evitando contar cada tecla.
    buscaTimer=setTimeout(()=>{
      registrarBusca(termo); buscaDigitadaRegistrada=norm(termo); buscaTimer=null;
    },900);
  });
  $('searchForm').addEventListener('submit',e=>{
    e.preventDefault();
    const termo=limparTermo($('query').value), jaRegistrada=buscaDigitadaRegistrada===norm(termo);
    cancelarBuscaPendente();
    if (!jaRegistrada) registrarBusca(termo);
    $('query').blur(); catalog();
  });
  $('platform').addEventListener('change',()=>{limite=5; render();});
  $('sort').addEventListener('change',()=>{ordenacaoManual=$('sort').value!=='auto'; limite=5; render();});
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
  if (params.has('busca')) {
    categoria='Todos'; $('query').value=params.get('busca');
    const navigation=typeof performance!=='undefined' && performance.getEntriesByType?.('navigation')[0];
    if (navigation?.type!=='reload' && navigation?.type!=='back_forward') registrarBusca($('query').value);
  }
  if (params.get('favoritos')==='1') somenteFavoritos=true;
  $('demoNote').hidden = typeof CATALOGO_DEMONSTRATIVO !== 'undefined' && !CATALOGO_DEMONSTRATIVO;
  window.addEventListener('storage',()=>{ favoritos=L.favorites(); historico=lerHistorico(); renderBuscas(); render(); });
  render();
})();

/* Movimento progressivo da vitrine. O catálogo funciona sem esta camada. */
(() => {
  if (typeof window === 'undefined' || typeof document.querySelector !== 'function' ||
      typeof window.matchMedia !== 'function') return;

  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hero = document.querySelector('.hero');
  const header = document.querySelector('.header');
  const products = document.getElementById('products');
  const targets = new Set();
  let observer = null;
  let frame = 0;

  function updateScroll() {
    frame = 0;
    const y = Math.max(0, window.scrollY || 0);
    header?.classList.toggle('is-scrolled', y > 8);
    if (hero) {
      const shift = preference.matches ? 0 : Math.min(y, 500) * 0.12;
      hero.style.setProperty('--hero-shift', shift + 'px');
    }
  }

  function onScroll() {
    if (!frame) frame = window.requestAnimationFrame(updateScroll);
  }

  function reveal(element) {
    element.classList.remove('reveal-pending');
    element.classList.add('is-revealed');
    observer?.unobserve(element);
    targets.delete(element);
  }

  function watch(element, index = 0) {
    if (!observer || !element || element.classList.contains('is-revealed') ||
        targets.has(element)) return;
    // Elementos já visíveis permanecem disponíveis imediatamente.
    element.style.setProperty('--reveal-delay', Math.min(index % 5, 4) * 45 + 'ms');
    element.classList.add('reveal-pending');
    targets.add(element);
    observer.observe(element);
  }

  function configureReveal() {
    observer?.disconnect();
    observer = null;
    for (const element of [...targets]) reveal(element);
    if (preference.matches || typeof window.IntersectionObserver !== 'function') return;
    observer = new window.IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) reveal(entry.target);
    }, { rootMargin: '0px 0px 40px 0px', threshold: 0.05 });
    document.querySelectorAll('main > section:not(.hero) > h2, .sectionHead, .categoryCards > .tile, .card')
      .forEach((element, index) => watch(element, index));
  }

  // A vitrine substitui os cards ao pesquisar, filtrar e carregar mais.
  if (products && typeof window.MutationObserver === 'function') {
    new window.MutationObserver(() => {
      for (const element of [...targets]) {
        if (!element.isConnected) { observer?.unobserve(element); targets.delete(element); }
      }
      products.querySelectorAll('.card').forEach((element, index) => watch(element, index));
    }).observe(products, { childList: true });
  }

  document.addEventListener('focusin', event => {
    const element = event.target.closest?.('.reveal-pending');
    if (element) reveal(element);
  });
  preference.addEventListener?.('change', () => {
    configureReveal();
    updateScroll();
  });
  window.addEventListener('scroll', onScroll, { passive: true });
  configureReveal();
  updateScroll();
})();
