const $=id=>document.getElementById(id);
const ler=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const gravar=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
const norm=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9 ]/g,"").replace(/uu/g,"u").replace(/ou/g,"o").trim().replace(/\s+/g," ");
const obras=[];
try{Object.keys(localStorage).filter(k=>k.startsWith("obra-")).forEach(k=>{const o=ler(k);if(o)obras.push(o)})}catch(e){}
const cfg=Object.assign({inicial:60,bonus:3,modo:"classico",vidas:3,limite:true,segundos:10,mudo:false,fora:[],turno:15,onvidas:3,onmodo:"corrente"},ler("cfg",{}));
const salvar=()=>gravar("cfg",cfg);
function tela(id){document.querySelectorAll("section").forEach(s=>s.hidden=s.id!==id);scrollTo(0,0)}
document.querySelectorAll("[data-ir]").forEach(b=>b.onclick=()=>tela(b.dataset.ir));
const ativas=()=>obras.filter(o=>!cfg.fora.includes(String(o.id)));
function universos(){$("universos").replaceChildren(...obras.map(o=>{const l=document.createElement("label"),c=document.createElement("input"),s=document.createElement("span"),q=document.createElement("small");c.type="checkbox";c.checked=!cfg.fora.includes(String(o.id));c.onchange=()=>{cfg.fora=cfg.fora.filter(x=>x!==String(o.id));if(!c.checked)cfg.fora.push(String(o.id));salvar();$("comecar").disabled=!ativas().length;if(window.sincronizarSala)sincronizarSala()};s.textContent=o.titulo;q.textContent=o.lista.length+(o.catalogo?" · pré-carregado":" · não revisada");l.append(c,s,q);return l}));$("comecar").disabled=!ativas().length;if(window.sincronizarSala)sincronizarSala()}
["inicial","bonus","vidas","segundos"].forEach(k=>{const i=$(k);i.value=cfg[k];i.onchange=()=>{const v=Math.round(+i.value)||0;cfg[k]=i.value=Math.min(+i.max,Math.max(+i.min,v));salvar()}});
const regras={classico:"Cada acerto ganha tempo.",morte:"Erros custam tentativas. Acabou, acabou.",corrente:"Cada nome começa com a última letra do anterior.",iniciais:"Só vale a letra sorteada, que muda a cada 30 segundos."};
function campos(){const m=cfg.modo==="morte";document.querySelectorAll(".relogio").forEach(e=>e.hidden=m);document.querySelectorAll(".morte").forEach(e=>e.hidden=!m||(e.classList.contains("limite")&&!cfg.limite));$("regra").textContent=regras[cfg.modo]}
$("modo").value=cfg.modo;$("limite").checked=cfg.limite;
$("modo").onchange=()=>{cfg.modo=$("modo").value;salvar();campos()};
$("limite").onchange=()=>{cfg.limite=$("limite").checked;salvar();campos()};
campos();
const rotulo=()=>$("mudo").textContent=cfg.mudo?"Som desligado":"Som ligado";
$("mudo").onclick=()=>{cfg.mudo=!cfg.mudo;salvar();rotulo()};
let audio,lista,feitos,pontos,fimEm,relogio,ultimo;
function som(notas,tipo="triangle"){if(cfg.mudo||!audio)return;notas.forEach((f,i)=>{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.09;o.type=tipo;o.frequency.value=f;g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.001,t+.12);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.13)})}
const item=c=>{const li=document.createElement("li"),s=document.createElement("span"),q=document.createElement("small");s.textContent=c.n;q.textContent=c.obra+" · "+c.p;li.append(s,q);return li};
function anima(el,c){el.classList.remove(c);void el.offsetWidth;el.classList.add(c)}
let vidas,letra,semRelogio;
const letras=x=>x.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z]/g,"");
const mostraVidas=()=>$("coracoes").textContent=cfg.modo==="morte"?"❤".repeat(vidas):"";
function perde(motivo){vidas--;mostraVidas();anima($("f"),"erro");som([150],"sawtooth");$("aviso").textContent=motivo;if(vidas<=0)acabar()}
function reinicia(){fimEm=Date.now()+cfg.segundos*1000;ultimo=0}
let trocaEm;
// sorteia entre letras que ainda têm pelo menos 3 personagens
function sorteia(){const n={};lista.forEach(c=>{if(!feitos.has(c))new Set(c.k.map(k=>k[0])).forEach(l=>{if(l>="a"&&l<="z")n[l]=(n[l]||0)+1})});let op=Object.keys(n).filter(l=>n[l]>=3&&l!==letra);if(!op.length)op=Object.keys(n);letra=op[Math.floor(Math.random()*op.length)]||"";trocaEm=Date.now()+30000;$("letra").textContent="Letra: "+letra.toUpperCase()}
function tick(){if(cfg.modo==="iniciais"){if(Date.now()>=trocaEm){sorteia();som([520,780])}if(letra)$("letra").textContent="Letra: "+letra.toUpperCase()+" · troca em "+Math.max(0,Math.ceil((trocaEm-Date.now())/1000))+"s"}if(semRelogio){$("tempo").textContent="Sem limite";$("tempo").classList.remove("urgente");return}const r=Math.ceil((fimEm-Date.now())/1000),aperto=cfg.modo==="morte"?3:10;if(r>0&&r<=aperto&&r!==ultimo){ultimo=r;som([990],"sine")}$("tempo").textContent=Math.max(r,0)+"s";$("tempo").classList.toggle("urgente",r<=aperto);if(r<=0){if(cfg.modo!=="morte")return acabar();reinicia();perde("Tempo esgotado: menos uma tentativa.")}}
const chave=n=>norm(n).split(" ").sort().join(" ")||n;
function juntar(os){const nomes=os.map(o=>new Set(o.lista.map(c=>chave(c.n)))),grupo=os.map((_,i)=>i);
os.forEach((_,i)=>{for(let j=0;j<i;j++)if(grupo[i]!==grupo[j]&&[...nomes[i]].filter(n=>nomes[j].has(n)).length>=5){const velho=grupo[i];grupo.forEach((g,x)=>{if(g===velho)grupo[x]=grupo[j]})}});
const m=new Map;os.forEach((o,i)=>o.lista.forEach((c,ordem)=>{const id=grupo[i]+":"+chave(c.n),k=[...new Set([c.n,...c.k].map(norm).filter(Boolean))],x=m.get(id);if(!x)m.set(id,{...c,k,ordem,obra:o.titulo});else{x.k=[...new Set([...x.k,...k])];x.p=Math.min(x.p,c.p);x.ordem=Math.min(x.ordem,ordem);if(!x.obra.split(" / ").includes(o.titulo))x.obra+=" / "+o.titulo}}));return[...m.values()].sort((a,b)=>a.ordem-b.ordem)}
function preparar(){lista=juntar(ativas());lista.forEach(c=>{const a=apelidos[chave(c.n)];if(a)c.k=[...new Set([...c.k,...a])]});feitos=new Set;return lista.length}
function comecar(){if(!preparar())return;try{audio=audio||new AudioContext;audio.resume()}catch(e){}pontos=ultimo=0;$("achados").replaceChildren();$("aviso").textContent="";$("placar").textContent="0 pontos";$("nome").value="";tela("jogo");vidas=cfg.vidas;letra="";mostraVidas();$("letra").textContent="";if(cfg.modo==="iniciais")sorteia();semRelogio=cfg.modo==="morte"&&!cfg.limite;fimEm=Date.now()+(cfg.modo==="morte"?cfg.segundos:cfg.inicial)*1000;clearInterval(relogio);relogio=setInterval(tick,200);tick();$("nome").focus()}
function acabar(){clearInterval(relogio);som([523,392,262]);$("total").textContent=pontos+" pontos · "+feitos.size+" de "+lista.length;$("seus").replaceChildren(...[...feitos].map(item));tela("fim")}
function quase(a,b){if(Math.abs(a.length-b.length)>1)return false;let i=0;while(i<a.length&&a[i]===b[i])i++;const x=a.slice(i),y=b.slice(i);return x.slice(1)===y.slice(1)||x.slice(1)===y||x===y.slice(1)||(x[0]===y[1]&&x[1]===y[0]&&x.slice(2)===y.slice(2))}
// nome ou apelido repetido vai para o mais famoso
function achar(t){let r=lista.filter(c=>c.k.includes(t));if(!r.length&&t.length>=5)r=lista.filter(c=>c.k.some(k=>k.length>=5&&quase(t,k)));if(!r.length)return{};if(!feitos.has(r[0]))return{c:r[0]};const outro=t.includes(" ")&&r.find(c=>!feitos.has(c)&&chave(c.n)===chave(t));return outro?{c:outro}:{rep:r[0]}}
$("f").onsubmit=e=>{e.preventDefault();const cru=letras($("nome").value),t=norm($("nome").value);if(!t)return;$("nome").value="";const{c,rep}=achar(t);
if(!c){if(cfg.modo==="morte"&&!rep)return perde("Não encontrei: menos uma tentativa.");anima($("f"),"erro");som(rep?[330,330]:[150],"sawtooth");$("aviso").textContent=rep?rep.n+" já está na lista.":"Não encontrei.";return}
const usado=c.k.includes(t)?cru:letras(c.k.find(k=>quase(t,k))||c.n);
if((cfg.modo==="corrente"||cfg.modo==="iniciais")&&letra&&usado[0]!==letra){anima($("f"),"erro");som([150],"sawtooth");$("aviso").textContent="Precisa começar com "+letra.toUpperCase()+".";return}
feitos.add(c);pontos+=c.p;$("achados").prepend(item(c));$("placar").textContent=pontos+" pontos";anima($("placar"),"bate");som(c.p==5?[660,880,1100,1320]:c.p==3?[660,880,1100]:[660,880]);$("aviso").textContent="Acertou!";
if(cfg.modo==="morte")reinicia();else{fimEm+=cfg.bonus*1000;$("aviso").textContent="+"+cfg.bonus+" segundos"}
if(cfg.modo==="corrente"){letra=usado.slice(-1);if(!lista.some(x=>!feitos.has(x)&&x.k.some(k=>k[0]===letra))){letra="";$("aviso").textContent="Sem nomes com essa letra: escolha qualquer um."}$("letra").textContent=letra?"Próximo começa com "+letra.toUpperCase():""}
if(feitos.size===lista.length)return acabar();if(cfg.modo==="iniciais"&&!lista.some(x=>!feitos.has(x)&&x.k.some(k=>k[0]===letra)))sorteia();tick()};
const espera=(ms,sinal)=>new Promise(r=>{const t=setTimeout(r,ms);sinal&&sinal.addEventListener("abort",()=>{clearTimeout(t);r()})});
let proximo=0;
// um pedido a cada 2,2 s, para respeitar o limite do AniList
async function api(query,variables,sinal){for(let i=0;i<4;i++){const t=Math.max(Date.now(),proximo);proximo=t+2200;await espera(t-Date.now(),sinal);if(sinal&&sinal.aborted)throw"cancelado";try{const r=await fetch("https://graphql.anilist.co",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query,variables}),signal:sinal});if(r.ok)return(await r.json()).data;if(r.status!==429)throw r.status}catch(e){if((sinal&&sinal.aborted)||i===3)throw e}await espera(61000,sinal)}throw 429}
let digitando,pedido=0;
const fila=[];let ocupado=false;
$("busca").oninput=()=>{clearTimeout(digitando);const s=$("busca").value.trim(),n=++pedido;if(s.length<3){$("sugestoes").replaceChildren();$("status").textContent="";return}
digitando=setTimeout(async()=>{$("status").textContent="Procurando…";try{const r=(await api("query($s:String){Page(perPage:8){media(search:$s,type:ANIME,sort:SEARCH_MATCH){id title{romaji}coverImage{medium}format seasonYear}}}",{s})).Page.media;if(n!==pedido)return;$("sugestoes").replaceChildren(...r.map(sugestao));$("status").textContent=r.length?"":"Nada encontrado."}catch(e){if(n===pedido)$("status").textContent="Não consegui falar com o AniList."}},700)};
function linha(m,extra){const li=document.createElement("li"),img=new Image,s=document.createElement("span"),q=document.createElement("small");img.src=m.coverImage.medium;img.alt="";img.width=44;s.textContent=m.title.romaji;q.textContent=extra;q.style.display="block";s.append(q);li.append(img,s);return li}
function botao(li,texto,acao){const b=document.createElement("button");b.textContent=texto;b.onclick=acao;li.append(b);return b}
function sugestao(m){const li=linha(m,[m.format,m.seasonYear].filter(Boolean).join(" · ")),tem=obras.some(o=>o.id===m.id)||fila.some(j=>j.m.id===m.id);const b=botao(li,tem?"✓":"+",()=>{b.disabled=true;b.textContent="✓";enfileirar(m)});b.disabled=tem;b.setAttribute("aria-label","Adicionar "+m.title.romaji);return li}
function enfileirar(m){const j={m,ctrl:new AbortController};j.li=linha(m,"Na fila");j.txt=j.li.querySelector("small");j.barra=document.createElement("progress");j.barra.max=100;j.barra.value=0;j.txt.after(j.barra);botao(j.li,"Cancelar",()=>{j.ctrl.abort();tirar(j)});fila.push(j);$("fila").append(j.li);$("titulofila").hidden=false;rodar()}
function tirar(j){const i=fila.indexOf(j);if(i>=0)fila.splice(i,1);j.li.remove();$("titulofila").hidden=!$("fila").children.length}
async function rodar(){if(ocupado)return;ocupado=true;while(fila.length){const j=fila[0];try{await baixar(j);tirar(j)}catch(e){if(!j.ctrl.signal.aborted){fila.shift();j.txt.textContent="Falhou. Toque em Cancelar e adicione de novo.";j.barra.remove()}}}ocupado=false}
async function baixar(j){const id=j.m.id,sinal=j.ctrl.signal;
const pagina=async(page,campos)=>(await api("query($id:Int,$page:Int){Media(id:$id){characters(page:$page,perPage:25,sort:[ROLE,RELEVANCE,ID]){pageInfo{hasNextPage}nodes{"+campos+"}}}}",{id,page},sinal)).Media.characters;
j.txt.textContent="Contando personagens…";
// acha a última página (o total informado pelo AniList não é confiável)
let antes=0,fim=1;while((await pagina(fim,"id")).pageInfo.hasNextPage){antes=fim;fim*=2}
while(fim-antes>1){const meio=(antes+fim)>>1;if((await pagina(meio,"id")).pageInfo.hasNextPage)antes=meio;else fim=meio}
const todos=[];for(let p=1;p<=fim;p++){todos.push(...(await pagina(p,"name{full alternative alternativeSpoiler}favourites")).nodes);const pc=Math.round(p/fim*100);j.barra.value=pc;j.txt.textContent="Importando: "+pc+"%"}
todos.sort((a,b)=>b.favourites-a.favourites);const partes=n=>[...new Set(norm(n).split(" ").filter(x=>x.length>1))],qtd={};todos.forEach(c=>partes(c.name.full).forEach(x=>qtd[x]=(qtd[x]||0)+1));
const obra={id,titulo:j.m.title.romaji,lista:todos.map((c,i)=>{const w=partes(c.name.full);return{n:c.name.full,k:[c.name.full,...c.name.alternative,...c.name.alternativeSpoiler,...w.filter(x=>qtd[x]===1),w.length==2?w[1]+" "+w[0]:""].map(x=>norm(x||"")).filter(Boolean),p:i<todos.length*.25?1:i<todos.length*.6?3:5}})};
obras.push(obra);universos();$("status").textContent=gravar("obra-"+id,obra)?obra.titulo+" adicionado.":obra.titulo+": sem espaço para salvar, vale até fechar a página."}
$("comecar").onclick=$("denovo").onclick=comecar;
$("encerrar").onclick=acabar;
universos();rotulo();

// catálogo pronto: entra desmarcado na primeira vez
fetch("catalogo.json").then(r=>r.ok?r.json():[]).then(c=>{cfg.vistos=cfg.vistos||[];c.forEach(o=>{if(obras.some(x=>x.id===o.id))return;obras.push(o);const id=String(o.id);if(!cfg.vistos.includes(id)){cfg.vistos.push(id);cfg.fora.push(id)}});salvar();universos()}).catch(()=>{});

// apelidos extras, mantidos à mão em apelidos.json
let apelidos={};
fetch("apelidos.json").then(r=>r.ok?r.json():{}).then(a=>Object.entries(a).forEach(([n,l])=>apelidos[chave(n)]=l.map(norm))).catch(()=>{});
// guarda o jogo e o catálogo no cache do aparelho (personagens importados já ficam no localStorage)
if("serviceWorker" in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("sw.js").catch(()=>{});
