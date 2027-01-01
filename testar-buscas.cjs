// Testes de sugestões, histórico e contagem. Execute com node testar-buscas.cjs.
const fs=require('node:fs'), vm=require('node:vm'), path=require('node:path'), assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const storage=new Map();
const products=[
  ['a','#11','Conjunto Panelas Antiaderentes','Casa & Decor','+100mil vendidos'],
  ['b','#12','Kit 3 Cestos Organizadores','Casa & Decor','+50mil vendidos'],
  ['c','#13','Ar Condicionado Split','Tech & Praticidade','+10mil vendidos'],
  ['d','#14','Natura Hidratante Corporal','Beleza','+1000 vendidos']
].map(([id,codigo,titulo,categoria,vendidos],i)=>({
  id,codigo,titulo,categoria,vendidos,preco:10+i,loja:'Shopee',imagem:'./a.svg',linkAfiliado:'https://example.com/'
}));
function load(search='') {
  const elements=new Map(), events={}, timers=new Map(), windowEvents={};
  let timerId=0, scrolls=0;
  class Element {
    constructor(){this.value='';this.innerHTML='';this.textContent='';this.events={};}
    addEventListener(type,fn){this.events[type]=fn;}
    setAttribute(){}
    querySelectorAll(){return [];}
    scrollIntoView(){scrolls++;}
    focus(){}
    blur(){}
  }
  for(const m of read('index.html').matchAll(/\bid="([^"]+)"/g)) elements.set(m[1],new Element());
  elements.get('platform').value='Todas';elements.get('sort').value='auto';
  const document={
    getElementById:id=>{assert.ok(elements.has(id),id);return elements.get(id);},
    querySelectorAll:()=>[],addEventListener:(type,fn)=>{events[type]=fn;}
  };
  const context=vm.createContext({
    document,URLSearchParams,location:{search},window:{addEventListener:(t,f)=>{windowEvents[t]=f;}},
    localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
    matchMedia:()=>({matches:false}),
    setTimeout:fn=>{timers.set(++timerId,fn);return timerId;},clearTimeout:id=>timers.delete(id)
  });
  vm.runInContext('const CATEGORIAS=["Todos","Casa & Decor","Tech & Praticidade","Beleza","Promoções"]; const PRODUTOS='+JSON.stringify(products),context);
  vm.runInContext(read('loja.js'),context);
  vm.runInContext(read('script.js'),context);
  const el=id=>elements.get(id);
  const input=value=>{el('query').value=value;el('query').events.input();};
  const submit=()=>el('searchForm').events.submit({preventDefault(){}});
  const flush=()=>{for(const [id,fn] of [...timers]){timers.delete(id);fn();}};
  const click=term=>events.click({target:{closest:()=>({dataset:{search:term}})}});
  const terms=()=>[...el('chips').innerHTML.matchAll(/data-search="([^"]+)"/g)].map(m=>m[1].replaceAll('&amp;','&'));
  return {el,input,submit,flush,click,terms,windowEvents,scrolls:()=>scrolls};
}
const history=()=>JSON.parse(storage.get('luizaBlue_buscas')||'[]');
const count=term=>history().find(x=>x.termo.toLowerCase()===term.toLowerCase())?.quantidade||0;
let page=load();
assert.ok(page.terms().includes('Casa & Decor'));
assert.ok(page.terms().includes('Panelas'));
assert.ok(page.terms().includes('Cestos'));
assert.ok(page.terms().includes('Ar condicionado'));
assert.ok(page.terms().includes('Natura'));
assert.ok(page.terms().length<=8);
page.input('');page.flush();page.input('a');page.flush();page.submit();
assert.equal(history().length,0);
page.input('Pan');page.input('Panelas');page.flush();
assert.equal(count('Panelas'),1);assert.equal(count('Pan'),0);
page.submit();assert.equal(count('Panelas'),1); // Enter após a pausa não duplica.
page.submit();assert.equal(count('Panelas'),2);
page.click('cestos');assert.equal(count('cestos'),1);
assert.equal(page.el('query').value,'cestos');assert.ok(page.scrolls()>0);
page.click('CESTOS');page.click('CESTOS');
assert.equal(count('cestos'),3);
assert.equal(page.terms()[0].toLowerCase(),'cestos');
assert.equal(new Set(page.terms().map(t=>t.toLowerCase())).size,page.terms().length);
page.input('#12');page.submit();page.flush();assert.equal(count('#12'),1);
page.input('nada cadastrado');page.flush();assert.equal(count('nada cadastrado'),1);
assert.ok(!page.terms().includes('nada cadastrado'));
page=load();
assert.equal(page.terms()[0].toLowerCase(),'cestos'); // Persiste na recarga.
const before=count('Panelas');
load('?busca=Panelas');assert.equal(count('Panelas'),before+1);
console.log('OK: sugestões reais, histórico, contagem, deduplicação, clique e recarga.');

