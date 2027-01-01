// Testes de recarga com fontes aleatórias reproduzíveis, sem alterar o catálogo.
const fs=require('node:fs'), vm=require('node:vm'), path=require('node:path'), assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const samples=[
  ['a','+100mil vendidos',60,'Moda'], ['b','+50mil vendidos',20,'Beleza'],
  ['c','3.8mil vendidos',30,'Moda'], ['d','+1000 vendidos',40,'Casa & Decor'],
  ['e','+1mil vendidos',50,'Beleza'], ['f','1.000 vendidos',10,'Moda'],
  ['g','400 vendidos',80,'Moda'], ['h','300 vendidos',90,'Beleza'],
  ['i','200 vendidos',15,'Casa & Decor'], ['j','sem dados',25,'Moda']
].map(([id,vendidos,preco,categoria],i)=>({
  id,codigo:'#'+(11+i),titulo:'Item '+id,vendidos,preco,categoria,
  precoOriginal:100,loja:'Shopee',imagem:'./assets/vestido.svg',
  linkAfiliado:'https://example.com/',destaque:i===9
}));
function load(seed,data=samples) {
  const elements=new Map(), events={};
  class Element {
    constructor(){this.value='';this.innerHTML='';this.textContent='';this.events={};}
    addEventListener(type,fn){this.events[type]=fn;}
    setAttribute(){}
    querySelectorAll(){return [];}
    scrollIntoView(){}
    focus(){}
    blur(){}
  }
  for(const m of read('index.html').matchAll(/\bid="([^"]+)"/g)) elements.set(m[1],new Element());
  elements.get('platform').value='Todas';elements.get('sort').value='auto';
  const document={
    getElementById:id=>{assert.ok(elements.has(id),id);return elements.get(id);},
    querySelectorAll:()=>[],addEventListener:(type,fn)=>{events[type]=fn;}
  };
  const random=Object.create(Math);
  random.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const context=vm.createContext({
    document,Math:random,URLSearchParams,location:{search:''},
    window:{addEventListener(){}},localStorage:{getItem:()=>null,setItem(){}},
    matchMedia:()=>({matches:true}),setTimeout:()=>1,clearTimeout(){}
  });
  vm.runInContext(data===null ? read('produtos.js') : 'const CATEGORIAS=["Todos","Moda","Beleza","Casa & Decor","Promoções"]; const PRODUTOS='+JSON.stringify(data),context);
  vm.runInContext(read('loja.js'),context);
  vm.runInContext(read('script.js'),context);
  const el=id=>elements.get(id);
  const ids=()=>[...el('products').innerHTML.matchAll(/data-fav="([^"]+)"/g)].map(m=>m[1]);
  return {el,ids,events};
}
const orders=[];
for(let seed=1;seed<=8;seed++){
  const page=load(seed);
  assert.deepEqual(page.ids().slice(0,3),['a','b','c']);
  page.el('all').events.click();
  const all=page.ids();
  assert.equal(new Set(all).size,samples.length);
  assert.deepEqual(all.slice(0,3),['a','b','c']);
  orders.push(all.slice(3).join(','));
  page.el('all').events.click();
  assert.deepEqual(page.ids(),all); // Não sorteia novamente a cada render.
  page.el('sort').value='preco';page.el('sort').events.change();
  assert.equal(page.ids()[0],'f');
  page.el('sort').value='preco-desc';page.el('sort').events.change();
  assert.equal(page.ids()[0],'h');
  page.el('sort').value='destaques';page.el('sort').events.change();
  assert.equal(page.ids()[0],'j'); // Destaques selecionado manualmente.
  page.el('query').value='#12';page.el('query').events.input();
  assert.deepEqual(page.ids(),['b']);
  page.el('query').value='';page.el('query').events.input();
  page.events.click({target:{closest:()=>({dataset:{cat:'Moda'}})}});
  assert.deepEqual(new Set(page.ids()),new Set(['a','c','f','g','j']));
}
assert.ok(new Set(orders).size>1,'O restante deve variar entre recargas.');
const tied=samples.map((p,i)=>({...p,vendidos:i===0?'+200mil vendidos':i<4?'+100mil vendidos':p.vendidos}));
const tiedTop=new Set();
for(let seed=1;seed<=12;seed++){
  const page=load(Math.imul(seed,2654435761)>>>0,tied), top=page.ids().slice(0,3);
  assert.equal(top[0],'a');
  assert.ok(top.slice(1).every(id=>['b','c','d'].includes(id)));
  tiedTop.add(top.slice(1).sort().join(','));
}
assert.ok(tiedTop.size>1,'Empates na terceira posição devem variar.');
const real=vm.runInNewContext(read('produtos.js')+';PRODUTOS');
// Formatos usados no catálogo atual, incluindo o sufixo "mil".
const score=p=>{
  const match=String(p.vendidos||'').match(/(\d+(?:[.,]\d+)?)(mil)?/i);
  return match ? Number(match[1].replace(',','.'))*(match[2]?1000:1) : 0;
};
const expected=Array.from(real,score).sort((a,b)=>b-a).slice(0,3);
const byId=new Map(real.map(p=>[p.id,p]));
const realOrders=[];
for(let seed=1;seed<=5;seed++){
  const page=load(seed,null);
  page.el('all').events.click();
  const ids=page.ids();
  assert.equal(ids.length,real.length);
  assert.deepEqual(ids.slice(0,3).map(id=>score(byId.get(id))),expected);
  realOrders.push(ids.slice(3).join(','));
}
assert.ok(new Set(realOrders).size>1);
console.log('OK: top 3, Fisher–Yates entre recargas, ordem estável na sessão, filtros e ordenações.');
