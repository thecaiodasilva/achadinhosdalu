// Testes de lógica sem dependências. Execute com node testar.cjs.
const fs=require('node:fs'), vm=require('node:vm'), path=require('node:path'), assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const storage=new Map();
function page(html, search='') {
  const elements=new Map(), events={}, windowEvents={};
  class Element {
    constructor(){this.value='';this.textContent='';this.events={};this.style={};this.attributes={};}
    set innerHTML(value){
      this.html=value;
      for(const m of value.matchAll(/\bid="([^"]+)"/g)) elements.set(m[1],new Element());
    }
    get innerHTML(){return this.html||'';}
    addEventListener(type,fn){this.events[type]=fn;}
    setAttribute(k,v){this.attributes[k]=v;}
    querySelectorAll(){return [];}
    scrollIntoView(){}
    scrollTo(){}
    focus(){}
    select(){}
    blur(){}
    remove(){}
    showModal(){this.open=true;}
    close(){this.open=false;}
  }
  for(const m of read(html).matchAll(/\bid="([^"]+)"/g)) elements.set(m[1],new Element());
  if(elements.has('platform')) elements.get('platform').value='Todas';
  if(elements.has('sort')) elements.get('sort').value='destaques';
  const document={
    title:'', body:{append(){}},
    getElementById(id){assert.ok(elements.has(id),'Elemento ausente: '+id);return elements.get(id);},
    querySelector(){return {};}, querySelectorAll(){return [];},
    addEventListener(type,fn){events[type]=fn;}, createElement(){return new Element();},
    execCommand(){return true;}
  };
  const clipboard=[];
  const location={search,href:'https://example.com/loja/produto.html'+search};
  const context=vm.createContext({
    document,location,URLSearchParams,URL,
    window:{addEventListener(type,fn){windowEvents[type]=fn;}},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    navigator:{clipboard:{async writeText(text){clipboard.push(text);}}},
    matchMedia:()=>({matches:true}),setTimeout:()=>1,clearTimeout(){}
  });
  for(const file of ['produtos.js','loja.js',html==='index.html'?'script.js':'produto-page.js'])
    vm.runInContext(read(file),context,{filename:file});
  return {context,document,el:id=>elements.get(id),events,windowEvents,clipboard};
}
async function run() {
  const home=page('index.html');
  assert.match(home.el('products').innerHTML,/produto.html\?id=vestido/);
  assert.match(home.el('products').innerHTML,/ratingLine/);
  assert.match(home.el('products').innerHTML,/target="_blank" rel="noopener noreferrer"/);
  home.el('query').value='#03'; home.el('query').events.input();
  assert.match(home.el('products').innerHTML,/Kit de skincare/);
  assert.doesNotMatch(home.el('products').innerHTML,/Vestido midi/);
  home.el('reset').events.click();
  home.el('platform').value='Mercado Livre'; home.el('platform').events.change();
  assert.match(home.el('products').innerHTML,/Caderno de capa/);
  home.el('reset').events.click();
  home.events.click({target:{closest:()=>({dataset:{fav:'vestido'}})}});
  assert.equal(storage.get('luiza-blue-favoritos-v1'),'["vestido"]');
  const product=page('produto.html','?id=vestido');
  assert.equal(product.document.title,'Vestido midi de alças | Luiza Blue');
  assert.match(product.el('productContent').innerHTML,/COMPRAR NA SHOPEE/);
  assert.match(product.el('productContent').innerHTML,/Vale a Pena/);
  assert.equal(product.el('productFavorite').attributes['aria-pressed'],'true');
  product.el('productFavorite').events.click();
  assert.equal(storage.get('luiza-blue-favoritos-v1'),'[]');
  await product.el('copyLink').events.click();
  assert.equal(product.clipboard[0],'https://example.com/loja/produto.html?id=vestido');
  assert.equal(product.el('copyLink').textContent,'Copiado!');
  await product.el('share').events.click(); // fallback para clipboard
  assert.equal(product.clipboard.length,2);
  let shared;
  product.context.navigator.share=async data=>{shared=data;};
  await product.el('share').events.click();
  assert.equal(shared.url,'https://example.com/loja/produto.html?id=vestido');
  product.context.navigator.share=async()=>{throw Object.assign(new Error('cancelado'),{name:'AbortError'});};
  await product.el('share').events.click();
  assert.equal(product.clipboard.length,2);
  product.context.navigator.clipboard.writeText=async()=>{throw new Error('indisponível');};
  product.document.execCommand=()=>false;
  await product.el('copyLink').events.click();
  assert.equal(product.el('manualCopy').hidden,false);
  assert.equal(product.el('manualUrl').value,'https://example.com/loja/produto.html?id=vestido');
  for(const [id,cta] of [['caderno','COMPRAR NO MERCADO LIVRE'],['skincare','COMPRAR NO TIKTOK SHOP']]) {
    const view=page('produto.html','?id='+id);
    assert.ok(view.el('productContent').innerHTML.includes(cta));
  }
  const missing=page('produto.html','?id=inexistente');
  assert.match(missing.el('productContent').innerHTML,/Produto não encontrado/);
  const filtered=page('index.html','?categoria=Beleza');
  assert.match(filtered.el('products').innerHTML,/Kit de skincare/);
  assert.doesNotMatch(filtered.el('products').innerHTML,/Vestido midi/);
  for(const p of vm.runInContext('PRODUTOS',home.context))
    assert.ok(fs.existsSync(path.join(__dirname,p.imagem)),p.imagem);
  console.log('OK: vitrine, páginas, plataformas, favoritos, cópia e compartilhamento alternativo.');
}
run().catch(error=>{console.error(error);process.exitCode=1;});
