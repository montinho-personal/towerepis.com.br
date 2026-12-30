'use client'

import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { linkWhatsApp, LIMITE_MENSAGEM } from '@/lib/whatsapp'
import {
  rastrearCta,
  rastrearFerramenta,
  rastrearFerramentaConcluida,
  rastrearFerramentaIniciada,
  rastrearFerramentaMetade,
  rastrearFerramentaReiniciada,
  rastrearFerramentaResultado,
  rastrearWhatsApp,
} from '@/lib/analytics'
import {
  calcular,
  desserializar,
  mensagemWhatsApp,
  serializar,
  ROTULO_ATIVIDADE,
  ROTULO_EQUIPE,
  ROTULO_INCOMODO,
  type Atividade,
  type Equipe,
  type Incomodo,
  type Respostas,
} from '@/lib/qual-calcado'
import {
  IconeAgua,
  IconeCalor,
  IconeCaminhada,
  IconeConforto,
  IconeEletricidade,
  IconeImpacto,
  IconeOleo,
  IconePerfuracao,
  IconeQuimico,
  IconeSeta,
  IconeWhatsApp,
} from './Icones'

/**
 * Qual calçado profissional é ideal para mim? — a conversa.
 *
 * UMA PERGUNTA POR TELA, e cada tela é um toque. Não existe "próximo": tocar
 * na opção avança. Isso tira um clique de cada uma das onze perguntas e é o
 * que faz a promessa de "menos de um minuto" ser verdadeira.
 *
 * O ESTADO É UM OBJETO SÓ, e a lista de telas é derivada dele: a tela de
 * tamanho de equipe só existe se a pessoa marcou "para uma equipe". A barra
 * de progresso conta as telas que existem para aquela pessoa, e não as
 * possíveis.
 *
 * FOCO. A cada tela nova o foco vai para a pergunta. Sem isso, quem navega
 * por teclado ou leitor de tela continua parado no botão que acabou de
 * sumir. O `aria-live` no contador de progresso anuncia "pergunta 4 de 11"
 * sem roubar o foco.
 *
 * NADA É PEDIDO ANTES DO RESULTADO. Nem nome, nem telefone. O contato é a
 * etapa seguinte, voluntária, e a mensagem já vai pronta.
 *
 * A LÓGICA NÃO MORA AQUI. Está em lib/qual-calcado.ts, pura, para ser lida
 * e testada sem navegador. Este arquivo só pergunta e mostra.
 */

const FERRAMENTA = 'qual-calcado'
const CAMINHO = '/ferramentas/qual-calcado-usar/'

type Opcao<T extends string> = { valor: T; rotulo: string; dica?: string; icone?: React.ReactNode }

const ATIVIDADES: Opcao<Atividade>[] = [
  { valor: 'construcao', rotulo: 'Construção civil' },
  { valor: 'industria', rotulo: 'Indústria' },
  { valor: 'logistica', rotulo: 'Logística / estoque' },
  { valor: 'manutencao', rotulo: 'Manutenção' },
  { valor: 'oficina', rotulo: 'Oficina / mecânica' },
  { valor: 'cozinha', rotulo: 'Cozinha / alimentos' },
  { valor: 'limpeza', rotulo: 'Limpeza' },
  { valor: 'saude', rotulo: 'Hospital / saúde' },
  { valor: 'servicos', rotulo: 'Serviços gerais' },
  { valor: 'eletrica', rotulo: 'Área elétrica' },
  { valor: 'agricultura', rotulo: 'Agricultura' },
  { valor: 'outro', rotulo: 'Outro' },
]

const TRI = (dicaSim?: string): Opcao<'sim' | 'nao' | 'nao-sei'>[] => [
  { valor: 'sim', rotulo: 'Sim', dica: dicaSim },
  { valor: 'nao', rotulo: 'Não' },
  { valor: 'nao-sei', rotulo: 'Não sei' },
]

type Tela =
  | { id: 'atividade' }
  | { id: 'para' }
  | { id: 'equipe' }
  | { id: 'impacto' }
  | { id: 'perfuracao' }
  | { id: 'piso' }
  | { id: 'oleo' }
  | { id: 'eletricidade' }
  | { id: 'quimico' }
  | { id: 'jornada' }
  | { id: 'calor' }
  | { id: 'incomodos' }

type Parcial = Partial<Respostas>

function telasPara(r: Parcial): Tela[] {
  const t: Tela[] = [{ id: 'atividade' }, { id: 'para' }]
  if (r.para === 'equipe') t.push({ id: 'equipe' })
  t.push(
    { id: 'impacto' },
    { id: 'perfuracao' },
    { id: 'piso' },
    { id: 'oleo' },
    { id: 'eletricidade' },
    { id: 'quimico' },
    { id: 'jornada' },
    { id: 'calor' },
    { id: 'incomodos' },
  )
  return t
}

function completo(r: Parcial): r is Respostas {
  return Boolean(
    r.atividade && r.para && r.impacto && r.perfuracao && r.piso && r.oleo &&
    r.eletricidade && r.quimico && r.jornada && r.calor && r.incomodos &&
    (r.para !== 'equipe' || r.equipe),
  )
}

/**
 * Botões de opção. Fica FORA do componente da ferramenta de propósito: um
 * componente definido dentro do render é um tipo novo a cada estado, e o
 * React desmonta e remonta os botões em toda resposta. O efeito visível
 * era o foco e o scroll caírem em posição defasada — a pergunta sumia
 * por cima da tela num dos caminhos — e o Playwright acusar "elemento
 * instável". Aqui fora, os botões só remontam quando a tela muda.
 */
// Cor de borda e fundo ficam em opcao(): com as duas no mesmo className, a
// border-rule-strong vencia a border-ink pela ordem do CSS e a resposta
// escolhida não aparecia marcada ao voltar (QA de 06/12).
const opcao = (ativo: boolean) =>
  `${OPCAO} ${ativo ? 'border-ink bg-paper-2 ring-1 ring-ink' : 'border-rule-strong bg-paper'}`
const OPCAO =
  'group flex w-full items-center gap-4 border px-5 py-4 text-left font-display text-[1.02rem] font-semibold leading-snug transition-colors hover:border-ink hover:bg-paper-2 focus-visible:border-ink focus-visible:bg-paper-2 min-h-[3.5rem]'

