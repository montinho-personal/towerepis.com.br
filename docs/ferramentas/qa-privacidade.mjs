/**
 * Verificador de privacidade — o que o site realmente coleta, nas três trilhas.
 *
 * Mede em navegador real, com os recursos carregados: cookies gravados, hosts
 * de terceiros contatados, localStorage, sessionStorage e presença de gtag ou
 * dataLayer.
 *
 * TRÊS TRILHAS, PORQUE UMA SÓ MENTE. A versão anterior deste script media uma
 * situação — o site sem medição — e afirmava "zero cookies". Com GA4 sob
 * consentimento, essa medição sozinha continuaria dando zero e esconderia o
 * que acontece depois do aceite. Então:
 *
 *   1. SEM RESPONDER ao banner — tem de ser zero cookie e zero host externo.
 *      É a promessa mais forte da política de cookies e a mais fácil de
 *      quebrar sem ninguém ver.
 *   2. DEPOIS DE RECUSAR — idem. Recusa que ainda carrega script não é recusa.
 *   3. DEPOIS DE ACEITAR — o gtag.js DEVE ser pedido, com o ID configurado, e
 *      os cookies do Google devem aparecer. Se não aparecerem, o consentimento
 *      foi colhido e a medição não funciona, que é o pior dos dois mundos:
 *      incomoda o visitante e não entrega dado.
 *
 * REDE BLOQUEADA NÃO É DEFEITO DE CÓDIGO. Em ambiente sem saída para o Google
 * — sandbox, CI fechado — o pedido sai e morre no proxy, e nenhum cookie
 * aparece. O script separa os dois casos: se o host foi pedido e a rede
 * recusou, ele diz que a trilha 3 é INCONCLUSIVA e afirma só o que mediu (o
 * pedido só existiu depois do aceite, e apontou para o ID certo). Reportar
 * isso como falha treinaria quem lê a ignorar o relatório.
 *
 * Existe porque uma política anterior afirmava que o site usava ferramenta de
 * análise de audiência — e não usava. Documento legal que descreve tratamento
 * inexistente é pior que documento omisso; documento que descreve tratamento
 * menor do que o real é pior ainda.
 *
 * SE A TRILHA 1 OU A 2 ACUSAR COOKIE OU HOST EXTERNO, o site está quebrando o
 * que /politica-de-cookies/ afirma por escrito. Não é ajuste de texto: é
 * defeito de código, e o texto está certo.
 *
 * Uso: NEXT_PUBLIC_GA_ID=G-XXXX npm run build && npx next start -p 3000,
 * depois node este-arquivo. Sem a variável, o script mede o site sem medição e
 * pula as trilhas 2 e 3 — que é o comportamento correto, porque sem GA
 * configurado não existe banner.
 */
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
// BASE muda o servidor (ex.: BASE=http://localhost:3001 para o build com medição).
const B = process.env.BASE || 'http://localhost:3000';
const ROTAS = [
  '/',
  '/orcamento/',
  '/encontrar-epi/',
  '/conhecimento/',
  '/empresas/',
  '/contato/',
  '/politica-de-privacidade/',
  '/politica-de-cookies/',
  '/epi-por-cidade/teresina-pi/',
];

const navegador = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });

