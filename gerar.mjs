// Gera catalogo.json com os 50 animes mais populares do AniList
import { writeFile } from "node:fs/promises";
const TOTAL = 50, MAX_PAGINAS = 12; // até 300 personagens por temporada
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(query, variables) {
  for (let i = 0; i < 5; i++) {
    await espera(2500);
    const r = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json", "User-Agent": "NameIt/1.0 (jogo de navegador; catalogo)" },
      body: JSON.stringify({ query, variables }),
    });
    if (r.ok) return (await r.json()).data;
    if (r.status !== 429 && r.status < 500) throw new Error(`AniList: ${r.status}`);
    await espera(61000);
  }
  throw new Error("AniList não respondeu");
}

async function elenco(id) {
  const todos = [];
  for (let page = 1, mais = true; mais && page <= MAX_PAGINAS; page++) {
    const c = (await api(`query($id:Int,$page:Int){Media(id:$id){characters(page:$page,perPage:25,sort:[ROLE,RELEVANCE,ID]){
      pageInfo{hasNextPage} edges{role node{id name{full alternative alternativeSpoiler} favourites}}}}}`, { id, page })).Media.characters;
    todos.push(...c.edges);
    mais = c.pageInfo.hasNextPage;
  }
  // tira narradores e figurantes que quase ninguém conhece
  return todos
    .filter((e) => !/narrator|unnamed/i.test(e.node.name.full) && !(e.role === "BACKGROUND" && e.node.favourites < 5))
    .map((e) => e.node);
}

const obras = [];
for (let page = 1; obras.length < TOTAL && page <= 6; page++) {
  const { media } = (await api(`query($page:Int){Page(page:$page,perPage:25){media(type:ANIME,sort:POPULARITY_DESC,isAdult:false){id title{romaji}}}}`, { page })).Page;
  for (const m of media) {
    const nomes = await elenco(m.id);
    // 5 ou mais personagens em comum: é outra temporada da mesma franquia
    let obra = obras.find((o) => nomes.filter((c) => o.mapa.has(c.id)).length >= 5);
    if (!obra) {
      if (obras.length >= TOTAL) continue;
      obra = { id: m.id, titulo: m.title.romaji, mapa: new Map() };
      obras.push(obra);
    }
    nomes.forEach((c) => obra.mapa.set(c.id, c));
    console.log(`${obras.length}/${TOTAL} ${m.title.romaji}`);
  }
}

const partes = (n) => [...new Set(n.split(" ").filter((p) => p.length > 1))];
const saida = obras.map(({ id, titulo, mapa }) => {
  const todos = [...mapa.values()].sort((a, b) => b.favourites - a.favourites);
  const qtd = {};
  todos.forEach((c) => partes(c.name.full).forEach((p) => (qtd[p] = (qtd[p] || 0) + 1)));
  return {
    id, titulo, catalogo: true,
    lista: todos.map((c, i) => {
      const w = partes(c.name.full);
      return {
        n: c.name.full,
        k: [...[...c.name.alternative, ...c.name.alternativeSpoiler].filter(Boolean), ...w.filter((p) => qtd[p] === 1), w.length === 2 ? `${w[1]} ${w[0]}` : ""].filter(Boolean),
        p: i < todos.length * 0.25 ? 1 : i < todos.length * 0.6 ? 3 : 5,
      };
    }),
  };
});
await writeFile("catalogo.json", JSON.stringify(saida));
console.log(`Pronto: ${saida.length} obras`);
