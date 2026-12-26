/**
 * Calculadora de grade de numeração da equipe — a lógica, sem nada de tela.
 *
 * A grade responde uma pergunta só: "que números comprar, e quantos de cada".
 * Reposição ao longo do ano e estoque mínimo são outras perguntas, e ficam
 * fora daqui de propósito.
 *
 * AS QUATRO CONTAS, NESTA ORDEM:
 *
 *   1. pessoas por número — digitadas direto, ou somadas de uma lista;
 *   2. pares-base = pessoas × pares por pessoa, número a número;
 *   3. reserva — nenhuma, percentual ou número a número, sempre em PARES e
 *      sempre escolhida por quem compra. A ferramenta não recomenda
 *      percentual: não há referência técnica que sustente um;
 *   4. pedido = pares-base + reserva.
 *
 * RESERVA PERCENTUAL. O percentual se aplica sobre os pares-base (não sobre
 * as pessoas), e o total é arredondado para cima: 5% de 74 pares são 3,7, e
 * não existe 0,7 par. Depois, o total é distribuído proporcionalmente aos
 * pares-base de cada número pelo método dos maiores restos — cada número
 * recebe a parte inteira da sua cota, e os pares que sobram vão para os
 * números com a maior fração. Na prática, a reserva se concentra onde a
 * equipe se concentra e as pontas ficam com zero, que é o que o artigo de
 * grade da Tower já recomendava em texto.
 *
 * PENDENTES. Quem ainda não sabe o número não entra no pedido e não é
 * "compensado" pela reserva. Aparece separado, com a contagem, até ser
 * resolvido.
 *
 * PRIVACIDADE. Nome, apelido ou matrícula existem só na tela, para quem
 * monta a lista conferir. Não vão para a mensagem, para o CSV, para o
 * analytics nem para o que fica salvo no navegador.
 *
 * ARQUITETURA PARA DEPOIS. `Estado` é JSON puro e versionado: é o mesmo
 * objeto que um dia pode ser salvo no servidor, duplicado, comparado entre
 * meses, ou montado por uma coleta com link e QR code, em que cada pessoa
 * preenche a própria linha. Nada disso existe nesta versão.
 *
 * Verificador: docs/ferramentas/qa-grade-equipe-logica.mjs.
 */

import { NUMERACOES } from '@/content/cotacao'
import { NOME_FAMILIA, ehFamilia, type FamiliaOrigem } from '@/lib/tamanho-calcado'

/* ------------------------------------------------------------ numeração */

/** A faixa do orçamento do site, e a única fonte dela. */
export const NUMEROS: number[] = NUMERACOES.map(Number)
export const NUMERO_MIN = Math.min(...NUMEROS)
export const NUMERO_MAX = Math.max(...NUMEROS)

/** Acima disso num número só, a tela pede conferência (não bloqueia). */
export const LIMITE_ALERTA_POR_NUMERO = 1000
/** Acima disso o valor é recusado: é digitação errada. */
export const LIMITE_POR_NUMERO = 20000
export const PARES_POR_PESSOA_MAX = 10
export const RESERVA_PCT_MAX = 50

/* ---------------------------------------------------------------- estado */

export type Pessoa = {
  id: string
  /** Opcional. Só na tela; nunca sai do navegador nem fica salvo. */
  nome?: string
  /** null = numeração pendente. */
  numero: number | null
  /** Setor ou grupo, opcional: "Produção", "Cozinha", "Forma feminina". */
  grupo?: string
}

export type Reserva =
  | { tipo: 'nenhuma' }
  | { tipo: 'percentual'; pct: number }
  | { tipo: 'numeracao'; porNumero: Record<string, number> }

export type SabeModelo = 'sim' | 'nao' | 'avaliando'

export type Estado = {
  versao: 1
  modo: 'grade' | 'lista'
  /** Modo grade: pessoas por número. */
  contagem: Record<string, number>
  /** Modo grade: pessoas sem número definido. */
  pendentes: number
  /** Modo lista: uma linha por pessoa. */
  pessoas: Pessoa[]
  /** Opcional, só para conferir contra a soma. */
  equipeInformada?: number
  paresPorPessoa: number
  reserva: Reserva
  modelo?: { sabe: SabeModelo; nome?: string }
  /** Família vinda do teste "Qual calçado", quando a pessoa chega por ele. */
  calcado?: string
}

export const ESTADO_INICIAL: Estado = {
  versao: 1,
  modo: 'grade',
  contagem: {},
  pendentes: 0,
  pessoas: [],
  paresPorPessoa: 1,
  reserva: { tipo: 'nenhuma' },
}

/* ------------------------------------------------------------- entradas */

/** Inteiro não negativo a partir do que foi digitado; null se inválido. */
export function lerQuantidade(texto: string, max = LIMITE_POR_NUMERO): number | null {
  const t = texto.trim()
  if (t === '') return 0
  if (!/^\d+$/.test(t)) return null
  const n = Number(t)
  return n <= max ? n : null
}

