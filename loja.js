// Recursos compartilhados pela vitrine e pela página de produto.
window.LuizaBlue = (() => {
  'use strict';
  const key = 'luiza-blue-favoritos-v1';
  const platforms = {
    'Shopee': { classe:'shopee', compra:'COMPRAR NA SHOPEE' },
    'Mercado Livre': { classe:'mercado-livre', compra:'COMPRAR NO MERCADO LIVRE' },
    'TikTok Shop': { classe:'tiktok', compra:'COMPRAR NO TIKTOK SHOP' }
  };
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  }[c]));
  const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const money = value => Number(value).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  const discount = p => p.precoOriginal > p.preco
    ? Math.round((1-p.preco/p.precoOriginal)*100)
    : Number.isFinite(p.desconto) ? Math.max(0,Math.min(99,Math.round(p.desconto))) : 0;
  const platform = name => platforms[name] || {classe:'other',compra:'IR PARA A OFERTA'};
  const productUrl = id => './produto.html?id=' + encodeURIComponent(id);
  const catalogUrl = (field, value) => './index.html?' + new URLSearchParams({[field]:value}).toString() + '#catalog';
  let memory = new Set();
  function favorites() {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '[]');
      if (Array.isArray(saved)) memory = new Set(saved.filter(id => typeof id === 'string'));
    } catch {}
    return new Set(memory);
  }
  function toggleFavorite(id) {
    const saved = favorites();
    if (saved.has(id)) saved.delete(id); else saved.add(id);
    memory = saved;
    try { localStorage.setItem(key,JSON.stringify([...saved])); } catch {}
    return saved.has(id);
  }
  function rating(p) {
    const note = Number(p.avaliacao);
    const hasNote = p.avaliacao != null && Number.isFinite(note) && note >= 0 && note <= 5;
    return '<div class="ratingLine">' +
      (hasNote ? '<span class="stars" aria-hidden="true"><span>★★★★★</span><b style="width:'+(note*20)+'%">★★★★★</b></span><span class="ratingValue">'+note.toFixed(1).replace('.',',')+'<span class="sr"> de 5</span></span>' : '') +
      (p.vendidos ? '<span class="sold">'+escape(p.vendidos)+'</span>' : '') + '</div>';
  }
  function seller(p) {
    return '<span>'+escape(p.vendedor || p.loja)+'</span>' +
      (p.oficial ? '<span class="official">Oficial</span>' : '');
  }
  function price(p) {
    return '<div class="price">'+money(p.preco)+(p.precoOriginal > p.preco ? '<del>'+money(p.precoOriginal)+'</del>' : '')+'</div>';
  }
  function offer(p, label) {
    return '<a class="primaryButton offer '+platform(p.loja).classe+'" href="'+escape(p.linkAfiliado)+'" target="_blank" rel="noopener noreferrer">'+
      escape(label || platform(p.loja).compra)+' <span aria-hidden="true">↗</span><span class="sr"> (nova aba)</span></a>';
  }
  return {key,escape,normalize,money,discount,platform,productUrl,catalogUrl,favorites,toggleFavorite,rating,seller,price,offer};
})();