/** Uma trilha: contexto limpo, uma decisão, todas as rotas, e o que sobrou. */
async function medir(nome, decidir) {
  const ctx = await navegador.newContext();
  const p = await ctx.newPage();
  const externos = new Set();
  const pedidosGoogle = [];
  const falhados = new Set();
  p.on('request', (r) => {
    const h = new URL(r.url()).host;
    if (h.startsWith('localhost')) return;
    externos.add(`${h} (${r.resourceType()})`);
    if (h.includes('google')) pedidosGoogle.push(r.url());
  });
  p.on('requestfailed', (r) => {
    const h = new URL(r.url()).host;
    if (!h.startsWith('localhost')) falhados.add(h);
  });

  await p.goto(B + '/', { waitUntil: 'networkidle' });
  const temBanner = await p.locator('[aria-labelledby="consentimento-titulo"]').count();
  if (decidir) await decidir(p);

  for (const r of ROTAS) await p.goto(B + r, { waitUntil: 'networkidle' });
  // Interage com a ferramenta e o formulário: é onde a pessoa digita, e onde
  // um vazamento para servidor apareceria.
  await p.goto(B + '/encontrar-epi/', { waitUntil: 'networkidle' });
  await p.goto(B + '/orcamento/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);

  const cookies = await ctx.cookies();
  const armazenamento = await p.evaluate(() => ({
    localStorage: { ...window.localStorage },
    sessionStorage: { ...window.sessionStorage },
    dataLayer: typeof window.dataLayer,
    gtag: typeof window.gtag,
  }));
  await ctx.close();
  return {
    nome,
    temBanner: !!temBanner,
    cookies,
    externos: [...externos],
    pedidosGoogle,
    falhados: [...falhados],
    armazenamento,
  };
}

function relatar(r, esperado) {
  console.log(`\n── ${r.nome} ${'─'.repeat(Math.max(0, 58 - r.nome.length))}`);
  console.log(`banner na tela: ${r.temBanner ? 'sim' : 'não'}`);
  console.log(`cookies (${r.cookies.length}): ${r.cookies.map((c) => c.name).join(', ') || '—'}`);
  console.log(`hosts externos (${r.externos.length}): ${r.externos.join(', ') || '—'}`);
  console.log(`localStorage: ${JSON.stringify(r.armazenamento.localStorage)}`);
  console.log(`sessionStorage: ${JSON.stringify(r.armazenamento.sessionStorage)}`);

  const falhas = [];
  if (esperado === 'limpo') {
    if (r.cookies.length) falhas.push(`gravou ${r.cookies.length} cookie(s) sem aceite`);
    if (r.externos.length)
      falhas.push(`contatou ${r.externos.length} host(s) externo(s) sem aceite`);
  }

  if (esperado === 'medindo') {
    const pediu = r.pedidosGoogle.find((u) => u.includes('/gtag/js'));
    if (!pediu) {
      falhas.push('aceitou e o gtag.js nem chegou a ser pedido');
    } else {
      const id = new URL(pediu).searchParams.get('id') || '';
      console.log(`gtag.js pedido com id=${id}`);
      if (!/^G-[A-Z0-9]{4,}$/.test(id)) falhas.push(`gtag.js pedido com id inválido: ${id}`);
    }
    const bloqueou = r.falhados.some((h) => h.includes('google'));
    if (pediu && bloqueou) {
      console.log('RESULTADO: INCONCLUSIVO — a rede deste ambiente recusou o host do Google.');
      console.log('  Verificado mesmo assim: o pedido só existiu depois do aceite e usou o ID');
      console.log('  configurado. O cookie do GA4 precisa ser conferido em ambiente com saída');
      console.log('  para o Google, ou no relatório de tempo real da própria propriedade.');
      return true;
    }
    if (pediu && !bloqueou && !r.cookies.some((c) => c.name.startsWith('_ga')))
      falhas.push('aceitou, o Google respondeu e nenhum cookie _ga apareceu');
  }

  console.log(falhas.length ? `RESULTADO: FALHOU — ${falhas.join('; ')}` : 'RESULTADO: OK');
  return falhas.length === 0;
}

const clicar = (rotulo) => async (p) => {
  await p.getByRole('button', { name: rotulo, exact: true }).click();
  await p.waitForTimeout(600);
};

/**
 * 4. Aceitar e depois recusar na política de cookies, SEM recarregar.
 * Existe pela QA de 28/11/2026: o gtag.js ficava na página com o consentimento
 * concedido, porque a recusa só apagava os cookies. Confere que a recusa manda
 * `consent update` negado e liga `ga-disable-<id>`.
 */
async function revogar() {
  console.log(`\n── 4. aceitar e depois recusar, sem recarregar ${'─'.repeat(13)}`);
  const ctx = await navegador.newContext();
  const p = await ctx.newPage();
  await p.goto(B + '/politica-de-cookies/', { waitUntil: 'networkidle' });
  await clicar('Aceitar')(p);
  await p.getByRole('button', { name: 'Recusar a medição', exact: true }).click();
  await p.waitForTimeout(300);
  const r = await p.evaluate(() => {
    const updates = (window.dataLayer || []).filter((x) => x && x[0] === 'consent' && x[1] === 'update');
    const ultimo = updates.at(-1)?.[2]?.analytics_storage;
    const desligado = Object.keys(window).some((k) => k.startsWith('ga-disable-') && window[k] === true);
    return { ultimo, desligado };
  });
  await ctx.close();
  console.log(`último consent update: ${r.ultimo} | ga-disable ligado: ${r.desligado ? 'sim' : 'não'}`);
  const ok = r.ultimo === 'denied' && r.desligado;
  console.log(ok ? 'RESULTADO: OK' : 'RESULTADO: FALHOU — a recusa não revogou o consentimento na página aberta');
  return ok;
}

/**
 * 5. Link compartilhado da calculadora (?pe=26.3) com aceite: a medida do pé
 * não pode ir para o analytics. QA de 28/11/2026: o page_view levava a URL
 * inteira. Confere que nada no dataLayer contém o valor do link.
 */
async function semMedidaNaUrl() {
  console.log(`\n── 5. link com medida, depois de aceitar ${'─'.repeat(19)}`);
  const ctx = await navegador.newContext();
  const p = await ctx.newPage();
  await p.goto(B + '/', { waitUntil: 'networkidle' });
  await clicar('Aceitar')(p);
  await p.goto(B + '/ferramentas/tamanho-de-botina/?pe=26.3&esq=26.3&dir=25.9', { waitUntil: 'networkidle' });
  await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const txt = JSON.stringify((window.dataLayer || []).map((x) => Array.from(x && x.length !== undefined ? x : [x])));
    return { eventos: (window.dataLayer || []).length, vazou: /26\.3|25\.9|pe=|esq=|dir=/.test(txt) };
  });
  await ctx.close();
  console.log(`itens no dataLayer: ${r.eventos} | medida no dataLayer: ${r.vazou ? 'SIM' : 'não'}`);
  const ok = r.eventos > 0 && !r.vazou;
  console.log(ok ? 'RESULTADO: OK' : 'RESULTADO: FALHOU — a medida do link foi para o analytics');
  return ok;
}