function Botoes<T extends string>({
  opcoes,
  campo,
  cols = 1,
  responder,
  atual,
}: {
  opcoes: Opcao<T>[]
  campo: keyof Respostas
  cols?: 1 | 2
  responder: (campo: keyof Respostas, valor: unknown) => void
  /** Resposta já dada: ao voltar, a pessoa vê o que tinha escolhido (QA de 03/12). */
  atual?: unknown
}) {
  // Sem role="group": o fieldset em volta já nomeia o grupo, e o leitor de
  // tela lia a pergunta duas vezes (QA de 03/12).
  return (
    <div className={`mt-6 grid gap-2 ${cols === 2 ? 'sm:grid-cols-2' : ''}`}>
      {opcoes.map((o) => (
        <button
          key={o.valor}
          type="button"
          className={opcao(atual === o.valor)}
          aria-pressed={atual === o.valor}
          onClick={() => responder(campo, o.valor)}
        >
          {o.icone && <span className="shrink-0 text-tower-red">{o.icone}</span>}
          <span className="min-w-0">
            <span className="block">{o.rotulo}</span>
            {o.dica && <span className="mt-0.5 block font-sans text-[0.85rem] font-normal text-ink-3">{o.dica}</span>}
          </span>
        </button>
      ))}
    </div>
  )
}

/**
 * `tamanho`: a calculadora de numeração existe? Vem da página (servidor),
 * porque a trava de publicação lê variável de build que o navegador não vê.
 */
/** Rolagem suave só para quem não pediu menos movimento (QA de 03/12). */
const suave = (): ScrollBehavior =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'

/**
 * Rola até o título e confere depois: o cabeçalho encolhe no meio da rolagem,
 * a página perde a diferença e o título subia para baixo dele (26 px a 768 px,
 * QA de 12/12). Quando a rolagem termina, corrige o que faltou.
 */
function rolarAte(el: HTMLElement) {
  el.scrollIntoView({ block: 'start', behavior: suave() })
  let feito = false
  const conferir = () => {
    if (feito) return
    feito = true
    window.removeEventListener('scrollend', conferir)
    const cab = document.querySelector('header')
    const baseCab = cab && getComputedStyle(cab).position === 'sticky' ? cab.getBoundingClientRect().bottom : 0
    const topo = el.getBoundingClientRect().top
    if (topo < baseCab + 8) window.scrollBy({ top: topo - baseCab - 16, behavior: 'auto' })
  }
  window.addEventListener('scrollend', conferir)
  window.setTimeout(conferir, 900)
}

// Depois da primeira hidratação, a ferramenta monta de novo só por navegação
// dentro do site (Voltar, link com o resultado), sem HTML de servidor a casar.
let jaHidratou = false
function lerDoLink(): Parcial | null {
  if (typeof window === 'undefined' || !jaHidratou) return null
  const qs = window.location.search.replace(/^\?/, '')
  return qs ? (desserializar(qs) ?? null) : null
}

