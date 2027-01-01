// Salas online por turnos (Corrente, Morte súbita e Iniciais). O aparelho do host é o juiz: só ele precisa da lista.
(()=>{
let config={tempo:15,vidas:3,modo:"corrente",universos:[]};
const regrasOnline={corrente:"Cada nome começa com a última letra do anterior.",morte:"Vale qualquer nome. Errou ou demorou, perde uma vida.",iniciais:"Na sua vez, o nome precisa começar com a letra sorteada."};
const turnoMs=()=>config.tempo*1000;
let db,sala,eu,host=false,jogadores={},fotosSala={},estado=null,ajuste=0,digitando="",digitandoTimer,juizAtivo=false,usuario=null,perfil=null,partidaContada=false;
const agora=()=>Date.now()+ajuste;
const aviso=t=>$("onaviso").textContent=t;
const avisoPerfil=t=>$("perfilAviso").textContent=t;
function ligarAudio(){try{audio=audio||new AudioContext;audio.resume()}catch(e){}}
// quem vira host no meio da partida assume o papel de juiz, com o elenco e os já ditos guardados na sala
async function ativarJuiz(){if(juizAtivo||!sala)return;juizAtivo=true;
if(estado&&estado.fase==="jogo"){try{const elenco=(await sala.child("elenco").get()).val(),ditos=(await sala.child("feitos").get()).val()||[];if(elenco){lista=elenco;feitos=new Set(lista.filter(c=>ditos.includes(c.n)))}}catch(e){}}
sala.child("jogadas").on("child_added",s=>{try{const j=s.val();if(j&&typeof j.texto==="string")julgar(j)}catch(e){}finally{s.ref.remove()}});
sala.child("jogadores").on("child_removed",s=>saiu(s.key));setInterval(relogioHost,300)}
// se o host sumiu (saiu ou caiu), um dos que ficaram assume a sala em vez de ela fechar
function verificarHost(){if(!sala||!estado||host||!estado.host||jogadores[estado.host]||!jogadores[eu])return;
sala.child("estado/host").transaction(atual=>atual===estado.host?eu:atual)}
function ligar(){if(db)return true;if(!window.firebase||!firebaseConfig.databaseURL){aviso("Falta preencher o firebase-config.js.");return false}
firebase.initializeApp(firebaseConfig);db=firebase.database();db.ref(".info/serverTimeOffset").on("value",s=>ajuste=s.val()||0);
if(firebase.auth)firebase.auth().onAuthStateChanged(mudouUsuario);return true}
// perfil de verdade com login do Google: apelido, foto e histórico guardados em usuarios/<uid>
async function mudouUsuario(user){usuario=user;
if(!user){perfil=null;$("perfilFoto").hidden=$("fotoResumo").hidden=true;$("perfilNome").textContent=$("nomeResumo").textContent="Jogando como convidado";$("perfilStats").textContent="Entre com o Google para guardar apelido, foto e vitórias.";$("statsResumo").textContent="";$("entrarGoogle").hidden=false;$("sairConta").hidden=$("trocarFoto").hidden=$("salvarPerfil").hidden=$("apagarConta").hidden=true;return}
try{const ref=db.ref("usuarios/"+user.uid);perfil=(await ref.get()).val();
if(!perfil){perfil={apelido:"Jogador"+Math.floor(100+Math.random()*900),foto:"",partidas:0,vitorias:0};await ref.set(perfil);
let tentativa=perfil.apelido;while(!(await reservarApelido(tentativa)))tentativa=(perfil.apelido.slice(0,12)+Math.floor(100+Math.random()*900)).slice(0,16);
if(tentativa!==perfil.apelido){perfil.apelido=tentativa;await ref.child("apelido").set(tentativa)}}
else if(!(await reservarApelido(perfil.apelido)))avisoPerfil("Seu apelido já está em uso por outra conta. Escolha outro e toque em Salvar nome.")
if(perfil.apelido)$("apelido").value=$("perfilApelido").value=perfil.apelido;
$("perfilFoto").src=$("fotoResumo").src=fotoSegura(perfil.foto);$("perfilFoto").hidden=$("fotoResumo").hidden=!$("perfilFoto").src;
$("perfilNome").textContent=$("nomeResumo").textContent=perfil.apelido;$("perfilStats").textContent=$("statsResumo").textContent=perfil.partidas+" partidas · "+perfil.vitorias+" vitórias";
$("entrarGoogle").hidden=true;$("sairConta").hidden=$("trocarFoto").hidden=$("salvarPerfil").hidden=$("apagarConta").hidden=false}catch(e){avisoPerfil("Entrei na conta, mas não consegui carregar o perfil. Confira as regras do Firebase.")}}
// nome e foto do perfil são escolhidos pelo jogador, não vêm do Gmail
const fotoSegura=f=>typeof f==="string"&&(((f.startsWith("data:image/jpeg")||f.startsWith("data:image/png")||f.startsWith("data:image/webp"))&&f.length<200000)||/^https:\/\/([a-z0-9-]+\.)*googleusercontent\.com\//.test(f))?f:"";
// apelido de perfil é único, como um identificador: fica reservado em apelidos/<chave>
const chaveApelido=nome=>nome.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,"");
async function reservarApelido(nome){const chave=chaveApelido(nome);if(!chave||!usuario)return false;
const resultado=await db.ref("apelidos/"+chave).transaction(atual=>atual===null||atual===usuario.uid?usuario.uid:undefined);
if(!resultado.committed||resultado.snapshot.val()!==usuario.uid)return false;
const antiga=perfil&&chaveApelido(perfil.apelido||"");
if(antiga&&antiga!==chave)db.ref("apelidos/"+antiga).transaction(atual=>atual===usuario.uid?null:atual);
return true}
async function salvarNomePerfil(){if(!usuario||!perfil)return;const nome=$("perfilApelido").value.trim().slice(0,16);if(!nome)return avisoPerfil("Escreva um apelido.");
if(!(await reservarApelido(nome)))return avisoPerfil("Esse apelido já está em uso. Escolha outro.");
perfil.apelido=nome;await db.ref("usuarios/"+usuario.uid+"/apelido").set(nome);$("perfilNome").textContent=$("nomeResumo").textContent=nome;$("apelido").value=nome;avisoPerfil("Nome salvo no perfil.")}
function trocarFotoPerfil(arquivo){if(!usuario||!perfil||!arquivo)return;const img=new Image();
img.onload=async()=>{const lado=Math.min(img.width,img.height),canvas=document.createElement("canvas");canvas.width=canvas.height=192;
canvas.getContext("2d").drawImage(img,(img.width-lado)/2,(img.height-lado)/2,lado,lado,0,0,192,192);
const foto=canvas.toDataURL("image/jpeg",.75);perfil.foto=foto;await db.ref("usuarios/"+usuario.uid+"/foto").set(foto);
$("perfilFoto").src=$("fotoResumo").src=foto;$("perfilFoto").hidden=$("fotoResumo").hidden=false;avisoPerfil("Foto salva no perfil.");URL.revokeObjectURL(img.src)};
img.src=URL.createObjectURL(arquivo)}
// apagar a conta: some o perfil, libera o apelido e apaga o login (o Gmail da pessoa não é afetado)
async function apagarConta(){if(!usuario||!perfil)return;
if(prompt("Isso apaga seu perfil, sua foto, seu histórico e libera seu apelido. Não tem volta.\nDigite APAGAR para confirmar:")!=="APAGAR")return;
try{const uid=usuario.uid,chave=chaveApelido(perfil.apelido||"");
await usuario.reauthenticateWithPopup(new firebase.auth.GoogleAuthProvider());
if(sala&&eu)if(!estado||estado.fase!=="fim")await sala.child("voltas/"+eu).remove();await sala.child("jogadores/"+eu).remove();
esquecerSala();
if(chave)await db.ref("apelidos/"+chave).transaction(atual=>atual===uid?null:atual);
await db.ref("usuarios/"+uid).remove();
await usuario.delete()
avisoPerfil("Conta apagada. Você voltou a ser convidado.")}
catch(e){avisoPerfil("Não consegui apagar a conta ("+(e.code||e.message)+").")}}
async function entrarGoogle(){if(!ligar()||!firebase.auth)return avisoPerfil("Login indisponível agora.");
try{await firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider())}
catch(e){if(e.code==="auth/operation-not-allowed")avisoPerfil("O login com Google ainda não foi ligado no painel do Firebase.");
else if(e.code==="auth/unauthorized-domain")avisoPerfil("Este endereço ainda não foi autorizado no Firebase (Authentication → Settings → Authorized domains).");
else if(e.code==="auth/popup-blocked"||e.code==="auth/cancelled-popup-request")firebase.auth().signInWithRedirect(new firebase.auth.GoogleAuthProvider());
else if(e.code!=="auth/popup-closed-by-user")avisoPerfil("Não consegui entrar com o Google ("+(e.code||e.message)+").")}}
// cache do aparelho: lembra a última sala para voltar a ela
function guardarSala(cod){try{localStorage.setItem("ultima-sala",JSON.stringify({codigo:cod,quando:Date.now()}))}catch(e){}}
function esquecerSala(){try{localStorage.removeItem("ultima-sala")}catch(e){}}
function mostrarUltimaSala(){try{const u=JSON.parse(localStorage.getItem("ultima-sala")||"null");
if(u&&u.codigo){$("reentrarSala").hidden=false;$("reentrarSala").textContent="Voltar para a sala "+u.codigo;$("reentrarSala").onclick=()=>{$("codigo").value=u.codigo;entrar(false)}}}catch(e){}}
// fim da partida: cada um escolhe voltar para a sala ou sair; quando todos decidem, a sala reabre
let voltando=false,voltaAgendada=false;
async function reabrirSala(ids,voltas){const ficam=ids.filter(id=>voltas[id]===true);
if(!ficam.length){await sala.remove();return}
sala.child("elenco").remove();sala.child("feitos").remove();sala.child("fotos").remove();sala.child("digitando").remove();
for(const id of ids){if(ficam.includes(id))await sala.child("jogadores/"+id+"/pronto").set(false);else await sala.child("jogadores/"+id).remove()}
// grava direto no banco sem mexer no estado local: quem troca a tela é o listener, comparando fim -> lobby
await sala.child("estado").set({fase:"lobby",config,host:ficam.includes(eu)?eu:ficam[0]});
await sala.child("voltas").remove()}
// cada jogador manda a decisão na hora: voltar=true, sair=false; todos decidiram -> 3s e reabre; 30s sem decidir -> reabre só com quem quis voltar
async function verificarVoltas(){if(voltando||!sala||!estado||estado.fase!=="fim")return;voltando=true;
setTimeout(()=>voltando=false,5000);
try{const [snapJog,snapVoltas]=await Promise.all([sala.child("jogadores").get(),sala.child("voltas").get()]);
const atuais=snapJog.val()||{},voltas=snapVoltas.val()||{},ids=Object.keys(atuais);
if(!ids.includes(eu))return;
if(!estado.fimPrazo){if(host){estado.fimPrazo=agora()+30000;await salvaEstado()}return}
const todosDecidiram=ids.length&&ids.every(id=>id in voltas),prazoPassou=agora()>=estado.fimPrazo;
if(prazoPassou){voltaAgendada=false;await reabrirSala(ids,voltas)}
else if(todosDecidiram&&!voltaAgendada){voltaAgendada=true;setTimeout(async()=>{voltaAgendada=false;
if(estado&&estado.fase==="fim"){const [j,v]=await Promise.all([sala.child("jogadores").get(),sala.child("voltas").get()]);
await reabrirSala(Object.keys(j.val()||{}),v.val()||{})}},3000)}}catch(e){const aviso=$("fimAviso");if(aviso)aviso.textContent="Erro ao reabrir a sala: "+(e.code||e.message||e)}finally{voltando=false}}
setInterval(()=>{if(estado&&estado.fase==="fim"){verificarVoltas();
const falta=estado.fimPrazo?Math.max(0,Math.ceil((estado.fimPrazo-agora())/1000)):30;
const aviso=$("fimAviso");if(aviso&&!aviso.dataset.decidiu)aviso.textContent="Volte para a sala ou saia — a sala reabre em "+falta+"s."}},1000);
let entrando=false;
async function entrar(criar){if(entrando)return;entrando=true;$("criar").disabled=$("entrar").disabled=true;try{await entrarSala(criar)}finally{entrando=false;$("criar").disabled=$("entrar").disabled=false}}
async function entrarSala(criar){ligarAudio();const nome=$("apelido").value.trim().slice(0,16);if(!nome)return aviso("Escreva um apelido.");if(!ligar())return;
const alfabeto="ABCDEFGHJKLMNPQRSTUVWXYZ23456789",novoCod=()=>[...crypto.getRandomValues(new Uint8Array(5))].map(n=>alfabeto[n%alfabeto.length]).join("");
let cod=criar?novoCod():$("codigo").value.trim().toUpperCase();if(!/^[A-Z0-9]{5}$/.test(cod))return aviso("O código tem 5 letras ou números.");
try{
if(usuario&&perfil&&perfil.apelido!==nome){if(!(await reservarApelido(nome)))return aviso("Esse apelido já está em uso. Escolha outro.");
perfil.apelido=nome;await db.ref("usuarios/"+usuario.uid+"/apelido").set(nome);$("perfilNome").textContent=$("nomeResumo").textContent=nome;$("perfilApelido").value=nome}
else if(!usuario){const dono=(await db.ref("apelidos/"+chaveApelido(nome)).get()).val();
if(dono)return aviso("Esse apelido pertence a um perfil. Entre com o Google ou escolha outro.")}
sala=db.ref("salas/"+cod);const atual=(await sala.get()).val();
if(!criar&&atual&&!Object.keys(atual.jogadores||{}).length){await sala.remove();esquecerSala();return aviso("Sala não encontrada.")}
if(!criar&&(!atual||atual.estado.fase!=="lobby"))return aviso("Sala não encontrada ou já começou.");
if(!criar&&Object.keys(atual.jogadores||{}).length>=8)return aviso("Sala cheia.");
if(!criar&&Object.values(atual.jogadores||{}).some(j=>chaveApelido(j.nome||j)===chaveApelido(nome)))return aviso("Já tem alguém com esse apelido na sala.");
host=criar;let p=sala.child("jogadores").push();eu=p.key;
if(criar){config={tempo:cfg.turno||15,vidas:cfg.onvidas||3,modo:cfg.onmodo||"corrente",universos:ativas().map(o=>o.titulo)};
let tentativas=0;while(true){const r=await sala.transaction(atual=>(atual===null||!Object.keys(atual.jogadores||{}).length)?{estado:{fase:"lobby",config,host:eu}}:undefined);
if(r.committed)break;if(++tentativas>10)return aviso("Não consegui criar a sala. Tente de novo.");
cod=novoCod();sala=db.ref("salas/"+cod);p=sala.child("jogadores").push();eu=p.key}}
await p.set({nome,foto:fotoSegura(perfil&&perfil.foto),logado:!!usuario,pronto:false});p.onDisconnect().remove();
sala.child("jogadores").on("value",s=>{jogadores=s.val()||{};if(!Object.keys(jogadores).length&&estado){sala.remove();return}verificarHost();verificarVoltas();desenhar()});
sala.child("fotos").on("value",s=>{fotosSala=s.val()||{};desenhar()});
sala.child("digitando").on("value",s=>{const d=s.val();digitando=d&&estado&&d.id===estado.vez?String(d.texto||"").slice(0,30):"";desenharPecas()});
sala.child("estado").on("value",s=>{if(!s.exists()){alert("A sala foi fechada.");return sair()}const antes=estado;estado=s.val();if(estado.config)config={tempo:15,vidas:3,modo:"corrente",universos:[],...estado.config};
const eraHost=host;host=estado.host===eu;if(host&&!eraHost){ativarJuiz();verificarVoltas()}$("iniciar").hidden=!host;
if(host&&estado.fase==="lobby")$("salaCards").append($("cardUniversos"),$("cardImportar"));
const secao=estado.fase==="lobby"?"sala":"partida";if(!antes||antes.fase!==estado.fase||$(secao).hidden)tela(secao);
if(estado.fase==="jogo")partidaContada=false;
if(estado.fase==="fim"&&usuario&&perfil&&!partidaContada&&estado.ordem.includes(eu)){partidaContada=true;const ganhou=estado.vencedor===eu;
db.ref("usuarios/"+usuario.uid).transaction(p=>p?{...p,partidas:(p.partidas||0)+1,vitorias:(p.vitorias||0)+(ganhou?1:0)}:p)}
verificarHost();desenhar()});
if(host)ativarJuiz();
guardarSala(cod);sala.child("voltas").on("value",()=>verificarVoltas());$("cod").textContent=cod;$("iniciar").hidden=!host;if(host)$("salaCards").append($("cardUniversos"),$("cardImportar"))}catch(e){aviso("Não consegui conectar. Confira o Firebase e as regras.")}}
// as peças mostram, letra por letra, o que o jogador da vez está digitando (menos no Clássico)
function desenharPecas(){const caixa=$("pecas");if(!caixa)return;const texto=config.modo==="classico"?"":digitando.toUpperCase();
const letras=texto?[...texto]:[];caixa.classList.toggle("muitas",texto.length>15);
caixa.replaceChildren(...letras.map((l,i)=>{const s=document.createElement("span");s.className="peca"+(i===letras.length-1&&texto?" atual":"")+(l===" "?" espaco":"");s.textContent=l===" "?"":l;return s}))}
function desenhar(){if(!estado||typeof estado!=="object")return;
if(estado.fase!=="lobby"&&(!Array.isArray(estado.ordem)||!estado.vidas||!estado.nomes))return;
config.tempo=Math.min(60,Math.max(5,+config.tempo||15));config.vidas=Math.min(10,Math.max(1,+config.vidas||3));
const ids=estado.fase==="lobby"?Object.keys(jogadores):estado.ordem;
if(estado.fase==="lobby"){const convidados=ids.filter(id=>id!==estado.host),prontos=convidados.filter(id=>jogadores[id]&&jogadores[id].pronto).length;
$("lobby").replaceChildren(...ids.map(id=>{const li=document.createElement("li");li.textContent=String(jogadores[id].nome||jogadores[id]).slice(0,16)+(id===eu?" (você)":"")+(id===estado.host?" · host":jogadores[id].pronto?" · ✓ pronto":" · aguardando");return li}));
$("pronto").hidden=host;$("pronto").textContent=jogadores[eu]&&jogadores[eu].pronto?"Cancelar pronto":"Estou pronto";
$("iniciar").disabled=ids.length<2||(host&&!ativas().length)||prontos<convidados.length;
$("iniciar").textContent=convidados.length&&prontos<convidados.length?"Aguardando prontos ("+prontos+"/"+convidados.length+")":"Começar";$("onmodo").value=config.modo;$("onregra").textContent=regrasOnline[config.modo]||"";$("cfgtempo").value=config.tempo;$("cfgvidas").value=config.vidas;$("onmodo").disabled=$("cfgtempo").disabled=$("cfgvidas").disabled=!host;$("cfgdono").hidden=host;$("cardResumoUniversos").hidden=host;$("onuniversos").replaceChildren(...(Array.isArray(config.universos)&&config.universos.length?config.universos.slice(0,50):["Nenhum universo escolhido ainda"]).map(t=>{const li=document.createElement("li");li.textContent=t;return li}));return}
desenharPecas();
const atual=estado.vez||ids.find(id=>estado.vidas[id]>0);
// o jogador da vez fica no centro: anterior à esquerda, próximos à direita
let ordemTela=ids;
if(atual&&ids.length>=3){const i=ids.indexOf(atual);ordemTela=ids.map((_,j)=>ids[(i-1+j+ids.length)%ids.length])}
else if(atual&&ids.length===2)ordemTela=[null,atual,ids.find(id=>id!==atual)];
// guarda onde cada jogador estava, para animar o carrossel quando a vez passa
const antesPos={};document.querySelectorAll("#mesa li[data-id]").forEach(li=>antesPos[li.dataset.id]=li.getBoundingClientRect());
$("mesa").replaceChildren(...ordemTela.map(id=>{if(!id){const vazio=document.createElement("li");vazio.className="espacador";vazio.setAttribute("aria-hidden","true");return vazio}
const li=document.createElement("li");li.dataset.id=id;li.className=(atual===id?"vez":"")+(estado.vidas[id]?"":" fora");
// acima do último jogador, em miniaturas, o que ele digitou por último
const ultimo=document.createElement("div");ultimo.className="ultimo";
if(estado.ultimo&&estado.ultimo.id===id&&config.modo!=="classico")ultimo.replaceChildren(...[...String(estado.ultimo.texto||"").slice(0,30).toUpperCase()].map(l=>{const s=document.createElement("span");s.className="mini"+(l===" "?" espaco":"");s.textContent=l===" "?"":l;return s}));
const avatar=document.createElement("div");avatar.className="avatar";
const fotoJogador=fotoSegura(fotosSala[id]||(estado.fotos&&estado.fotos[id]));if(fotoJogador){avatar.classList.add("comFoto");const img=document.createElement("img");img.src=fotoJogador;img.alt="";avatar.append(img)}
const nome=document.createElement("span");nome.textContent=String(estado.nomes[id]||"Jogador").slice(0,16)+(id===eu?" (você)":"");
li.append(ultimo,avatar,nome);
if(id===atual){const coracoes=document.createElement("div");coracoes.className="coracoes";
coracoes.replaceChildren(...Array.from({length:config.vidas},(_,i)=>{const s=document.createElement("span");s.className=i<estado.vidas[id]?"cheio":"apagado";s.textContent="❤";return s}));
li.append(coracoes)}
else if(!estado.vidas[id]){const fora=document.createElement("small");fora.textContent="fora";li.append(fora)}
else{const reserva=document.createElement("div");reserva.className="coracoes reserva";reserva.textContent="❤";li.append(reserva)}
return li}));
document.querySelectorAll("#mesa li[data-id]").forEach(li=>{const antes=antesPos[li.dataset.id];if(!antes)return;const agoraPos=li.getBoundingClientRect();const dx=antes.left-agoraPos.left,dy=antes.top-agoraPos.top,escala=agoraPos.width?antes.width/agoraPos.width:1;
if(!dx&&!dy&&Math.abs(escala-1)<.01)return;li.style.transition="none";li.style.transform=`translate(${dx}px,${dy}px) scale(${escala})`;
requestAnimationFrame(()=>{li.style.transition="transform .45s ease";li.style.transform=""})});
const minha=estado.fase==="jogo"&&estado.vez===eu;$("palpite").disabled=!minha;if(minha)$("palpite").focus({preventScroll:true});
$("fimOnline").hidden=estado.fase!=="fim";if(estado.fase==="jogo"){$("voltarSala").disabled=false;$("fimAviso").textContent="";delete $("fimAviso").dataset.decidiu}
if(estado.fase==="fim"){const ordemRanking=[...estado.ordem].sort((a,b)=>((estado.vidas[b]>0)-(estado.vidas[a]>0))||((estado.pontos||{})[b]||0)-((estado.pontos||{})[a]||0)||estado.vidas[b]-estado.vidas[a]);
$("ranking").replaceChildren(...ordemRanking.map((id,i)=>{const li=document.createElement("li");li.textContent=(i+1)+"º "+estado.nomes[id]+(id===eu?" (você)":"")+" — "+((estado.pontos||{})[id]||0)+" acertos · "+Math.max(estado.vidas[id],0)+" vidas"+(id===estado.vencedor?" · venceu":"");return li}))}
$("pede").textContent=estado.fase==="fim"?"Fim de jogo!":config.modo==="morte"?"":estado.letra?"comece com: "+estado.letra.toUpperCase():"Qualquer nome";$("onmsg").textContent=String(estado.msg||"").slice(0,120)}
const salvaEstado=()=>sala.child("estado").set(estado);
function proximo(){digitando="";if(sala)sala.child("digitando").remove();const o=estado.ordem,vivos=o.filter(id=>estado.vidas[id]>0);
if(vivos.length<2){estado.fase="fim";estado.vez="";estado.vencedor=vivos[0]||"";estado.msg=(estado.nomes[vivos[0]]||"Ninguém")+" venceu!";estado.fimPrazo=agora()+30000;return}
let i=o.indexOf(estado.vez);do{i=(i+1)%o.length}while(!estado.vidas[o[i]]);estado.vez=o[i];estado.prazo=agora()+turnoMs();if(config.modo==="iniciais")sortearLetra();if(config.modo==="morte")estado.letra=""}
// sorteia entre letras que ainda têm pelo menos 3 personagens, sem repetir a anterior se der
function sortearLetra(){const n={};(lista||[]).forEach(c=>{if(!feitos.has(c))new Set(c.k.map(k=>k[0])).forEach(l=>{if(l>="a"&&l<="z")n[l]=(n[l]||0)+1})});let op=Object.keys(n).filter(l=>n[l]>=3&&l!==estado.letra);if(!op.length)op=Object.keys(n).filter(l=>l!==estado.letra);if(!op.length)op=Object.keys(n);estado.letra=op[Math.floor(Math.random()*op.length)]||""}
function iniciar(){ligarAudio();if(!preparar())return alert("Marque pelo menos um universo na sala.");
const ordem=Object.keys(jogadores);estado={fase:"jogo",config,host:eu,ordem,nomes:Object.fromEntries(ordem.map(i=>[i,jogadores[i].nome||jogadores[i]])),vidas:Object.fromEntries(ordem.map(i=>[i,config.vidas])),pontos:Object.fromEntries(ordem.map(i=>[i,0])),vez:ordem[0],letra:"",prazo:agora()+turnoMs(),msg:""};if(config.modo==="iniciais")sortearLetra();digitando="";sala.child("digitando").remove();sala.child("voltas").remove();sala.child("fotos").set(Object.fromEntries(ordem.map(i=>[i,jogadores[i].foto||""])));sala.child("elenco").set(lista);sala.child("feitos").set([]);salvaEstado();tela("partida");desenhar()}
function julgar({id,texto}){if(!host||!lista||!estado||estado.fase!=="jogo"||id!==estado.vez)return;const cru=letras(String(texto)),t=norm(String(texto));if(!t)return;estado.ultimo={id,texto:String(texto).slice(0,30)};const{c,rep}=achar(t);
if(!c){if(rep)estado.msg=rep.n+" já foi dito.";else if(config.modo==="morte"){estado.vidas[id]--;estado.msg="Não encontrei \""+String(texto).slice(0,40)+"\". "+estado.nomes[id]+" perdeu uma vida.";proximo()}else estado.msg="Não encontrei \""+String(texto).slice(0,40)+"\"."}
else{const usado=c.k.includes(t)?cru:letras(c.k.find(k=>quase(t,k))||c.n);
if(config.modo!=="morte"&&estado.letra&&usado[0]!==estado.letra)estado.msg="Precisa começar com "+estado.letra.toUpperCase()+".";
else{feitos.add(c);estado.pontos=estado.pontos||{};estado.pontos[id]=(estado.pontos[id]||0)+1;sala.child("feitos").set([...feitos].map(x=>x.n));if(config.modo==="corrente"){const l=usado.slice(-1);estado.letra=lista.some(x=>!feitos.has(x)&&x.k.some(k=>k[0]===l))?l:""}estado.msg=estado.nomes[id]+": "+c.n;proximo()}}
salvaEstado()}
function relogioHost(){if(!host||!estado||estado.fase!=="jogo"||agora()<estado.prazo)return;if(digitando)estado.ultimo={id:estado.vez,texto:digitando};estado.vidas[estado.vez]--;estado.msg="Tempo esgotado para "+estado.nomes[estado.vez]+".";proximo();salvaEstado()}
function saiu(id){if(!estado||estado.fase!=="jogo"||!estado.vidas[id])return;const vez=estado.vez===id;estado.vidas[id]=0;if(vez||estado.ordem.filter(i=>estado.vidas[i]>0).length<2)proximo();salvaEstado()}
// sair só tira você da sala: se era o host, outro jogador assume; a sala só some se ficar vazia
async function sair(){esquecerSala();try{if(sala&&eu){const outros=Object.keys(jogadores).filter(id=>id!==eu);
sala.child("jogadores/"+eu).onDisconnect().cancel();
if(!outros.length)await sala.remove();
else{if(host&&estado&&estado.fase==="jogo"&&estado.vidas[eu]){const vez=estado.vez===eu;estado.vidas[eu]=0;estado.msg=estado.nomes[eu]+" saiu da partida.";if(vez||estado.ordem.filter(i=>estado.vidas[i]>0).length<2)proximo();await salvaEstado()}
if(host)await sala.child("estado/host").set(outros[0]);
if(!estado||estado.fase!=="fim")await sala.child("voltas/"+eu).remove();await sala.child("jogadores/"+eu).remove()}}}catch(e){}
location.href=location.pathname}
// cor da barra por quartos do tempo: verde, depois amarelo, laranja e vermelho, mudando aos poucos
function corBarra(p){const paradas=[[100,[126,217,87]],[75,[126,217,87]],[50,[255,217,59]],[25,[255,138,42]],[0,[255,46,46]]];
for(let i=0;i<paradas.length-1;i++){const [p1,c1]=paradas[i],[p2,c2]=paradas[i+1];if(p<=p1&&p>=p2){const t=p1===p2?0:(p1-p)/(p1-p2);return `rgb(${c1.map((v,j)=>Math.round(v+(c2[j]-v)*t)).join(",")})`}}
return "rgb(255,46,46)"}
let ultimoTick=99;
setInterval(()=>{if(estado&&estado.fase==="jogo"){const falta=Math.max(0,estado.prazo-agora()),seg=Math.ceil(falta/1000);$("ontempo").textContent=seg+"s";const barra=$("barraTempo"),p=Math.min(100,falta/turnoMs()*100);barra.style.width=p+"%";barra.style.backgroundColor=corBarra(p);$("ontempo").style.color=p<=25?"#ff2e2e":"";
if(seg>10)ultimoTick=99;
// um único tick ao chegar nos 10s; tick-tack repetindo só nos últimos 5s
else if(seg>0&&seg!==ultimoTick){ultimoTick=seg;if(seg===10)som([990],"sine");else if(seg<=5)som([seg%2?880:620],"sine")}}
else{$("ontempo").textContent="";$("barraTempo").style.width="0%";ultimoTick=99}},250);
[["cfgtempo","tempo"],["cfgvidas","vidas"]].forEach(([id,chave])=>{const i=$(id);i.onchange=()=>{if(!host)return;const v=Math.round(+i.value);config[chave]=i.value=isNaN(v)?config[chave]:Math.min(+i.max,Math.max(+i.min,v));cfg.turno=config.tempo;cfg.onvidas=config.vidas;salvar();if(sala)sala.child("estado/config").set(config)}});
$("onmodo").onchange=()=>{if(!host)return;config.modo=$("onmodo").value;cfg.onmodo=config.modo;salvar();$("onregra").textContent=regrasOnline[config.modo]||"";if(sala)sala.child("estado/config").set(config)};
// o script.js avisa quando os universos marcados mudam ou um anime termina de importar
window.sincronizarSala=()=>{if(!host||!sala||!estado||estado.fase!=="lobby")return;config.universos=ativas().map(o=>o.titulo);sala.child("estado/config").set(config);desenhar()};
$("pronto").onclick=()=>{if(sala)sala.child("jogadores/"+eu+"/pronto").set(!(jogadores[eu]&&jogadores[eu].pronto))};
$("criar").onclick=()=>entrar(true);$("entrar").onclick=()=>entrar(false);$("iniciar").onclick=iniciar;
$("entrarGoogle").onclick=entrarGoogle;$("sairConta").onclick=()=>firebase.auth().signOut();
$("salvarPerfil").onclick=salvarNomePerfil;$("trocarFoto").onclick=()=>$("fotoArquivo").click();$("apagarConta").onclick=apagarConta;
$("fotoArquivo").onchange=e=>trocarFotoPerfil(e.target.files[0]);
$("voltarSala").onclick=async()=>{if(!sala)return;$("voltarSala").disabled=true;$("fimAviso").dataset.decidiu="1";$("fimAviso").textContent="Você volta para a sala. Aguardando os outros decidirem...";await sala.child("voltas/"+eu).set(true);verificarVoltas()};
$("sairFim").onclick=async()=>{if(sala&&eu)try{await sala.child("voltas/"+eu).set(false)}catch(e){}sair()};
mostrarUltimaSala();
ligar(); // já mostra o perfil se a pessoa entrou antes
// sem caixa visível: tocar na tela ou começar a digitar foca o campo escondido
$("partida").onclick=()=>{ligarAudio();if(estado&&estado.fase==="jogo"&&estado.vez===eu)$("palpite").focus({preventScroll:true})};
document.addEventListener("keydown",e=>{if(estado&&estado.fase==="jogo"&&estado.vez===eu&&document.activeElement!==$("palpite")&&e.key.length===1)$("palpite").focus({preventScroll:true})});
$("palpite").oninput=()=>{if(!sala||!estado||estado.vez!==eu||config.modo==="classico")return;if($("palpite").value.length>30)$("palpite").value=$("palpite").value.slice(0,30);digitando=$("palpite").value;desenharPecas();clearTimeout(digitandoTimer);digitandoTimer=setTimeout(()=>sala.child("digitando").set({id:eu,texto:digitando}),100)};
$("fp").onsubmit=e=>{e.preventDefault();const texto=$("palpite").value.trim();if(texto)sala.child("jogadas").push({id:eu,texto});$("palpite").value="";digitando="";desenharPecas();if(sala)sala.child("digitando").remove()};
document.querySelectorAll(".sair").forEach(b=>b.onclick=sair);
$("convite").onclick=()=>navigator.clipboard.writeText(location.origin+location.pathname+"?sala="+$("cod").textContent).then(()=>$("convite").textContent="Link copiado");
const q=new URLSearchParams(location.search).get("sala");if(q){$("codigo").value=q;tela("online")}
})();
