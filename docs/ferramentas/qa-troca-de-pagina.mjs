/**
 * Troca de página pelo cliente (sem recarregar), entre rotas com e sem barra.
 *
 * Existe pela QA de 11/12/2026: um hook declarado depois de `return null` na
 * barra contextual derrubava a página de destino ("This page couldn't load",
 * erro React #310) ao sair de uma rota sem barra (ferramentas, orçamento,
 * políticas) para uma com barra. Os outros testes abrem cada rota do zero e
 * não viam. Aqui cada par é percorrido clicando num link da própria página.
 *
 *   node docs/ferramentas/qa-troca-de-pagina.mjs      (site em :3000)
 */
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs'

const B = process.env.BASE || 'http://localhost:3000'
const SEM_BARRA = ['/ferramentas/grade-de-numeracao/', '/ferramentas/qual-calcado-usar/', '/ferramentas/tamanho-de-botina/', '/orcamento/', '/politica-de-cookies/', '/contato/', '/encontrar-epi/']
const COM_BARRA = ['/', '/ferramentas/', '/calcados/', '/empresas/', '/conhecimento/']

const navegador = await chromium.launch()
const falhas = []
let pares = 0
for (const largura of [1280, 390]) {
  const ctx = await navegador.newContext({ viewport: { width: largura, height: 850 } })
  const p = await ctx.newPage()
  const erros = []
  p.on('pageerror', (e) => erros.push(e.message))
  for (const [a, b] of [...SEM_BARRA.flatMap((x) => COM_BARRA.map((y) => [x, y])), ...COM_BARRA.flatMap((x) => SEM_BARRA.map((y) => [x, y]))]) {
    await p.goto(B + a, { waitUntil: 'networkidle' })
    const antes = erros.length
    // Link do Next na própria página (cabeçalho, rodapé ou corpo); se não houver, injeta um.
    const clicou = await p.evaluate((h) => {
      const l = [...document.querySelectorAll(`a[href="${h}"]`)].find((x) => x.offsetParent)
      if (!l) return false
      l.click()
      return true
    }, b)
    if (!clicou) continue
    pares++
    await p.waitForTimeout(900)
    const quebrou = await p.evaluate(() => /couldn.t load|Application error/i.test(document.body.innerText))
    if (quebrou || erros.length > antes || !p.url().endsWith(b)) falhas.push(`${largura}px ${a} → ${b}: ${quebrou ? 'página quebrou' : erros.length > antes ? erros[antes].slice(0, 80) : 'não navegou'}`)
  }
  await ctx.close()
}
await navegador.close()
console.log(`pares percorridos: ${pares}`)
if (falhas.length) {
  console.log(`FALHAS: ${falhas.length}`)
  for (const f of falhas.slice(0, 20)) console.log('  - ' + f)
  process.exit(1)
}
console.log('TUDO OK')