export function QualCalcado({ tamanho = false }: { tamanho?: boolean }) {
  // Voltar de um link do resultado montava a pergunta 1 e só depois trocava
  // para o resultado; a restauração de rolagem do navegador deixava a página
  // 1.800 a 2.800 px abaixo, com o resultado e o WhatsApp acima da tela (42 de
  // 42, QA de 27/12; o mesmo defeito da botina na rodada 28). Na navegação
  // dentro do site, o resultado entra no primeiro desenho.
  const [inicial] = useState(lerDoLink)
  const [r, setR] = useState<Parcial>(() => inicial ?? { incomodos: undefined })
  const [passo, setPasso] = useState(0)
  const [pronto, setPronto] = useState(!!inicial)
  // Na navegação dentro do site não há HTML do servidor: já nasce hidratado.
  const [hidratado, setHidratado] = useState(() => typeof window !== 'undefined' && jaHidratou)
  useEffect(() => {
    jaHidratou = true
    setHidratado(true)
  }, [])
  const [outroTexto, setOutroTexto] = useState('')
  const [copiado, setCopiado] = useState(false)
  const iniciou = useRef(false)
  /** Só rola até o resultado quando ele nasce aqui — link compartilhado abre sem saltar. */
  const rolarAoResultado = useRef(false)
  const metade = useRef(false)
  const foco = useRef<HTMLHeadingElement>(null)

  const telas = useMemo(() => telasPara(r), [r])
  const total = telas.length
  const tela = telas[passo]

  // Link compartilhado: restaura o estado e vai direto ao resultado.
  useEffect(() => {
    const qs = window.location.search.replace(/^\?/, '')
    if (!qs) return
    const lido = desserializar(qs)
    if (lido) {
      setR(lido)
      setPronto(true)
    } else if (/(^|[?&])(atividade|para|equipe|impacto|perfuracao|piso|oleo|eletricidade|quimico|jornada|calor|incomodos)=/i.test(qs)) {
      // Qualquer parâmetro da ferramenta, não só a atividade: um link sem
      // atividade=... ficava na barra (QA de 03/12). Só utm e afins ficam.
      // Link inválido: as perguntas começam do zero e a URL errada sai da barra.
      window.history.replaceState(null, '', window.location.pathname)
    }
  }, [])

  // Foco na pergunta a cada tela — sem deixar o focus() rolar, porque ele
  // usa a posição de antes do layout assentar. A rolagem é feita depois,
  // pela posição real, com margem para o cabeçalho fixo (scroll-mt-4).
  // Na primeira renderização não mexe: a página abria já rolada até a
  // pergunta, com o foco nela, pulando o título e o aviso (QA 27/11/2026).
  const primeiraTela = useRef(true)
  useEffect(() => {
    const el = foco.current
    if (!el) return
    if (primeiraTela.current) {
      primeiraTela.current = false
      return
    }
    el.focus({ preventScroll: true })
    requestAnimationFrame(() => rolarAte(el))
  }, [passo, pronto])

  // Duplo clique numa opção respondia também a pergunta seguinte, que a
  // pessoa nem tinha visto (QA 27/11/2026).
  const ultimaResposta = useRef(0)
  const responder = useCallback(
    (campo: keyof Respostas, valor: unknown, extra: Parcial = {}) => {
      if (campo !== 'incomodos') {
        const agora = Date.now()
        if (agora - ultimaResposta.current < 500) return
        // Um toque sem pressa (550–1000 ms) depois de responder caía numa opção
        // da pergunta seguinte, que a pessoa não viu: "Às vezes" no óleo virava
        // "pé dentro de líquido" no piso (QA de 18/12). Trava de 1,6 s desde
        // 21/12 (a 1,2–1,5 s ainda passava em 100%), como a grade, a botina
        // e o Voltar.
        ultimaResposta.current = agora + 1100
      }
      if (!iniciou.current) {
        iniciou.current = true
        rastrearFerramentaIniciada(FERRAMENTA)
      }
      rastrearFerramenta(campo, Array.isArray(valor) ? valor.join('.') : String(valor), FERRAMENTA)
      // `extra` existe para o "Outro": o texto livre precisa entrar na MESMA
      // atualização. Um setR antes do responder era atropelado pelo `r`
      // antigo deste closure, e o texto nunca chegava à mensagem.
      const novo = { ...r, ...extra, [campo]: valor }
      if (campo === 'atividade' && valor !== 'outro') delete novo.atividadeOutro
      semAncora()
      setR(novo)
      const proximas = telasPara(novo)
      const proximo = passo + 1
      if (!metade.current && proximo >= Math.ceil(proximas.length / 2)) {
        metade.current = true
        rastrearFerramentaMetade(FERRAMENTA)
      }
      if (proximo >= proximas.length) {
        if (completo(novo)) {
          const res = calcular(novo)
          rastrearFerramentaConcluida(`${novo.atividade}|${res.familia.chave}`, FERRAMENTA)
          rastrearFerramentaResultado(FERRAMENTA, res.familia.chave, novo.para === 'equipe' ? 'b2b' : 'b2c')
        }
        setPronto(true)
        rolarAoResultado.current = true
      } else {
        setPasso(proximo)
      }
    },
    [r, passo],
  )

  function voltar() {
    // Duplo toque em Voltar: o segundo caía numa opção da tela anterior e
    // trocava uma resposta sem a pessoa ver (QA de 06/12). Voltar e responder
    // dividem a mesma trava, contada a partir de qualquer troca de tela.
    const agora = Date.now()
    if (agora - ultimaResposta.current < 500) return
    // O Voltar muda de altura de uma tela para outra: um segundo toque sem
    // pressa (520–900 ms) caía na opção que ficou no lugar dele e trocava a
    // resposta, "molhado" virava "pé dentro de líquido" (QA de 15/12). Depois
    // de voltar, a trava vale 1,6 s (era 1,2 s; QA de 21/12).
    ultimaResposta.current = agora + 1100
    semAncora()
    if (passo > 0) setPasso((p) => p - 1)
  }

  function refazer() {
    // O segundo toque em "Refazer" caía numa atividade da pergunta 1 (24 de 24
    // com 450–1000 ms, QA de 18/12): a mesma trava de 1,6 s.
    const agora = Date.now()
    if (agora - ultimaResposta.current < 500) return
    ultimaResposta.current = agora + 1100
    semAncora()
    rastrearFerramentaReiniciada(FERRAMENTA)
    setR({ incomodos: undefined })
    setPasso(0)
    setPronto(false)
    setOutroTexto('')
    setCopiado(false)
    iniciou.current = false
    metade.current = false
    if (window.location.search) window.history.replaceState(null, '', CAMINHO)
  }

  /* ------------------------------------------------------------ resultado */
  if (pronto && completo(r)) {
    return <Resultado r={r} refazer={refazer} copiado={copiado} setCopiado={setCopiado} rolar={rolarAoResultado.current} tamanho={tamanho} />
  }

  /* ------------------------------------------------------------ perguntas */
  return (
    <div className="max-w-2xl hyphens-auto [overflow-wrap:anywhere]" data-ferramenta={FERRAMENTA}>
      {/* Antes da hidratação o toque numa opção se perdia sem aviso (6 de 6 no
          Pixel 7 com 3G, QA de 30/12): desativado até o React assumir, como na
          botina, na grade e no orçamento. */}
      <fieldset disabled={!hidratado} aria-busy={!hidratado} className="m-0 min-w-0 border-0 p-0">
      {/* Progresso: goal gradient. O contador é anunciado; a barra é decorativa. */}
      <div className="mb-8">
        <p className="eyebrow" aria-live="polite" aria-atomic="true">
          Pergunta {passo + 1} de {total}
        </p>
        <div className="mt-3 flex gap-1" aria-hidden="true">
          {telas.map((t, i) => (
            <span key={t.id} className={`h-1 flex-1 ${i <= passo ? 'bg-tower-red' : 'bg-rule'}`} />
          ))}
        </div>
        {passo >= 3 && passo < total - 1 && (
          <p className="mt-3 text-sm text-ink-3">Já estamos entendendo o seu perfil.</p>
        )}
      </div>

      {tela.id === 'atividade' && (
        <fieldset>
          <legend className="w-full">
            <h2 id="pergunta" ref={foco} tabIndex={-1} className="scroll-mt-4 text-[length:min(1.5rem,calc(7vw+0.5rem))] focus:outline-none sm:text-3xl">
              Onde você trabalha?
            </h2>
            <p className="mt-2 text-sm text-ink-3">Não precisa saber termos técnicos. Nas perguntas de impacto, perfuração, eletricidade e produto químico dá para responder “não sei”.</p>
          </legend>
          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            {ATIVIDADES.map((o) => (
              <button
                key={o.valor}
                type="button"
                className={opcao(r.atividade === o.valor)}
                aria-pressed={r.atividade === o.valor}
                onClick={() => {
                  // O formulário do "Outro" fazia a página saltar (ancoragem de
                  // rolagem) e o botão com foco ia para baixo do cabeçalho: o foco
                  // vai direto ao campo (QA de 06/12).
                  if (o.valor === 'outro') {
                    const campoOutro = () => document.getElementById('outro')
                    // O segundo toque de um duplo toque tirava o foco do campo e
                    // o que a pessoa digitava se perdia (QA de 12/12): com o
                    // "Outro" já aberto, tocar nele de novo só devolve o foco.
                    if (r.atividade === 'outro') {
                      campoOutro()?.focus({ preventScroll: true })
                      return
                    }
                    // Também conta na trava: dois Enter seguidos enviavam o
                    // campo vazio sem a pessoa ver (QA de 09/12).
                    if (Date.now() - ultimaResposta.current < 500) return
                    // + 1,1 s como as respostas: Enter segurado abria o campo e a
                    // repetição enviava vazio (QA de 21/12).
                    ultimaResposta.current = Date.now() + 1100
                    // A ancoragem de rolagem do navegador saltava ~209 px quando
                    // o formulário aparecia, e o segundo toque caía no fundo do
                    // formulário (QA de 12/12): desligada até ele montar.
                    const html = document.documentElement
                    html.style.overflowAnchor = 'none'
                    window.setTimeout(() => (html.style.overflowAnchor = ''), 300)
                    setR({ ...r, atividade: 'outro' })
                    // Sem a rolagem automática do focus(): a página pulava 200px
                    // e o segundo toque caía fora do campo (QA de 09/12).
                    requestAnimationFrame(() => {
                      const campo = document.getElementById('outro')
                      campo?.focus({ preventScroll: true })
                      campo?.scrollIntoView({ block: 'nearest', behavior: 'auto' })
                    })
                  }
                  else responder('atividade', o.valor)
                }}
              >
                {o.rotulo}
              </button>
            ))}
          </div>
          {r.atividade === 'outro' && (
            <form
              className="mt-6 border border-rule bg-paper-2 p-[min(1.25rem,4vw)]"
              onSubmit={(e) => {
                e.preventDefault()
                // Espaço invisível colado saía como "Outra atividade ()" (QA de 12/12);
                // U+3164, U+2800, U+034F, U+180E e o separador de linha U+2028
                // ainda passavam (QA de 15/12).
                const limpo = outroTexto.replace(/[\u2028\u2029]/g, ' ').replace(/[\u00AD\u034F\u115F\u1160\u17B4\u17B5\u180E\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2069\u2800\u3164\uFEFF\uFFA0]/g, '').replace(/^[\s\p{Default_Ignorable_Code_Point}\u2800]+|[\s\p{Default_Ignorable_Code_Point}\u2800]+$/gu, '')
                // O U+200D (junção) fica: tirá-lo partia emoji como 👷🏽‍♀️ em dois
                // (QA de 21/12). Sem nenhuma letra, número ou emoji — só acento
                // solto, cor de pele ou invisível — conta como vazio.
                const temConteudo = /[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(limpo)
                responder('atividade', 'outro', { atividadeOutro: temConteudo ? limpo : undefined })
              }}
            >
              <label htmlFor="outro" className="block font-display text-sm font-bold">
                Conte rapidamente o que você faz <span className="font-normal text-ink-3">(opcional)</span>
              </label>
              <input
                id="outro"
                type="text"
                maxLength={80}
                value={outroTexto}
                onChange={(e) => setOutroTexto(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && e.repeat) e.preventDefault()
                }}
                className="mt-2 w-full border border-campo bg-paper px-4 py-3 text-base"
                placeholder="Ex.: reforma de móveis, lavagem de carros…"
                autoComplete="off"
              />
              <button type="submit" className="btn btn-ink mt-4">
                Continuar <IconeSeta />
              </button>
            </form>
          )}
        </fieldset>
      )}

      {tela.id === 'para' && (
        <fieldset>
          <legend className="w-full">
            <h2 id="pergunta" ref={foco} tabIndex={-1} className="scroll-mt-4 text-[length:min(1.5rem,calc(7vw+0.5rem))] focus:outline-none sm:text-3xl">
              O calçado é para você ou para uma equipe?
            </h2>
          </legend>
          <Botoes responder={responder} campo="para" atual={r.para} opcoes={[{ valor: 'mim', rotulo: 'Para mim' }, { valor: 'equipe', rotulo: 'Para uma equipe' }]} />
        </fieldset>
      )}

      {tela.id === 'equipe' && (
        <fieldset>
          <legend className="w-full">
            <h2 id="pergunta" ref={foco} tabIndex={-1} className="scroll-mt-4 text-[length:min(1.5rem,calc(7vw+0.5rem))] focus:outline-none sm:text-3xl">
              Quantas pessoas, mais ou menos?
            </h2>
          </legend>
          <Botoes
            responder={responder}
            campo="equipe"
            atual={r.equipe}
            cols={2}
            opcoes={(Object.keys(ROTULO_EQUIPE) as Equipe[]).map((v) => ({ valor: v, rotulo: ROTULO_EQUIPE[v] }))}
          />
        </fieldset>
      )}

      {tela.id === 'impacto' && (
        <fieldset>
          <legend className="w-full">
            <h2 id="pergunta" ref={foco} tabIndex={-1} className="flex scroll-mt-4 items-start gap-3 text-[length:min(1.5rem,calc(7vw+0.5rem))] focus:outline-none sm:text-3xl">
              <span className="mt-1 hidden shrink-0 text-tower-red min-[24rem]:block"><IconeImpacto /></span>
              <span>Existe risco de algo pesado cair ou prensar o seu pé?</span>
            </h2>
            <p className="mt-2 text-sm text-ink-3">Carga, palete, ferramenta pesada, peça, material de obra. É a pergunta que mais decide.</p>
          </legend>
          <Botoes responder={responder} campo="impacto" atual={r.impacto} opcoes={TRI()} />
        </fieldset>
      )}

      {tela.id === 'perfuracao' && (
        <fieldset>
          <legend className="w-full">
            <h2 id="pergunta" ref={foco} tabIndex={-1} className="flex scroll-mt-4 items-start gap-3 text-[length:min(1.5rem,calc(7vw+0.5rem))] focus:outline-none sm:text-3xl">
              <span className="mt-1 hidden shrink-0 text-tower-red min-[24rem]:block"><IconePerfuracao /></span>
              <span>Há material pontiagudo no chão?</span>
            </h2>
            <p className="mt-2 text-sm text-ink-3">Prego, cavaco, ferragem, arame.</p>
          </legend>
          <Botoes responder={responder} campo="perfuracao" atual={r.perfuracao} opcoes={TRI()} />
        </fieldset>
      )}

      {tela.id === 'piso' && (
        <fieldset>
          <legend className="w-full">
            <h2 id="pergunta" ref={foco} tabIndex={-1} className="flex scroll-mt-4 items-start gap-3 text-[length:min(1.5rem,calc(7vw+0.5rem))] focus:outline-none sm:text-3xl">
              <span className="mt-1 hidden shrink-0 text-tower-red min-[24rem]:block"><IconeAgua /></span>
              <span>Como é o piso onde você passa a maior parte do dia?</span>
            </h2>
          </legend>
          <Botoes
            responder={responder}
            campo="piso"
            atual={r.piso}
            opcoes={[
              { valor: 'seco', rotulo: 'Seco' },
              { valor: 'as-vezes', rotulo: 'Molhado às vezes', dica: 'Respingo, lavagem eventual' },
              { valor: 'sempre', rotulo: 'Molhado o tempo todo', dica: 'Cozinha, lavagem de piso, área de produção' },
              { valor: 'submerso', rotulo: 'O pé fica dentro de água ou líquido', dica: 'Lavagem pesada, concretagem, câmara fria' },
            ]}
          />
        </fieldset>
      )}

      {tela.id === 'oleo' && (
        <fieldset>
          <legend className="w-full">
            <h2 id="pergunta" ref={foco} tabIndex={-1} className="flex scroll-mt-4 items-start gap-3 text-[length:min(1.5rem,calc(7vw+0.5rem))] focus:outline-none sm:text-3xl">
              <span className="mt-1 hidden shrink-0 text-tower-red min-[24rem]:block"><IconeOleo /></span>
              <span>Tem óleo, graxa ou gordura no piso?</span>
            </h2>
          </legend>
          <Botoes
            responder={responder}
            campo="oleo"
            atual={r.oleo}
            opcoes={[
              { valor: 'frequente', rotulo: 'Frequente' },
              { valor: 'ocasional', rotulo: 'Às vezes' },
              { valor: 'nao', rotulo: 'Não' },
            ]}
          />
        </fieldset>
      )}

      {tela.id === 'eletricidade' && (
        <fieldset>
          <legend className="w-full">
            <h2 id="pergunta" ref={foco} tabIndex={-1} className="flex scroll-mt-4 items-start gap-3 text-[length:min(1.5rem,calc(7vw+0.5rem))] focus:outline-none sm:text-3xl">
              <span className="mt-1 hidden shrink-0 text-tower-red min-[24rem]:block"><IconeEletricidade /></span>
              <span>Você trabalha próximo a eletricidade?</span>
            </h2>
            <p className="mt-2 text-sm text-ink-3">Painel, instalação, rede. Não vale a tomada do escritório.</p>
          </legend>
          <Botoes responder={responder} campo="eletricidade" atual={r.eletricidade} opcoes={TRI()} />
        </fieldset>
      )}

      {tela.id === 'quimico' && (
        <fieldset>
          <legend className="w-full">
            <h2 id="pergunta" ref={foco} tabIndex={-1} className="flex scroll-mt-4 items-start gap-3 text-[length:min(1.5rem,calc(7vw+0.5rem))] focus:outline-none sm:text-3xl">
              <span className="mt-1 hidden shrink-0 text-tower-red min-[24rem]:block"><IconeQuimico /></span>
              <span>Tem contato com produto químico?</span>
            </h2>
          </legend>
          <Botoes
            responder={responder}
            campo="quimico"
            atual={r.quimico}
            opcoes={[
              { valor: 'nao', rotulo: 'Não' },
              { valor: 'limpeza', rotulo: 'Produto de limpeza', dica: 'Saneante, desengordurante, alvejante' },
              { valor: 'oleo-solvente', rotulo: 'Óleo ou solvente', dica: 'Thinner, desengraxante, cola' },
              { valor: 'forte', rotulo: 'Ácido, alcalino ou similar', dica: 'Produto concentrado de processo' },
              { valor: 'nao-sei', rotulo: 'Sim, mas não sei qual' },
            ]}
          />
        </fieldset>
      )}

      {tela.id === 'jornada' && (
        <fieldset>
          <legend className="w-full">
            <h2 id="pergunta" ref={foco} tabIndex={-1} className="flex scroll-mt-4 items-start gap-3 text-[length:min(1.5rem,calc(7vw+0.5rem))] focus:outline-none sm:text-3xl">
              <span className="mt-1 hidden shrink-0 text-tower-red min-[24rem]:block"><IconeCaminhada /></span>
              <span>Como é o seu dia em pé?</span>
            </h2>
          </legend>
          <Botoes
            responder={responder}
            campo="jornada"
            atual={r.jornada}
            opcoes={[
              { valor: 'sentado', rotulo: 'Sento boa parte do dia' },
              { valor: 'pe-parado', rotulo: 'Em pé, mais parado', dica: 'Posto fixo, bancada, linha' },
              { valor: 'pe-caminha', rotulo: 'Em pé, caminhando bastante' },
              { valor: 'pe-intenso', rotulo: 'Em pé o dia todo e andando muito', dica: 'Mais de 8 horas' },
            ]}
          />
        </fieldset>
      )}

      {tela.id === 'calor' && (
        <fieldset>
          <legend className="w-full">
            <h2 id="pergunta" ref={foco} tabIndex={-1} className="flex scroll-mt-4 items-start gap-3 text-[length:min(1.5rem,calc(7vw+0.5rem))] focus:outline-none sm:text-3xl">
              <span className="mt-1 hidden shrink-0 text-tower-red min-[24rem]:block"><IconeCalor /></span>
              <span>O ambiente é muito quente?</span>
            </h2>
          </legend>
          <Botoes responder={responder} campo="calor" atual={r.calor} cols={2} opcoes={[{ valor: 'sim', rotulo: 'Sim' }, { valor: 'nao', rotulo: 'Não' }]} />
        </fieldset>
      )}

      {tela.id === 'incomodos' && (
        <Incomodos
          ref={foco}
          selecionados={r.incomodos ?? []}
          onConfirmar={(lista) => responder('incomodos', lista)}
          onMudar={(lista) => setR((atual) => ({ ...atual, incomodos: lista }))}
        />
      )}

      <div className="mt-8 flex items-center justify-between">
        {passo > 0 ? (
          <button type="button" onClick={voltar} className="inline-flex min-h-11 items-center font-display text-sm font-bold text-ink-2 underline underline-offset-4">
            <span aria-hidden="true">←</span> Voltar
          </button>
        ) : (
          <span className="text-sm text-ink-3">Leva menos de 1 minuto. Resultado gratuito, sem cadastro.</span>
        )}
      </div>
      </fieldset>
    </div>
  )
}