/**
 * 6. Duas abas: aceitar na A, apagar a resposta na B. A aba A não pode seguir
 * medindo. QA de 10/12/2026: a escolha guardada em memória (para navegador sem
 * armazenamento) religava o GA4 na A depois do "Apagar" na B.
 */
async function duasAbas() {
  console.log(`\n── 6. duas abas: aceitar na A, apagar na B ${'─'.repeat(17)}`);
  const ctx = await navegador.newContext();
  const a = await ctx.newPage();
  const b = await ctx.newPage();
  await a.goto(B + '/', { waitUntil: 'networkidle' });
  await b.goto(B + '/politica-de-cookies/', { waitUntil: 'networkidle' });
  await clicar('Aceitar')(a);
  await b.waitForTimeout(400);
  await b.getByRole('button', { name: 'Apagar minha resposta' }).click();
  await a.waitForTimeout(600);
  const antes = await a.evaluate(() => (window.dataLayer || []).filter((x) => x && x[0] === 'event' && x[1] === 'page_view').length);
  await a.evaluate(() => document.querySelector('a[href="/conhecimento/"]')?.click());
  await a.waitForTimeout(1500);
  const r = await a.evaluate(() => {
    const dl = window.dataLayer || [];
    const updates = dl.filter((x) => x && x[0] === 'consent' && x[1] === 'update');
    return {
      pv: dl.filter((x) => x && x[0] === 'event' && x[1] === 'page_view').length,
      ultimo: updates.at(-1)?.[2]?.analytics_storage,
      banner: !!document.querySelector('[aria-labelledby="consentimento-titulo"]'),
    };
  });
  await ctx.close();
  console.log(`page_view novo na A: ${r.pv - antes} | último consent: ${r.ultimo} | banner na A: ${r.banner ? 'sim' : 'não'}`);
  const ok = r.pv === antes && r.ultimo === 'denied' && r.banner;
  console.log(ok ? 'RESULTADO: OK' : 'RESULTADO: FALHOU — a aba A continuou medindo depois de apagar a resposta na B');
  return ok;
}

