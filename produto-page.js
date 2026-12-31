(() => {
  'use strict';
  const L = window.LuizaBlue;
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const p = PRODUTOS.find(item => item.id === params.get('id'));
  $('categoryNav').innerHTML = CATEGORIAS.map(c =>
    '<a class="pill" href="'+L.escape(L.catalogUrl('categoria',c))+'">'+L.escape(c)+'</a>'
  ).join('');
  $('relatedCategories').innerHTML = CATEGORIAS.filter(c=>c!=='Todos').map(c =>
    '<a class="pill" href="'+L.escape(L.catalogUrl('categoria',c))+'">'+L.escape(c)+'</a>'
  ).join('');
  $('next').addEventListener('click',()=>{
    const nav=$('categoryNav'), end=nav.scrollLeft+nav.clientWidth>=nav.scrollWidth-2;
    nav.scrollTo({left:end?0:nav.scrollLeft+nav.clientWidth*.75,
      behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  });
  if (!p) {
    document.title='Produto não encontrado | Luiza Blue';
    $('crumb').textContent='Produto não encontrado';
    $('productContent').innerHTML='<div class="empty"><h1>Produto não encontrado</h1><p>Volte à vitrine para escolher outro achadinho.</p><a class="primaryButton" href="./index.html">Voltar à vitrine</a></div>';
    $('explore').hidden=true;
    return;
  }
  document.title=p.titulo+' | Luiza Blue';
  $('crumb').textContent=p.titulo;
  const destination=p.loja==='Mercado Livre'?'no Mercado Livre':'na '+p.loja;
  const description=(p.resumo || 'Confira os detalhes de '+p.titulo+'.')+' Veja a oferta '+destination+'.';
  document.querySelector('meta[name="description"]').content=description;
  document.querySelector('meta[property="og:title"]').content=document.title;
  document.querySelector('meta[property="og:description"]').content=description;
  document.querySelector('meta[property="og:image"]').content=new URL(p.imagem,location.href).href;
  const off=L.discount(p);
  $('productContent').innerHTML=
    '<article class="productLayout">'+
      '<div class="productPhoto"><img src="'+L.escape(p.imagem)+'" alt="'+L.escape(p.titulo)+'" width="400" height="400" fetchpriority="high">'+
      (off?'<span class="badge">−'+off+'%</span>':'')+'</div>'+
      '<div class="productInfo"><p class="tag">'+L.escape(p.codigo)+' · '+L.escape(p.categoria)+'</p>'+
      '<h1>'+L.escape(p.titulo)+'</h1>'+L.rating(p)+L.price(p)+
      '<p class="productSeller">Vendido por: <span class="seller">'+L.seller(p)+'</span></p>'+
      (p.validadeOferta?'<p class="validity">'+L.escape(p.validadeOferta)+'</p>':'')+
      L.offer(p)+
      '<div class="productActions">'+
        '<button class="secondaryButton" id="productFavorite" type="button" aria-pressed="false">♡ Favoritar</button>'+
        '<button class="secondaryButton" id="share" type="button">Compartilhar</button>'+
        '<button class="secondaryButton" id="copyLink" type="button">Copiar Link</button>'+
      '</div><p class="actionFeedback" id="actionFeedback" role="status" aria-live="polite"></p>'+
      '<label id="manualCopy" class="manualCopy" hidden>Copie o link da página<input id="manualUrl" readonly></label>'+
      (typeof CATALOGO_DEMONSTRATIVO!=='undefined' && CATALOGO_DEMONSTRATIVO ? '<p class="demoNote">Dados e link demonstrativos.</p>' : '')+
      '</div></article>'+
    '<section class="worth"><h2>'+L.escape(p.titulo)+' — Vale a Pena?</h2><p>'+L.escape(p.resumo || 'Confira as características e as condições do anúncio para decidir se combina com o que você procura.')+'</p>'+
      '<p>'+L.escape(offerSummary(p))+'</p></section>';
  function offerSummary(item) {
    const where=item.loja==='Mercado Livre'?'No Mercado Livre':'Na '+item.loja;
    const discount=L.discount(item);
    let text=where+(discount?' o anúncio informa '+discount+'% de desconto.':', confira o preço e as condições do anúncio.');
    if (item.avaliacao!=null && Number.isFinite(Number(item.avaliacao)) && Number(item.avaliacao)>=0 && Number(item.avaliacao)<=5)
      text+=' A nota informada é '+Number(item.avaliacao).toFixed(1).replace('.',',')+' de 5.';
    if (item.vendidos) text+=' O anúncio informa '+item.vendidos+'.';
    return text;
  }
  function updateFavorite() {
    const saved=L.favorites().has(p.id), button=$('productFavorite');
    button.setAttribute('aria-pressed',String(saved));
    button.textContent=saved?'♥ Favoritado':'♡ Favoritar';
  }
  updateFavorite();
  $('productFavorite').addEventListener('click',()=>{L.toggleFavorite(p.id);updateFavorite();});
  window.addEventListener('storage',updateFavorite);
  let timer;
  function feedback(message, copied=false) {
    clearTimeout(timer);
    $('actionFeedback').textContent=message;
    $('copyLink').textContent=copied?'Copiado!':'Copiar Link';
    timer=setTimeout(()=>{$('actionFeedback').textContent='';$('copyLink').textContent='Copiar Link';},2500);
  }
  async function copyPage() {
    const url=location.href;
    $('manualCopy').hidden=true;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard indisponível');
      await navigator.clipboard.writeText(url);
      feedback('Link copiado.',true); return;
    } catch {}
    const field=document.createElement('textarea');
    field.value=url; field.setAttribute('readonly','');
    field.style.position='fixed'; field.style.opacity='0';
    document.body.append(field); field.select();
    let copied=false;
    try { copied=document.execCommand('copy'); } catch {}
    field.remove();
    if (copied) { $('copyLink').focus(); feedback('Link copiado.',true); return; }
    $('manualCopy').hidden=false; $('manualUrl').value=url;
    $('manualUrl').focus(); $('manualUrl').select();
    feedback('Selecione e copie o link exibido.');
  }
  $('copyLink').addEventListener('click',copyPage);
  $('share').addEventListener('click',async()=>{
    if (navigator.share) {
      try { await navigator.share({title:document.title,url:location.href}); return; }
      catch (error) { if (error.name==='AbortError') return; }
    }
    await copyPage();
  });
})();