/* ----------------------------------------------------------- consolidar */

export type Consolidado = {
  /** Pessoas por número, só números com alguém. */
  porNumero: Map<number, number>
  pendentes: number
  confirmados: number
  /** Modo lista, quando há grupo: grupo → número → pessoas. */
  grupos: Map<string, Map<number, number>>
  /** Pendentes por grupo, para a grade por setor não esconder ninguém. */
  pendentesPorGrupo: Map<string, number>
}

const SEM_GRUPO = 'Sem grupo'

export function consolidar(e: Estado): Consolidado {
  const porNumero = new Map<number, number>()
  const grupos = new Map<string, Map<number, number>>()
  const pendentesPorGrupo = new Map<string, number>()
  let pendentes = 0

  if (e.modo === 'grade') {
    for (const n of NUMEROS) {
      const q = e.contagem[String(n)] ?? 0
      if (q > 0) porNumero.set(n, q)
    }
    pendentes = e.pendentes
  } else {
    const temGrupo = e.pessoas.some((p) => p.grupo?.trim())
    for (const p of e.pessoas) {
      const g = p.grupo?.trim() || SEM_GRUPO
      if (p.numero === null) {
        pendentes++
        if (temGrupo) pendentesPorGrupo.set(g, (pendentesPorGrupo.get(g) ?? 0) + 1)
        continue
      }
      porNumero.set(p.numero, (porNumero.get(p.numero) ?? 0) + 1)
      if (temGrupo) {
        const m = grupos.get(g) ?? new Map<number, number>()
        m.set(p.numero, (m.get(p.numero) ?? 0) + 1)
        grupos.set(g, m)
      }
    }
  }
  const confirmados = [...porNumero.values()].reduce((a, b) => a + b, 0)
  return { porNumero, pendentes, confirmados, grupos, pendentesPorGrupo }
}

/* --------------------------------------------------------------- reserva */

/** Total da reserva percentual, sobre os pares-base, arredondado para cima. */
export function totalReservaPercentual(paresBase: number, pct: number): number {
  if (pct <= 0 || paresBase <= 0) return 0
  // O epsilon impede que 5% de 100 (5,000000001 em ponto flutuante) vire 6.
  return Math.ceil((paresBase * pct) / 100 - 1e-9)
}

/**
 * Distribui `total` pares entre os números, proporcionalmente aos pares-base,
 * pelo método dos maiores restos. Desempate: mais pares-base primeiro, depois
 * o número menor — determinístico, para a mesma grade dar sempre a mesma
 * resposta.
 */
export function distribuirReserva(bases: [number, number][], total: number): Map<number, number> {
  const soma = bases.reduce((a, [, b]) => a + b, 0)
  const r = new Map<number, number>()
  if (total <= 0 || soma <= 0) return r
  // Conta inteira: o resto é guardado como numerador sobre `soma`. Em ponto
  // flutuante, 0,29999999999999716 perdia de 0,30000000000000004 e o
  // desempate saía fora do critério declarado (auditoria de 26/11/2026).
  const cotas = bases.map(([n, b]) => {
    const produto = total * b
    return { n, b, inteira: Math.floor(produto / soma), resto: produto % soma }
  })
  let sobra = total - cotas.reduce((a, c) => a + c.inteira, 0)
  const ordem = [...cotas].sort((x, y) => y.resto - x.resto || y.b - x.b || x.n - y.n)
  for (const c of ordem) {
    if (sobra <= 0) break
    c.inteira++
    sobra--
  }
  for (const c of cotas) if (c.inteira > 0) r.set(c.n, c.inteira)
  return r
}

/**
 * Sugestão para a reserva número a número: um par a mais nos números que,
 * juntos, somam pelo menos metade da equipe, do mais frequente para o
 * menos. É a regra do artigo de grade ("um par a mais nos números mais
 * frequentes, nenhum nas pontas") escrita de forma que dê para conferir.
 */
export function sugestaoPorNumeracao(porNumero: Map<number, number>): Record<string, number> {
  const total = [...porNumero.values()].reduce((a, b) => a + b, 0)
  const ordem = [...porNumero.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])
  const r: Record<string, number> = {}
  let acumulado = 0
  for (const [n, q] of ordem) {
    if (acumulado * 2 >= total) break
    r[String(n)] = 1
    acumulado += q
  }
  return r
}

/* -------------------------------------------------------------- resultado */

export type Linha = { numero: number; pessoas: number; base: number; reserva: number; pedido: number }

