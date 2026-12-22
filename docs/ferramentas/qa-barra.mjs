/**
 * Matriz da barra contextual — o que cada página realmente mostra.
 *
 * Não lê `barra-contextual.ts`. Abre cada rota do sitemap em navegador real,
 * rola de 5% em 5% e registra em que ponto a barra aparece, qual frase ela
 * traz, qual rótulo o botão usa e que mensagem vai para o WhatsApp. O gatilho
 * da tabela é medido, não copiado da fonte — se a regra e o comportamento
 * divergirem, é o comportamento que aparece aqui.
 *
 * Reporta também os dois defeitos que a barra pode ter e ninguém vê olhando
 * uma página: frase repetida em páginas diferentes e página que devia estar
 * em silêncio e não está.
 *
 * A ESPERA DE 400ms POR PASSO NÃO É FOLGA. A barra entra com uma transição de
 * 300ms disparada por rAF. Uma versão anterior deste script esperava 60ms e
 * lia a barra no meio do caminho — reportou gatilho de 78% onde o real era
 * 30%, e "nunca apareceu" em dez páginas onde ela aparece. Medição rápida
 * demais mede o próprio atraso, não o comportamento.
 *
 * Uso: npm run build && npx next start -p 3000, depois node este-arquivo.
 */
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const BASE = 'http://localhost:3000';