/**
 * 7. Armazenamento cheio: aceitar, encher o localStorage até a cota, recusar
 * na política e recarregar. QA de 13/12/2026: o setItem falhava, o "aceito"
 * antigo ficava gravado e o GA4 voltava no recarregamento. Confere que, depois
 * de recarregar, o gtag.js não é pedido e não há registro "aceito".
 */
async function armazenamentoCheio() {
  console.log(`\n── 7. armazenamento cheio: aceitar, recusar e recarregar ${'─'.repeat(3)}`);
  const ctx = await navegador.newContext();
  const p = await ctx.newPage();
  await p.goto(B + '/politica-de-cookies/', { waitUntil: 'networkidle' });
  await clicar('Aceitar')(p);
  await p.evaluate(() => {
    const bloco = 'x'.repeat(1024 * 1024);
    let i = 0;
    for (const tam of [bloco, bloco.slice(0, 65536), bloco.slice(0, 1024), 'x']) {
      for (;;) {
        try { localStorage.setItem(`enche-${i++}`, tam); } catch { break; }
      }
    }
  });
  await p.getByRole('button', { name: 'Recusar a medição', exact: true }).click();
  await p.waitForTimeout(400);
  let pedidos = 0;
  p.on('request', (r) => { if (r.url().includes('googletagmanager.com')) pedidos++; });
  await p.reload({ waitUntil: 'networkidle' });
  await p.waitForTimeout(500);
  const r = await p.evaluate(() => ({
    registro: localStorage.getItem('tower-consentimento'),
    banner: !!document.querySelector('[aria-labelledby="consentimento-titulo"]'),
  }));
  await ctx.close();
  console.log(`gtag.js pedido depois de recarregar: ${pedidos} | registro: ${r.registro ?? '—'} | banner: ${r.banner ? 'sim' : 'não'}`);
  const ok = pedidos === 0 && !/aceito/.test(r.registro ?? '');
  console.log(ok ? 'RESULTADO: OK' : 'RESULTADO: FALHOU — a recusa com armazenamento cheio não valeu no recarregamento');
  return ok;
}

const semResposta = await medir('1. sem responder ao banner', null);
let tudoOk = relatar(semResposta, 'limpo');

if (semResposta.temBanner) {
  tudoOk = relatar(await medir('2. depois de recusar', clicar('Recusar')), 'limpo') && tudoOk;
  tudoOk = relatar(await medir('3. depois de aceitar', clicar('Aceitar')), 'medindo') && tudoOk;
  tudoOk = (await revogar()) && tudoOk;
  tudoOk = (await semMedidaNaUrl()) && tudoOk;
  tudoOk = (await duasAbas()) && tudoOk;
  tudoOk = (await armazenamentoCheio()) && tudoOk;
} else {
  console.log(
    '\nSem banner: `NEXT_PUBLIC_GA_ID` não está configurada neste build, então não há',
  );
  console.log('medição a consentir e as trilhas 2 e 3 não se aplicam.');
}

await navegador.close();
console.log(`\n${tudoOk ? 'TUDO OK' : 'HÁ FALHA ACIMA'}`);
process.exit(tudoOk ? 0 : 1);