/* ------------------------------------------------------------- incômodos */


const INCOMODOS: { valor: Incomodo; icone?: React.ReactNode }[] = [
  { valor: 'peso' },
  { valor: 'calor', icone: <IconeCalor className="h-5 w-5" /> },
  { valor: 'cansaco', icone: <IconeCaminhada className="h-5 w-5" /> },
  { valor: 'dor' },
  { valor: 'duro' },
  { valor: 'escorregar' },
  { valor: 'molhar', icone: <IconeAgua className="h-5 w-5" /> },
  { valor: 'biqueira' },
  { valor: 'higiene' },
  { valor: 'nenhum' },
]

const Incomodos = forwardRef<HTMLHeadingElement, { selecionados: Incomodo[]; onConfirmar: (l: Incomodo[]) => void; onMudar: (l: Incomodo[]) => void }>(
  function Incomodos({ selecionados, onConfirmar, onMudar }, ref) {
    const [lista, setLista] = useState<Incomodo[]>(selecionados)
    // As marcações ficam guardadas mesmo sem confirmar: Voltar e avançar de
    // novo zerava a lista, e "Ver meu resultado" saía com "nenhum" (QA de 09/12).
    const primeira = useRef(true)
    useEffect(() => {
      if (primeira.current) {
        primeira.current = false
        return
      }
      onMudar(lista)
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [lista])
    // O segundo toque de um duplo toque na pergunta anterior caía aqui e
    // marcava um incômodo que a pessoa nem viu (QA de 03/12). A trava de
    // 450ms das respostas não cobria esta tela.
    const montou = useRef(Date.now())
    function alternar(v: Incomodo) {
      // 1,6 s desde 21/12, como as respostas.
      if (Date.now() - montou.current < 1600) return
      setLista((atual) => {
        if (v === 'nenhum') return atual.includes('nenhum') ? [] : ['nenhum']
        const sem = atual.filter((i) => i !== 'nenhum')
        return sem.includes(v) ? sem.filter((i) => i !== v) : [...sem, v]
      })
    }
    return (
      <fieldset>
        <legend className="w-full">
          <h2 id="pergunta" ref={ref} tabIndex={-1} className="flex scroll-mt-4 items-start gap-3 text-[length:min(1.5rem,calc(7vw+0.5rem))] focus:outline-none sm:text-3xl">
            <span className="mt-1 hidden shrink-0 text-tower-red min-[24rem]:block"><IconeConforto /></span>
            <span>O que mais incomoda em calçado de trabalho?</span>
          </h2>
          <p className="mt-2 text-sm text-ink-3">Pode escolher mais de um. Última pergunta.</p>
        </legend>
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          {INCOMODOS.map((o) => {
            const ativo = lista.includes(o.valor)
            return (
              <button
                key={o.valor}
                type="button"
                aria-pressed={ativo}
                onClick={() => alternar(o.valor)}
                // Enter segurado alternava a cada repetição e o estado final
                // era sorte (QA de 12/12): a repetição da tecla não conta.
                onKeyDown={(e) => {
                  if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault()
                }}
                className={`flex min-h-[3.25rem] w-full items-center gap-3 border px-5 py-3 text-left font-display text-[1rem] font-semibold transition-colors ${
                  ativo ? 'border-ink bg-ink text-paper' : 'border-rule-strong bg-paper hover:border-ink hover:bg-paper-2'
                }`}
              >
                <span className={`flex h-5 w-5 shrink-0 items-center justify-center border ${ativo ? 'border-paper bg-paper text-ink' : 'border-campo'}`} aria-hidden="true">
                  {ativo && <svg viewBox="0 0 12 12" className="h-3 w-3"><path d="M2 6l3 3 5-6" fill="none" stroke="currentColor" strokeWidth="2" /></svg>}
                </span>
                {ROTULO_INCOMODO[o.valor].charAt(0).toUpperCase() + ROTULO_INCOMODO[o.valor].slice(1)}
              </button>
            )
          })}
        </div>
        <button
          type="button"
          onClick={() => onConfirmar(lista.length ? lista : ['nenhum'])}
          className="btn btn-red mt-6"
        >
          Ver meu resultado <IconeSeta />
        </button>
      </fieldset>
    )
  },
)

/* -------------------------------------------------------------- resultado */

function Resultado({
  r,
  refazer,
  copiado,
  setCopiado,
  rolar,
  tamanho,
}: {
  r: Respostas
  refazer: () => void
  copiado: boolean
  setCopiado: (v: boolean) => void
  rolar: boolean
  tamanho: boolean
}) {
  const res = useMemo(() => calcular(r), [r])
  const b2b = r.para === 'equipe'
  const mensagem = useMemo(() => mensagemWhatsApp(r, res), [r, res])
  const ultimoEnvio = useRef(0)
  const linkZap = linkWhatsApp('ferramenta-calcado', mensagem.length > LIMITE_MENSAGEM ? undefined : mensagem)
  const foco = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    // Link compartilhado (rolar=false): o foco ia para o título fora da tela e
    // o primeiro Tab pulava o "Pular para o conteúdo" e o menu (QA de 18/12).
    if (rolar && foco.current) {
      foco.current.focus({ preventScroll: true })
      rolarAte(foco.current)
    }
    // Estado na URL, para o botão de compartilhar e para voltar depois.
    const qs = serializar(r)
    window.history.replaceState(null, '', `${CAMINHO}?${qs}`)
  }, [r])

  const relogioCopia = useRef(0)
  async function compartilhar() {
    // Duplo toque abria a folha e ainda copiava, anunciando "Link do resultado
    // copiado." (5 de 5, QA de 30/12): trava de 1 s, como na botina.
    if (Date.now() - ultimoCompartilhar < 1000) return
    ultimoCompartilhar = Date.now()
    rastrearCta('compartilhar-resultado', CAMINHO)
    const url = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Meu perfil de calçado profissional', url })
        return
      }
    } catch (e) {
      // Cancelar a folha (AbortError) ou tocar de novo com ela aberta
      // (InvalidStateError) não é pedido de cópia; outra recusa cai no copiar.
      const nome = (e as { name?: string } | null)?.name
      if (nome === 'AbortError' || nome === 'InvalidStateError') return
    }
    try {
      await navigator.clipboard.writeText(url)
      // A segunda cópia não era anunciada (texto igual) e o aviso sumia 2,5 s
      // depois da PRIMEIRA (QA de 21/12): limpa, reinicia o tempo e repõe.
      setCopiado(false)
      window.clearTimeout(relogioCopia.current)
      relogioCopia.current = window.setTimeout(() => {
        setCopiado(true)
        relogioCopia.current = window.setTimeout(() => setCopiado(false), 2500)
      }, 100)
    } catch {
      window.prompt('Copie o link:', url)
    }
  }

  const cartao = 'border border-rule bg-paper p-[min(1.25rem,4vw)]'

  return (
    <div className="max-w-3xl hyphens-auto [overflow-wrap:anywhere]" data-ferramenta={FERRAMENTA} data-resultado={res.familia.chave}>
      <p className="eyebrow eyebrow-red">Seu perfil de calçado</p>
      <h2 ref={foco} tabIndex={-1} className="mt-3 scroll-mt-4 text-[length:min(1.5rem,calc(7vw+0.5rem))] focus:outline-none sm:text-3xl lg:text-4xl [@media(min-height:40rem)]:scroll-mt-28">
        {res.insuficiente ? 'Seu cenário precisa de uma avaliação mais específica' : res.familia.nome}
      </h2>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-2">
        {res.insuficiente
          ? 'Com atividade fora da lista e as perguntas de risco sem resposta, qualquer orientação seria chute. O caminho mais curto é contar o que você faz para a gente responder com base no risco real.'
          : res.familia.frase}
      </p>
      {!res.insuficiente && (
        <p className="mt-3 text-sm text-ink-3">
          Pelas características informadas, este é o tipo de calçado que merece ser avaliado. O modelo definitivo depende do risco real da atividade, do CA e da especificação do fabricante.
        </p>
      )}

      {res.alertas.length > 0 && (
        <ul className="mt-8 space-y-3">
          {res.alertas.map((a) => (
            <li key={a} className="border-l-4 border-tower-red bg-tower-red-soft px-5 py-4 text-[0.95rem] leading-relaxed">
              {a}
            </li>
          ))}
        </ul>
      )}

      {!res.insuficiente && (
        <>
          <h3 className="mt-10 eyebrow">Características que vale procurar</h3>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              { rotulo: 'Formato', item: res.formato, icone: <IconeConforto className="h-5 w-5" /> },
              { rotulo: 'Biqueira', item: res.biqueira, icone: <IconeImpacto className="h-5 w-5" /> },
              { rotulo: 'Solado', item: res.solado, icone: <IconeOleo className="h-5 w-5" /> },
              { rotulo: 'Cabedal', item: res.cabedal, icone: <IconeQuimico className="h-5 w-5" /> },
              { rotulo: 'Água', item: res.agua, icone: <IconeAgua className="h-5 w-5" /> },
              { rotulo: 'Conforto', item: res.conforto, icone: <IconeCaminhada className="h-5 w-5" /> },
            ].map(({ rotulo, item, icone }) => (
              <div key={rotulo} className={cartao}>
                <p className="flex items-center gap-2 eyebrow">
                  <span className="text-tower-red">{icone}</span>
                  {rotulo}
                </p>
                <p className="mt-2 font-display text-lg font-bold leading-snug">{item.nome}</p>
                <p className="mt-2 text-[0.92rem] leading-relaxed text-ink-2">{item.frase}</p>
              </div>
            ))}
          </div>
        </>
      )}

      {res.porque.length > 0 && (
        <div className="mt-10">
          <h3 className="eyebrow">Por que chegamos nisso</h3>
          <ul className="mt-4 divide-y divide-rule border-y border-rule">
            {res.porque.map((p) => (
              <li key={p} className="flex gap-4 py-4">
                <span className="mt-2 block h-1.5 w-1.5 shrink-0 rounded-full bg-tower-red" />
                <span className="text-[0.95rem] leading-relaxed">{p}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {res.confirmar.length > 0 && (
        <div className="mt-10 border border-rule bg-paper-2 p-6">
          <h3 className="eyebrow">O que confirmar antes de comprar</h3>
          <p className="mt-2 text-sm text-ink-3">Você respondeu “não sei” nestes pontos. Nenhum deles é culpa sua: são justamente os que se confirmam com quem faz a avaliação de riscos.</p>
          <ul className="mt-4 space-y-3">
            {res.confirmar.map((c) => (
              <li key={c} className="flex gap-3 text-[0.95rem] leading-relaxed">
                <span className="mt-0.5 font-display text-xs font-bold text-tower-red" aria-hidden="true">?</span>
                {c}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* CTA principal */}
      <div className="mt-10 band-ink p-[min(1.5rem,5vw)] sm:p-8">
        <h3 className="text-xl sm:text-2xl">
          {b2b ? 'Vai comprar para a equipe?' : 'Ficou em dúvida entre dois modelos?'}
        </h3>
        <p className="mt-3 max-w-xl text-paper/80">
          {b2b
            ? 'A mensagem já vai com o perfil e o tamanho da equipe. A gente responde com as opções e ajuda a montar a grade de numeração.'
            : 'A mensagem já vai com o seu perfil inteiro. Quem responde é um dos dois sócios, e um deles é técnico de segurança do trabalho.'}
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <a
            href={linkZap}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-zap"
            onClick={(ev) => {
              // Duplo clique abria duas abas (QA de 03/12).
              if (Date.now() - ultimoEnvio.current < 1000) {
                ev.preventDefault()
                return
              }
              ultimoEnvio.current = Date.now()
              rastrearWhatsApp({
                contexto: 'ferramenta-calcado',
                pagina: CAMINHO,
                secao: b2b ? 'resultado-equipe' : 'resultado',
                publico: b2b ? 'b2b' : 'b2c',
                categoria: res.familia.chave,
              })
            }}
          >
            <IconeWhatsApp />
            {b2b ? 'Solicitar orçamento para minha equipe' : 'Falar com a Tower no WhatsApp'}
            <span className="sr-only">{b2b ? ' (WhatsApp, abre em nova aba)' : ' (abre em nova aba)'}</span>
          </a>
          {b2b && (
            <Link href={`/ferramentas/grade-de-numeracao/?calcado=${res.familia.chave}`} className="btn btn-linha" onClick={() => rastrearCta('montar-grade', CAMINHO)}>
              Montar grade de numeração
            </Link>
          )}
        </div>
        <details className="mt-5 text-xs text-paper/60">
          <summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4">Ver a mensagem que vai ser enviada</summary>
          <p className="mt-3 whitespace-pre-line italic leading-relaxed">{mensagem}</p>
        </details>
      </div>

      {/* Próximo passo da jornada: o tipo está escolhido, falta o número. A
          família vai na URL, e a calculadora a devolve na mensagem. */}
      {tamanho && (
        <Link
          href={`/ferramentas/tamanho-de-botina/?calcado=${res.familia.chave}`}
          onClick={() => rastrearCta('tamanho-de-botina', CAMINHO)}
          // Com texto a 200% a 320 px, a seta numa coluna própria deixava 92 px
          // para o texto, que quebrava sílaba por sílaba (QA de 12/12): o
          // espaçamento tem teto pela largura e a seta desce quando falta lugar.
          className="mt-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border border-rule bg-paper p-[min(1.25rem,4vw)] transition-colors hover:border-ink"
        >
          <span className="min-w-[min(100%,12rem)] flex-1 hyphens-auto">
            <span className="eyebrow block">Próximo passo</span>
            <span className="mt-2 block font-display text-lg font-bold">Qual numeração pedir? Calcule pelo seu pé</span>
          </span>
          <span aria-hidden="true">→</span>
        </Link>
      )}

      {/* Linhas reais */}
      {res.linhas.length > 0 && (
        <div className="mt-10">
          <h3 className="eyebrow">Linhas que a Tower trabalha nessa família</h3>
          <p className="mt-2 text-sm text-ink-3">O site não lista modelo nem CA: isso sai na conversa, com o risco da sua atividade na mão.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {res.linhas.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => rastrearCta(`linha-${l.rotulo.toLowerCase().replace(/\s/g, '-')}`, CAMINHO)}
                className={`${cartao} block transition-colors hover:border-ink`}
              >
                <p className="font-display text-lg font-bold">{l.rotulo} <span aria-hidden="true">→</span></p>
                <p className="mt-2 text-[0.92rem] leading-relaxed text-ink-2">{l.frase}</p>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Leituras e atividade */}
      {(res.leituras.length > 0 || res.paginaAtividade) && (
        <div className="mt-10">
          <h3 className="eyebrow">Para entender melhor cada escolha</h3>
          <ul className="mt-4 flex flex-wrap gap-2">
            {[...(res.paginaAtividade ? [res.paginaAtividade] : []), ...res.leituras]
              // A página da atividade pode repetir uma leitura (área elétrica): uma vez só (QA de 06/12).
              .filter((l, i, todas) => todas.findIndex((x) => x.href === l.href) === i)
              .map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="inline-block border border-rule-strong px-4 py-3 font-display text-[0.8rem] font-semibold transition-colors hover:border-ink hover:bg-paper-2">
                  {l.rotulo}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Cross-sell honesto */}
      {res.outrasProtecoes.length > 0 && (
        <div className="mt-10 border-t border-rule pt-8">
          <h3 className="eyebrow">Além do calçado</h3>
          <p className="mt-2 max-w-xl text-[0.95rem] text-ink-2">
            Atividades com o perfil de {ROTULO_ATIVIDADE[r.atividade].toLowerCase()} costumam envolver outras categorias de proteção. Isto não é lista obrigatória: é o que vale olhar.
          </p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {res.outrasProtecoes.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="inline-block border border-rule-strong px-4 py-3 font-display text-[0.8rem] font-semibold transition-colors hover:border-ink hover:bg-paper-2">
                  {l.rotulo}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/encontrar-epi/" className="inline-block border border-ink bg-ink px-4 py-3 font-display text-[0.8rem] font-semibold text-paper">
                Descobrir outros EPIs para minha atividade
              </Link>
            </li>
          </ul>
        </div>
      )}

      <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-rule pt-6">
        <button type="button" onClick={compartilhar} className="inline-flex min-h-11 items-center font-display text-sm font-bold underline underline-offset-4">
          {copiado ? 'Link copiado' : 'Compartilhar meu resultado'}
        </button>
        <span role="status" className="sr-only">{copiado ? 'Link do resultado copiado.' : ''}</span>
        <button type="button" onClick={refazer} className="inline-flex min-h-11 items-center font-display text-sm font-bold text-ink-2 underline underline-offset-4">
          Refazer o teste
        </button>
      </div>
    </div>
  )
}

/**
 * A ancoragem de rolagem do navegador compensava a troca de tela: a página
 * pulava até 570 px e voltava em ~25 quadros a cada resposta (69 de 81, QA de
 * 24/12), como já fazia no "Outro" (QA de 12/12). Desligada até a tela nova
 * montar e a rolagem da ferramenta assumir.
 */
function semAncora() {
  const html = document.documentElement
  html.style.overflowAnchor = 'none'
  window.clearTimeout(relogioAncora)
  relogioAncora = window.setTimeout(() => (html.style.overflowAnchor = ''), 300)
}
let relogioAncora = 0

let ultimoCompartilhar = 0