export type Resultado = {
  linhas: Linha[]
  pessoas: number
  pendentes: number
  paresPorPessoa: number
  base: number
  reserva: number
  pedido: number
  /** Menor e maior número com pedido. */
  faixa: { min: number; max: number } | null
  /** Números com mais pessoas (empate traz mais de um). */
  maisFrequentes: number[]
  /** Até três números com mais pares no pedido. */
  ranking: Linha[]
  /** Descrição da reserva, na voz de quem escolheu. */
  reservaDescricao: string
  grupos: { nome: string; linhas: { numero: number; pessoas: number; pares: number }[]; pessoas: number; pendentes: number }[]
}

export function calcular(e: Estado): Resultado {
  const c = consolidar(e)
  const ppp = e.paresPorPessoa
  const bases: [number, number][] = [...c.porNumero.entries()].map(([n, q]) => [n, q * ppp])
  const base = bases.reduce((a, [, b]) => a + b, 0)

  let reservaPorNumero = new Map<number, number>()
  let reservaDescricao = 'Sem reserva.'
  if (e.reserva.tipo === 'percentual') {
    const total = totalReservaPercentual(base, e.reserva.pct)
    reservaPorNumero = distribuirReserva(bases, total)
    const exata = (base * e.reserva.pct) / 100
    reservaDescricao =
      base === 0
        ? `Reserva de ${e.reserva.pct}% escolhida, mas sem pares-base para aplicar.`
        : total === 0
          ? `Você escolheu ${e.reserva.pct}% de reserva: nenhum par a mais.`
          : exata === total
            ? `Você escolheu ${e.reserva.pct}% de reserva sobre ${pares(base)}: ${pares(total)}, distribuídos conforme a equipe.`
            : `Você escolheu ${e.reserva.pct}% de reserva sobre ${pares(base)}: ${fmtDecimal(exata)}, arredondados para cima, ${pares(total)}, distribuídos conforme a equipe.`
  } else if (e.reserva.tipo === 'numeracao') {
    for (const n of NUMEROS) {
      const q = e.reserva.porNumero[String(n)] ?? 0
      // Só números que a equipe usa: a lista de reserva mostra só esses, e um
      // número que perdeu todas as pessoas ficava com reserva escondida e sem
      // como editar, somando no pedido (QA de 03/12).
      if (q > 0 && c.porNumero.has(n)) reservaPorNumero.set(n, q)
    }
    const total = [...reservaPorNumero.values()].reduce((a, b) => a + b, 0)
    reservaDescricao = total ? `Você definiu a reserva número a número: ${total.toLocaleString('pt-BR')} ${total === 1 ? 'par' : 'pares'}.` : 'Reserva por numeração sem nenhum par definido.'
  }

  const numeros = [...new Set([...c.porNumero.keys(), ...reservaPorNumero.keys()])].sort((a, b) => a - b)
  const linhas: Linha[] = numeros.map((n) => {
    const pessoas = c.porNumero.get(n) ?? 0
    const b = pessoas * ppp
    const r = reservaPorNumero.get(n) ?? 0
    return { numero: n, pessoas, base: b, reserva: r, pedido: b + r }
  })

  const reserva = linhas.reduce((a, l) => a + l.reserva, 0)
  const maxPessoas = Math.max(0, ...linhas.map((l) => l.pessoas))
  const maisFrequentes = maxPessoas > 0 ? linhas.filter((l) => l.pessoas === maxPessoas).map((l) => l.numero) : []
  const ranking = [...linhas].filter((l) => l.pedido > 0).sort((a, b) => b.pedido - a.pedido || a.numero - b.numero).slice(0, 3)
  const comPedido = linhas.filter((l) => l.pedido > 0)

  const grupos = [...c.grupos.entries()]
    .map(([nome, m]) => {
      const ls = [...m.entries()].sort((a, b) => a[0] - b[0]).map(([numero, pessoas]) => ({ numero, pessoas, pares: pessoas * ppp }))
      return { nome, linhas: ls, pessoas: ls.reduce((a, l) => a + l.pessoas, 0), pendentes: c.pendentesPorGrupo.get(nome) ?? 0 }
    })
    .concat(
      // Grupo que só tem pendentes também aparece, para não sumir ninguém.
      [...c.pendentesPorGrupo.entries()]
        .filter(([g]) => !c.grupos.has(g))
        .map(([nome, pendentes]) => ({ nome, linhas: [], pessoas: 0, pendentes })),
    )
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

  return {
    linhas,
    pessoas: c.confirmados,
    pendentes: c.pendentes,
    paresPorPessoa: ppp,
    base,
    reserva,
    pedido: base + reserva,
    faixa: comPedido.length ? { min: comPedido[0].numero, max: comPedido[comPedido.length - 1].numero } : null,
    maisFrequentes,
    ranking,
    reservaDescricao,
    grupos,
  }
}