const tipo = (r) => {
  if (r === '/') return 'Home';
  if (/^\/conhecimento\/.+/.test(r)) return 'Artigo';
  if (r === '/conhecimento/') return 'Hub editorial';
  if (/^\/epi-por-cidade\/.+-(ce|pi|rn)\/$/.test(r)) return 'Cidade';
  if (/^\/epi-por-cidade\/.+/.test(r)) return 'Estado';
  if (r === '/epi-por-cidade/') return 'Hub local';
  if (/^\/para-seu-trabalho\/.+/.test(r)) return 'Profissão';
  if (/^\/empresas\/[a-z-]+\/$/.test(r) && r !== '/empresas/como-atendemos/') return 'Setor';
  if (/^\/empresas\//.test(r)) return 'Institucional B2B';
  if (/^\/calcados\/.+/.test(r)) return 'Categoria produto';
  if (/^\/protecao\/.+/.test(r)) return 'Categoria proteção';
  if (/^\/marcas\/.+/.test(r)) return 'Marca';
  if (/^\/a-tower\//.test(r)) return 'Institucional';
  return 'Hub';
};

const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const p0 = await b.newPage();
await p0.goto(BASE + '/sitemap.xml', { waitUntil: 'domcontentloaded' });
const rotas = [...(await p0.content()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]).pathname);
await p0.close();

const p = await b.newPage();
await p.setViewportSize({ width: 1280, height: 860 });
const linhas = [];

for (const rota of rotas) {
  await p.goto(BASE + rota, { waitUntil: 'domcontentloaded' });
  const barra = p.locator('[aria-label="Atendimento rápido"]');
  if (await barra.count() === 0) { linhas.push({ rota, tipo: tipo(rota), silencio: true }); continue; }

  // Antes de rolar, a barra tem de estar fora da tela.
  const antes = await barra.evaluate(el => el.getBoundingClientRect().top < window.innerHeight - 4);
  let gatilho = null;
  for (let passo = 0; passo <= 20; passo++) {
    const alvo = passo / 20;
    await p.evaluate(f => {
      const rolavel = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo(0, Math.round(rolavel * f));
    }, alvo);
    await p.waitForTimeout(400);
    const dentro = await barra.evaluate(el => el.getBoundingClientRect().top < window.innerHeight - 4);
    if (dentro) { gatilho = alvo; break; }
  }

  const chamada = (await barra.locator('p').first().innerText()).trim();
  const link = barra.locator('a[href*="wa.me"]').first();
  const href = await link.getAttribute('href');
  // Sem o texto só para leitor de tela: desde 28/11 o link termina em
  // "(abre em nova aba)" sr-only, e a última linha do innerText virou isso
  // (falso positivo da QA de 04/12). Desde 10/12, a partir de 640 px, o texto
  // é "(WhatsApp, abre em nova aba)" e a coluna "Botão" mostrava isso nas 121
  // rotas com barra (QA de 13/12).
  const rotulo = (await link.innerText()).replace(/\((WhatsApp, )?abre em nova aba\)/g, '').trim().split('\n').map((s) => s.trim()).filter(Boolean).pop();
  const msg = decodeURIComponent((href.split('text=')[1] || '')).replace(/\s+/g, ' ');
  linhas.push({ rota, tipo: tipo(rota), chamada, rotulo, msg, gatilho, apareceuAntes: antes });
}
// Navegação por link com a barra da página anterior à vista: a barra da
// página nova não pode aparecer no topo dela (QA de 22/12 — aparecia inteira
// e descia, e a impressão era contada sem rolagem).
const herdadas = [];
for (const [de, para] of [['/', '/protecao/maos/'], ['/a-tower/helano/', '/calcados/seguranca/']]) {
  await p.goto(BASE + de, { waitUntil: 'networkidle' });
  await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await p.waitForTimeout(1200);
  const ok = await p.evaluate(async (alvo) => {
    const a = document.querySelector(`a[href="${alvo}"]`);
    if (!a) return 'sem link';
    a.click();
    const fim = performance.now() + 1500;
    let vista = 0;
    while (performance.now() < fim) {
      await new Promise((r) => requestAnimationFrame(r));
      const el = document.querySelector('[aria-label="Atendimento rápido"]');
      if (location.pathname === alvo && window.scrollY === 0 && el && el.getBoundingClientRect().top < window.innerHeight - 4) vista++;
    }
    return vista;
  }, para);
  if (ok !== 0) herdadas.push(`${de} → ${para}: ${ok === 'sem link' ? 'link não encontrado' : ok + ' quadros com a barra no topo'}`);
}
await b.close();

const ativas = linhas.filter(l => !l.silencio);
console.log('ROTAS: ' + linhas.length + '  |  COM BARRA: ' + ativas.length + '  |  EM SILÊNCIO: ' + (linhas.length - ativas.length));
console.log('\nSILÊNCIO: ' + linhas.filter(l => l.silencio).map(l => l.rota).join(' '));

const cedo = ativas.filter(l => l.apareceuAntes);
console.log('\nAPARECEU SEM ROLAGEM (defeito): ' + (cedo.length ? cedo.map(l => l.rota).join(' ') : 'nenhuma'));
const nunca = ativas.filter(l => l.gatilho === null);
console.log('NUNCA APARECEU (defeito): ' + (nunca.length ? nunca.map(l => l.rota).join(' ') : 'nenhuma'));

console.log('BARRA HERDADA NA NAVEGAÇÃO (defeito): ' + (herdadas.length ? herdadas.join(' | ') : 'nenhuma'));
// A frase acompanha a mensagem: mensagem só de calçado não leva frase de
// "EPI" (a regra de 16/12 nunca pegou as profissões; QA de 22/12).
const epiSoCalcado = ativas.filter(l => /\bEPI\b/.test(l.chamada) && /calçado/i.test(l.msg) && !/\bEPI\b/.test(l.msg));
console.log('FRASE EM "EPI" COM MENSAGEM SÓ DE CALÇADO (defeito): ' + (epiSoCalcado.length ? epiSoCalcado.map(l => l.rota).join(' ') : 'nenhuma'));
if (cedo.length || nunca.length || herdadas.length || epiSoCalcado.length) process.exitCode = 1;

const frases = new Map();
for (const l of ativas) frases.set(l.chamada, [...(frases.get(l.chamada) || []), l.rota]);
console.log('FRASES DISTINTAS: ' + frases.size + ' em ' + ativas.length + ' páginas');
const repetidas = [...frases].filter(([, r]) => r.length > 1);
console.log('REPETIDAS: ' + (repetidas.length ? repetidas.map(([f, r]) => `\n  "${f}" → ${r.join(' ')}`).join('') : 'nenhuma'));

const msgs = new Set(ativas.map(l => l.msg));
console.log('MENSAGENS DE WHATSAPP DISTINTAS: ' + msgs.size);

console.log('\n| URL | Tipo | Frase | Botão | Gatilho medido | Mensagem do WhatsApp |');
console.log('| --- | --- | --- | --- | --- | --- |');
for (const l of linhas) {
  if (l.silencio) { console.log(`| ${l.rota} | ${l.tipo} | — sem barra — | — | — | — |`); continue; }
  console.log(`| ${l.rota} | ${l.tipo} | ${l.chamada} | ${l.rotulo} | ${Math.round(l.gatilho * 100)}% | ${l.msg} |`);
}