const pares = (n: number) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'par' : 'pares'}`
const fmtDecimal = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })

/* ------------------------------------------------------------ conferência */

export type Conferencia = { tipo: 'sem-referencia' } | { tipo: 'ok' } | { tipo: 'faltam'; n: number } | { tipo: 'sobram'; n: number }

/** Compara a equipe informada com quem está na grade (confirmados + pendentes). */
export function conferir(e: Estado, r: Pick<Resultado, 'pessoas' | 'pendentes'>): Conferencia {
  if (!e.equipeInformada) return { tipo: 'sem-referencia' }
  const naGrade = r.pessoas + r.pendentes
  if (naGrade === e.equipeInformada) return { tipo: 'ok' }
  return naGrade < e.equipeInformada ? { tipo: 'faltam', n: e.equipeInformada - naGrade } : { tipo: 'sobram', n: naGrade - e.equipeInformada }
}

/** Nomes repetidos na lista — provável pessoa lançada duas vezes. */
export function duplicados(pessoas: Pessoa[]): string[] {
  const vistos = new Map<string, number>()
  for (const p of pessoas) {
    const k = normalizar(p.nome ?? '')
    if (!k) continue
    vistos.set(k, (vistos.get(k) ?? 0) + 1)
  }
  const originais = new Map<string, string>()
  for (const p of pessoas) if (p.nome) originais.set(normalizar(p.nome), p.nome.trim())
  return [...vistos.entries()].filter(([, n]) => n > 1).map(([k]) => originais.get(k) ?? k)
}

const normalizar = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

/** Faixa de tamanho da equipe, para analytics e para o texto do CTA. */
export function faixaEquipe(n: number): '1-10' | '11-30' | '31-100' | '101-300' | '301+' {
  if (n <= 10) return '1-10'
  if (n <= 30) return '11-30'
  if (n <= 100) return '31-100'
  if (n <= 300) return '101-300'
  return '301+'
}

/* ------------------------------------------------------------- importar */

export type Importacao = {
  pessoas: Pessoa[]
  /** Linhas que não viraram pessoa, com o motivo — a tela mostra. */
  ignoradas: { linha: number; texto: string; motivo: string }[]
  /** Linhas de cabeçalho reconhecidas e puladas. */
  cabecalhos: number
}

// Entre parênteses também: "(não sei)" era recusado (auditoria de 26/12).
const PENDENTE = /^\(?\s*(\?+|-+|pendente|n[aã]o sei|a confirmar|sem n[uú]mero|s\/n)\s*\)?$/i
// Os de duas palavras, soltos numa linha sem separador.
const PENDENTE_FRASE = /(^|\s)\(?\s*(n[aã]o sei|a confirmar|sem n[uú]mero)\s*\)?(?=\s|$)/gi
/**
 * Corta por caractere, não por unidade de UTF-16. `slice` partia um emoji ao
 * meio, e o `encodeURIComponent` da mensagem derrubava a página inteira (QA de
 * 03/12, o mesmo defeito que a rodada 2 achou no "Qual calçado").
 */
export const cortar = (s: string, n: number) => Array.from(s).slice(0, n).join('')

/** Papel de uma coluna pelo título do cabeçalho. */
function papelDaColuna(t: string): 'nome' | 'numero' | 'grupo' | null {
  const x = t.trim()
  if (!x || x.length > 40) return null
  // "Nome completo", "Colaborador(a)", "Funcionária"…
  // Palavra de pessoa em qualquer lugar do título vira nome ("Membro da
  // equipe", "Responsável pela área"): na dúvida, nome, que nunca sai daqui
  // (QA de 08/12).
  if (/(^|[^a-zà-ú])(nome|colaborador|funcion[aá]ri|membro|integrante|trabalhador|pessoa|empregad|respons[aá]vel|operador|operári|encarregad|l[ií]der|chefe|gestor|supervisor|gerente|coordenador|t[eé]cnico)/i.test(x)) return 'nome'
  // "Equipe" sozinha costuma ser a lista de pessoas, não o nome do time: na
  // dúvida, nome (QA de 11/12).
  if (/^equipe$/i.test(x)) return 'nome'
  // "Nº calçado", "Numeração", "Tamanho do calçado"…
  if (/(^|\s)(n[uú]mer|numera[cç]|tamanho|tam\.|num\.|cal[cç]ado|n[ºo°]\.?(\s|$))/i.test(x)) return 'numero'
  // Grupo só quando o título COMEÇA pela palavra ("Setor", "Área de trabalho").
  if (/^(setor|grupo|[aá]rea|departamento|fun[cç][aã]o|cargo|equipe|turno|unidade)/i.test(x)) return 'grupo'
  return null
}

/** Título que só identifica a pessoa e fica de fora (matrícula, CPF). */
const COLUNA_IGNORADA = /^(matr[ií]cula|registro|cpf|id|c[oó]digo|re)$/i

/** Separa as colunas respeitando campo entre aspas ("Silva, João"). */
function colunas(linha: string): string[] {
  // Copiado do Excel ou do Planilhas: a tabulação é o separador e célula vazia
  // ocupa o lugar dela. O "\s*" do split geral engolia duas tabulações
  // seguidas, e a linha deixava de seguir o cabeçalho (auditoria de 05/12).
  if (linha.includes('\t') && !linha.includes('"')) return linha.split('\t').map((p) => p.trim())
  if (!linha.includes('"')) {
    return linha.split(/\s*[;,\t|]\s*|\s+[—–-]\s+/).map((p) => p.trim())
  }
  const out: string[] = []
  let atual = ''
  let aspas = false
  for (let k = 0; k < linha.length; k++) {
    const ch = linha[k]
    if (ch === '"') {
      if (aspas && linha[k + 1] === '"') { atual += '"'; k++ } else aspas = !aspas
    } else if (!aspas && /[;,\t|]/.test(ch)) {
      out.push(atual.trim()); atual = ''
    } else atual += ch
  }
  out.push(atual.trim())
  return out
}

/** Linha toda de títulos: cada parte tem papel ou é coluna de identificação. */
const ehTitulo = (p: string) => papelDaColuna(p) !== null || COLUNA_IGNORADA.test(p.trim())

/** Teto de pessoas por grade, o mesmo que o salvamento local guarda. */
export const LIMITE_PESSOAS = 5000

let seq = 0
export const novoId = () => `p${Date.now().toString(36)}${(seq++).toString(36)}`

/**
 * Interpreta uma lista colada ou um CSV simples. Cada linha é uma pessoa.
 * Aceita vírgula, ponto e vírgula, tabulação, travessão ou barra como
 * separador, em qualquer ordem de colunas:
 *
 *   Carlos,40            Carlos; 40; Expedição       40
 *   João — 42 — Logística  Ana<TAB>36<TAB>Limpeza      Paulo, ?
 *
 * A numeração é o único campo que é número inteiro dentro da faixa. Sem
 * cabeçalho, todo texto da linha é nome; o setor só vem de uma linha de
 * títulos ("nome; numeração; setor") ou do campo da tela.
 * Número fora da faixa (uma matrícula, por exemplo) conta como texto. Linha
 * sem numeração válida não vira chute: vai para a lista de ignoradas, a não
 * ser que diga explicitamente que o número está pendente.
 */
export function interpretarLista(texto: string): Importacao {
  const pessoas: Pessoa[] = []
  const ignoradas: Importacao['ignoradas'] = []
  let cabecalhos = 0
  // Ordem das colunas declarada no cabeçalho, quando houver. Sem ela,
  // "numeração;setor;nome" punha o nome como setor, e o setor vai para a
  // mensagem e fica salvo (QA de 03/12).
  let ordem: ('nome' | 'numero' | 'grupo' | null)[] | null = null
  // Só CR (Mac antigo) virava uma linha só, e a primeira pessoa sumia.
  const linhas = texto.replace(/^﻿/, '').split(/\r\n|\r|\n/)
  linhas.forEach((bruta, i) => {
    const linha = bruta.trim()
    if (!linha) return
    // Com tabulação, só espaços saem das pontas: a tabulação final é a célula
    // vazia do fim e conta como coluna.
    // "nº 41", "N° 41", "número 41" numa célula fazia a linha parecer
    // cabeçalho: a pessoa sumia sem aviso e as linhas seguintes perdiam nome e
    // setor (auditoria de 20/12). O prefixo sai e fica o número.
    const brutas = colunas(bruta.includes('\t') ? bruta.replace(/^ +| +$/g, '') : linha).map((c) =>
      c.replace(/^\s*(?:n[ºo°]\.?|n[uú]m(?:ero|\.)?|tam(?:anho|\.)?)\s*(\d{2})\s*$/i, '$1'),
    )
    let partes = brutas.filter(Boolean)
    // Sem separador ("Carlos 40 Expedição"): as palavras viram colunas, e a
    // numeração separa o nome, antes, do grupo, depois.
    if (partes.length === 1) {
      // "Maria não sei" virava as palavras "não" e "sei" e a linha era recusada
      // como "sem numeração", embora a dica mande escrever "não sei" (auditoria
      // de 26/12): a frase vira uma palavra só antes de separar.
      const palavras = partes[0].replace(PENDENTE_FRASE, '$1pendente').split(/\s+/)
      let i = palavras.findIndex((w) => /^\d{2}$/.test(w) && NUMEROS.includes(Number(w)))
      // "Paulo ?" sem separador: o pendente também separa o nome (QA 26/11/2026).
      if (i === -1) i = palavras.findIndex((w) => PENDENTE.test(w))
      if (i !== -1) partes = [palavras.slice(0, i).join(' '), palavras[i], palavras.slice(i + 1).join(' ')].filter(Boolean)
    }
    // "39,5" vira "39" e "5" no split da vírgula, e a pessoa entrava como 39
    // sem aviso. Numeração com decimal fica de fora, para a pessoa conferir.
    const decimal = linha.match(/(?:^|[^\d])(\d{2}[,.]\d)(?!\d)/)
    if (decimal) {
      ignoradas.push({ linha: i + 1, texto: cortar(linha, 60), motivo: `numeração com decimal (${decimal[1]}): use o número inteiro` })
      return
    }
    // Cabeçalho: uma linha sem numeração, com um título de numeração e outro
    // conhecido. Coluna desconhecida ("Observação") fica de fora em vez de
    // virar nome ou setor.
    const temNumero = partes.some((p) => (/^\d{2}$/.test(p) && NUMEROS.includes(Number(p))) || PENDENTE.test(p))
    const pareceCabecalho =
      !temNumero &&
      (partes.every(ehTitulo) ||
        // Título curto de numeração e outra coluna qualquer ("Nº, Ramal"): a
        // linha de títulos era recusada e a coluna desconhecida virava nome
        // (auditoria de 08/12).
        (partes.length >= 2 &&
          brutas.some((p) => papelDaColuna(p) === 'numero' && p.trim().split(/\s+/).length <= 3)))
    if (pareceCabecalho) {
      cabecalhos++
      const papeis = brutas.map(papelDaColuna)
      // Duas colunas de agrupamento ("Turno" e "Setor"): vale a que se chama
      // setor ou grupo; as outras ficam de fora, para nenhum texto delas sair
      // na mensagem (auditoria de 08/12).
      const grupos = papeis.flatMap((x, k) => (x === 'grupo' ? [k] : []))
      if (grupos.length > 1) {
        // Setor primeiro, depois grupo: "Grupo" antes de "Setor" ficava com o
        // grupo (auditoria de 11/12).
        const preferida =
          grupos.find((k) => /(^|[^a-zà-ú])setor/i.test(brutas[k])) ??
          grupos.find((k) => /(^|[^a-zà-ú])grupo/i.test(brutas[k])) ??
          grupos[0]
        for (const k of grupos) if (k !== preferida) papeis[k] = null
      }
      if (papeis.includes('numero')) ordem = papeis
      return
    }
    const idx = partes.findIndex((p) => /^\d{2}$/.test(p) && NUMEROS.includes(Number(p)))
    const idxPend = idx === -1 ? partes.findIndex((p) => PENDENTE.test(p)) : -1
    if (idx === -1 && idxPend === -1) {
      const numeroFora = partes.find((p) => /^\d{1,2}$/.test(p))
      ignoradas.push({
        linha: i + 1,
        texto: cortar(linha, 60),
        motivo: numeroFora
          ? `numeração ${numeroFora} fora da faixa de ${NUMERO_MIN} a ${NUMERO_MAX}`
          : 'sem numeração reconhecida',
      })
      return
    }
    const validos = partes.filter((p) => /^\d{2}$/.test(p) && NUMEROS.includes(Number(p)))
    if (validos.length > 1) {
      ignoradas.push({ linha: i + 1, texto: cortar(linha, 60), motivo: `mais de uma numeração (${validos.join(' e ')}): deixe só uma` })
      return
    }
    const pos = idx !== -1 ? idx : idxPend
    const antes = partes.slice(0, pos).filter((p) => !/^\d+$/.test(p) || !NUMEROS.includes(Number(p)))
    const depois = partes.slice(pos + 1).filter((p) => !/^\d+$/.test(p))
    // PRIVACIDADE: o primeiro texto da linha é sempre o nome, venha antes ou
    // depois da numeração. Antes, "40, Xavier Quintino" punha o nome como
    // setor, e o setor vai para a mensagem e fica salvo (QA 26/11/2026).
    // Na dúvida, o texto vira nome, que nunca sai do navegador.
    let nome: string | undefined
    let grupo: string | undefined
    // Célula vazia a mais no fim ("Expedição;40;Wilson;") não muda a ordem.
    // Sem separador ("Mariana 38 Cozinha"), as palavras separadas valem como colunas.
    const cel = brutas.length === 1 ? [...partes] : [...brutas]
    if (ordem) while (cel.length > ordem.length && !cel[cel.length - 1]) cel.pop()
    // Menos células que o cabeçalho só vale no colado do Excel (tabulação), que
    // mantém as posições; em "Ana;40" sob "Setor;Numeração;Nome" não dá para
    // saber qual coluna faltou (QA de 08/12).
    // Mesmo com tabulação, a célula que falta pode ser a do meio: em "41⇥Ana"
    // sob "Número⇥Equipe⇥Nome", o nome caía como setor e saía na mensagem
    // (auditoria de 11/12). Só vale por posição se todas as colunas de nome
    // estão presentes; senão, tudo vira nome.
    const nomeCabe = !!ordem && ordem.every((x, k) => x !== 'nome' || k < cel.length)
    const cabe =
      cel.length === ordem?.length || (bruta.includes('\t') && cel.length < (ordem?.length ?? 0) && nomeCabe)
    if (ordem && cabe && ordem[cel.findIndex((b) => b === partes[pos])] === 'numero') {
      // Com cabeçalho, cada coluna é o que o título diz.
      nome = cel.filter((_, k) => ordem![k] === 'nome').join(' ').trim() || undefined
      grupo = cel.find((_, k) => ordem![k] === 'grupo') || undefined
    } else if (ordem) {
      // Linha que não bate com o cabeçalho: não dá para saber qual texto é o
      // setor. PRIVACIDADE: tudo vira nome, que nunca sai do navegador.
      nome = [...antes, ...depois].join(' ') || undefined
    } else {
      // Sem cabeçalho não dá para saber qual texto é o nome e qual é o setor
      // ("Limpeza; 40; Carlos"). PRIVACIDADE: tudo vira nome, que nunca sai do
      // navegador. Para separar por setor, a lista começa com uma linha de
      // títulos (decisão do Renato, 06/12/2026).
      nome = [...antes, ...depois].join(' ') || undefined
    }
    pessoas.push({
      id: novoId(),
      nome: nome ? cortar(nome, 60) : undefined,
      numero: idx !== -1 ? Number(partes[idx]) : null,
      grupo: grupo ? cortar(grupo, 40) : undefined,
    })
  })
  return { pessoas, ignoradas, cabecalhos }
}

/* --------------------------------------------------------------- saídas */

/** Texto para copiar e colar — e-mail, planilha, mensagem interna. */
export function textoGrade(r: Resultado, e: Estado): string {
  const l = ['GRADE DE CALÇADOS', '']
  for (const x of r.linhas) if (x.pedido > 0) l.push(`${x.numero} — ${pares(x.pedido)}`)
  l.push('', `Total: ${pares(r.pedido)}`)
  l.push(`Pessoas com numeração: ${r.pessoas.toLocaleString('pt-BR')}`, `Pares por pessoa: ${r.paresPorPessoa}`)
  if (r.reserva) l.push(`Reserva incluída: ${pares(r.reserva)}`)
  if (r.pendentes) l.push(`Numeração pendente: ${r.pendentes.toLocaleString('pt-BR')} ${r.pendentes === 1 ? 'pessoa' : 'pessoas'} (fora do total)`)
  if (e.modelo?.sabe === 'sim' && e.modelo.nome?.trim()) l.push(`Modelo: ${e.modelo.nome.trim()}`)
  // A tela e a mensagem traziam o tipo vindo do teste; o texto copiado e a
  // impressão diziam "a definir" (QA de 17/12).
  else if (ehFamilia(e.calcado)) l.push(`Tipo de calçado: ${NOME_FAMILIA[e.calcado as FamiliaOrigem]} (resultado do teste do site)`)
  l.push('', 'Grade montada em towerepis.com.br/ferramentas/grade-de-numeracao/')
  return l.join('\n')
}

/** CSV para planilha. Ponto e vírgula e BOM: é o que o Excel em português abre certo. */
export function csvGrade(r: Resultado): string {
  const l = ['Numeração;Pessoas;Pares por pessoa;Pares-base;Reserva;Pedido']
  for (const x of r.linhas) l.push([x.numero, x.pessoas, r.paresPorPessoa, x.base, x.reserva, x.pedido].join(';'))
  l.push(['Total', r.pessoas, r.paresPorPessoa, r.base, r.reserva, r.pedido].join(';'))
  if (r.pendentes) l.push(`Pendentes (fora do total);${r.pendentes};;;;`)
  return '﻿' + l.join('\r\n') + '\r\n'
}

/** Modelo de planilha para quem prefere preencher fora e importar. */
export const CSV_MODELO = '﻿nome;numeração;setor\r\nCarlos;40;Expedição\r\nAna;36;Limpeza\r\nJoão;42;Logística\r\n'

/**
 * Mensagem do WhatsApp. Só números e quantidades: nome de colaborador não
 * entra, nem quando a lista tem nome. Setor entra, porque é do pedido e não
 * da pessoa — e só se couber no limite.
 */
export function mensagemWhatsApp(r: Resultado, e: Estado, limite = 1400): string {
  const topo = [
    'Olá! Vim pelo site da Tower. Montei uma grade de calçados pela ferramenta do site.',
    '',
    `Pessoas com numeração: ${r.pessoas.toLocaleString('pt-BR')}`,
    `Pares por pessoa: ${r.paresPorPessoa}`,
    `Reserva: ${r.reserva ? pares(r.reserva) : 'nenhuma'}`,
    `Total: ${pares(r.pedido)}`,
  ]
  if (r.pendentes) topo.push(`Numeração pendente: ${r.pendentes.toLocaleString('pt-BR')} ${r.pendentes === 1 ? 'pessoa' : 'pessoas'} (fora do total)`)
  const modelo = e.modelo?.sabe === 'sim' ? e.modelo.nome?.trim() : undefined
  if (modelo) topo.push(`Modelo: ${cortar(modelo, 80)}`)
  else if (ehFamilia(e.calcado)) topo.push(`Tipo de calçado: ${NOME_FAMILIA[e.calcado as FamiliaOrigem]} (resultado do teste do site)`)
  else if (e.modelo?.sabe === 'nao' || e.modelo?.sabe === 'avaliando') topo.push('Ainda estou definindo o modelo.')

  const grade = ['', 'Grade:', ...r.linhas.filter((x) => x.pedido > 0).map((x) => `${x.numero} — ${x.pedido.toLocaleString('pt-BR')}`)]
  const fim = ['', 'Gostaria de receber uma cotação.']
  const base = [...topo, ...grade]

  if (r.grupos.length > 1) {
    const porGrupo = ['', 'Por setor (sem reserva):']
    for (const g of r.grupos) {
      const itens = g.linhas.map((x) => `${x.numero}×${x.pares.toLocaleString('pt-BR')}`).join(', ')
      porGrupo.push(`${cortar(g.nome, 40)}: ${itens || '—'}${g.pendentes ? ` (+${g.pendentes.toLocaleString('pt-BR')} pendente${g.pendentes === 1 ? '' : 's'})` : ''}`)
    }
    const completa = [...base, ...porGrupo, ...fim].join('\n')
    if (completa.length <= limite) return completa
    return [...base, '', 'Tenho a grade separada por setor e posso enviar.', ...fim].join('\n')
  }
  return [...base, ...fim].join('\n')
}

/* ------------------------------------------------------- salvar no navegador */

export const CHAVE_LOCAL = 'tower-grade-equipe'

/** O que fica salvo: tudo, menos nome. */
export function paraSalvar(e: Estado): string {
  return JSON.stringify({ ...e, pessoas: e.pessoas.map(({ nome: _nome, ...resto }) => resto) })
}

/** Lê o que ficou salvo, validando campo a campo; qualquer coisa estranha vira estado inicial. */
export function lerSalvo(bruto: string | null): Estado | null {
  if (!bruto) return null
  try {
    const d = JSON.parse(bruto)
    if (d?.versao !== 1) return null
    const inteiro = (v: unknown, max: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max ? (v as number) : 0)
    const contagem: Record<string, number> = {}
    for (const n of NUMEROS) {
      const q = inteiro(d.contagem?.[String(n)], LIMITE_POR_NUMERO)
      if (q) contagem[String(n)] = q
    }
    const pessoas: Pessoa[] = Array.isArray(d.pessoas)
      ? d.pessoas.slice(0, LIMITE_PESSOAS).map((p: { numero?: unknown; grupo?: unknown }) => ({
          id: novoId(),
          numero: NUMEROS.includes(p?.numero as number) ? (p.numero as number) : null,
          grupo: typeof p?.grupo === 'string' ? cortar(p.grupo, 40) : undefined,
        }))
      : []
    let reserva: Reserva = { tipo: 'nenhuma' }
    if (d.reserva?.tipo === 'percentual') reserva = { tipo: 'percentual', pct: inteiro(d.reserva.pct, RESERVA_PCT_MAX) }
    if (d.reserva?.tipo === 'numeracao') {
      const porNumero: Record<string, number> = {}
      for (const n of NUMEROS) {
        const q = inteiro(d.reserva.porNumero?.[String(n)], LIMITE_POR_NUMERO)
        if (q) porNumero[String(n)] = q
      }
      reserva = { tipo: 'numeracao', porNumero }
    }
    const sabe = ['sim', 'nao', 'avaliando'].includes(d.modelo?.sabe) ? (d.modelo.sabe as SabeModelo) : undefined
    return {
      versao: 1,
      modo: d.modo === 'lista' ? 'lista' : 'grade',
      contagem,
      pendentes: inteiro(d.pendentes, LIMITE_POR_NUMERO),
      pessoas,
      equipeInformada: inteiro(d.equipeInformada, 100000) || undefined,
      paresPorPessoa: Math.max(1, inteiro(d.paresPorPessoa, PARES_POR_PESSOA_MAX)),
      reserva,
      modelo: sabe ? { sabe, nome: typeof d.modelo.nome === 'string' ? cortar(d.modelo.nome, 80) : undefined } : undefined,
      calcado: ehFamilia(d.calcado) ? d.calcado : undefined,
    }
  } catch {
    return null
  }
}

/** Há algo digitado? Decide se o botão "Limpar" e o aviso de salvo aparecem. */
export function temConteudo(e: Estado): boolean {
  return Object.values(e.contagem).some((q) => q > 0) || e.pendentes > 0 || e.pessoas.length > 0
}
