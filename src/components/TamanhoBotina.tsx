'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { IlustracaoMedida } from '@/components/IlustracaoMedida'
import { IconeSeta, IconeWhatsApp } from '@/components/Icones'
import { linkWhatsApp, LIMITE_MENSAGEM } from '@/lib/whatsapp'
import {
  rastrearCta,
  rastrearFerramenta,
  rastrearFerramentaAjuda,
  rastrearFerramentaConcluida,
  rastrearFerramentaIniciada,
  rastrearFerramentaMedidaInvalida,
  rastrearFerramentaReiniciada,
  rastrearFerramentaResultado,
  rastrearWhatsApp,
} from '@/lib/analytics'
import {
  desserializar,
  estimar,
  foraDaGrade,
  metadeForaDaGrade,
  formatarCm,
  GRADE_MAX,
  GRADE_MIN,
  lerMedida,
  maiorPe,
  mensagemWhatsApp,
  MODELOS_UTILIZAVEIS,
  NOME_FAMILIA,
  ORIENTACAO_LARGURA,
  serializar,
  textoCompartilhar,
  textoEstimativa,
  type Estado,
  type FamiliaOrigem,
  type Largura,
  type Leitura,
  type Para,
} from '@/lib/tamanho-calcado'

/**
 * Calculadora de tamanho de botina.
 *
 * Três etapas, e a pessoa sabe em qual está: medir, informar, resultado. A
 * primeira ensina antes de pedir o número — quem digita a numeração do tênis
 * no campo de centímetros é o erro que a ferramenta existe para evitar.
 *
 * Modo rápido primeiro: um campo e um botão. Os dois pés, a largura e o
 * "para quem" são opcionais e não atrasam o resultado. Nenhum dado pessoal
 * é pedido antes, durante ou depois.
 */

const FERRAMENTA = 'tamanho-botina'
const CAMINHO = '/ferramentas/tamanho-de-botina/'

type Etapa = 'medir' | 'informar' | 'resultado'
const ETAPAS: { id: Etapa; rotulo: string }[] = [
  { id: 'medir', rotulo: 'Medir' },
  { id: 'informar', rotulo: 'Informar' },
  { id: 'resultado', rotulo: 'Resultado' },
]

const PAGINA_FAMILIA: Record<FamiliaOrigem, { href: string; rotulo: string }> = {
  seguranca: { href: '/calcados/seguranca/', rotulo: 'Calçados de segurança' },
  ocupacional: { href: '/calcados/ocupacionais/', rotulo: 'Calçados ocupacionais' },
  'bota-impermeavel': { href: '/conhecimento/bota-de-pvc-quando-e-a-resposta-certa/', rotulo: 'Quando a bota impermeável é a resposta' },
  confirmar: { href: '/calcados/comparativo/', rotulo: 'Ocupacional ou de segurança?' },
}

const MENSAGEM_ERRO: Record<Exclude<Leitura, { ok: true }>['erro'], string> = {
  vazio: 'Digite o comprimento do pé em centímetros.',
  formato: 'Confira a medida. Digite só o número, com até duas casas depois da vírgula, como 26,4.',
  fora: 'Confira a medida. Digite o comprimento do pé em centímetros — num pé adulto, fica entre 18 e 34 cm.',
  mm: 'Parece que a medida está em milímetros.',
}

// Piso em rem no tamanho: com teto só pela largura (8vw, 5vw), o valor digitado
// e o "cm" não cresciam com o texto ampliado (WCAG 1.4.4, QA de 26/12).
const CAMPO =
  'w-full min-w-0 border border-campo bg-paper px-[min(1rem,3vw)] py-3 font-display text-[max(1.25rem,min(1.875rem,8vw))] font-bold tabular-nums tracking-tight focus:border-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-ink'

/** Rolagem suave só para quem não pediu menos movimento (QA de 03/12). */
const suave = (): ScrollBehavior =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'

// Depois da primeira hidratação, a ferramenta monta de novo só por navegação
// dentro do site (Voltar, link com ?pe=), sem HTML de servidor para casar.
let jaHidratou = false
// Foco dado pela troca de etapa (não pelo toque): ver o efeito do título.
let focoDaEtapa = false

export function TamanhoBotina() {
  // Voltar de outra página montava a etapa "medir" e só depois trocava para o
  // resultado; a restauração de rolagem do navegador se guiava pelo conteúdo
  // de baixo e deixava a página 800 a 900 px abaixo, com o resultado inteiro
  // acima da tela (12 de 12, QA de 26/12; não era a ancoragem de rolagem: com
  // ela desligada pulava igual). Na navegação dentro do site, o resultado já
  // entra no primeiro desenho. Na primeira carga, o HTML do servidor manda.
  const [inicial] = useState(() =>
    typeof window !== 'undefined' && jaHidratou ? desserializar(window.location.search) : null,
  )
  const [etapa, setEtapa] = useState<Etapa>(inicial?.estado ? 'resultado' : 'medir')
  const [texto, setTexto] = useState('')
  const [doisPes, setDoisPes] = useState(false)
  const [textoEsq, setTextoEsq] = useState('')
  const [textoDir, setTextoDir] = useState('')
  const [para, setPara] = useState<Para | undefined>(inicial?.estado?.para)
  const [erro, setErro] = useState<{ campo: 'unico' | 'esq' | 'dir'; leitura: Exclude<Leitura, { ok: true }>; vez: number } | null>(null)
  const [estado, setEstado] = useState<Estado | null>(inicial?.estado ?? null)
  const [calcado, setCalcado] = useState<FamiliaOrigem | undefined>(inicial?.calcado)
  const [pes, setPes] = useState<{ esquerdo: number; direito: number } | null>(() => {
    const e = inicial?.estado
    return e && e.esquerdo !== undefined && e.direito !== undefined ? { esquerdo: e.esquerdo, direito: e.direito } : null
  })
  // Na navegação dentro do site não há HTML do servidor: já nasce pronto.
  const [pronto, setPronto] = useState(() => typeof window !== 'undefined' && jaHidratou)
  useEffect(() => {
    jaHidratou = true
    setPronto(true)
  }, [])
  const titulo = useRef<HTMLHeadingElement>(null)
  const interagiu = useRef(false)
  const iniciou = useRef(false)

  // Estado vindo da URL: link compartilhado, ou chegada pelo teste "Qual calçado".
  useEffect(() => {
    const { estado: e, calcado: c } = desserializar(window.location.search)
    if (c) setCalcado(c)
    if (e) {
      setEstado(e)
      if (e.esquerdo !== undefined && e.direito !== undefined) setPes({ esquerdo: e.esquerdo, direito: e.direito })
      setPara(e.para)
      setEtapa('resultado')
    } else if (window.location.search) {
      // Link inválido (?pe=260, ?PE=26…): a página abre no início e a URL sai
      // limpa, como no "Qual calçado" (QA de 05/12).
      const limpa = c ? `${CAMINHO}?calcado=${c}` : CAMINHO
      if (window.location.pathname + window.location.search !== limpa) window.history.replaceState(null, '', limpa + window.location.hash)
    }
  }, [])

  // Foco no título de cada etapa, para leitor de tela e teclado. Só rola a
  // página depois que a pessoa agiu; ao abrir por link, a página fica onde
  // o navegador a deixou.
  useEffect(() => {
    if (!interagiu.current) return
    const el = titulo.current
    if (!el) return
    // Na etapa de informar, o foco vai direto ao campo: o rótulo dele já diz
    // o que digitar, e quem usa teclado não precisa de um Tab a mais para
    // começar. Nas outras, vai ao título da etapa.
    const campo = etapa === 'informar' ? document.querySelector<HTMLInputElement>('#medida, #medida-esq') : null
    // Este foco é da troca de etapa, não do toque: o campo não centraliza.
    // Centralizado 250ms depois, ele desfazia a rolagem até o título, que
    // ficava parte acima da tela com texto a 200% a 320 e 360 px e no iPhone
    // 13 (9 de 42, QA de 01/01). O teclado só sobe com o toque no campo, e
    // aí o onFocus centraliza como antes.
    focoDaEtapa = true
    ;(campo ?? el).focus({ preventScroll: true })
    focoDaEtapa = false
    requestAnimationFrame(() => el.scrollIntoView({ block: 'start', behavior: suave() }))
  }, [etapa])

  // Duplo toque: o segundo caía na etapa nova, já montada no lugar do botão,
  // e marcava "Medi os dois pés" ou "Para uma equipe" sem a pessoa ver (QA de
  // 03/12; o "Qual calçado" tem a mesma guarda). Por 450ms depois de cada troca
  // de etapa, e também quando o erro aparece ou some e empurra o formulário
  // (QA de 05/12), a ferramenta engole toque, clique e Enter/Espaço. Engolir,
  // e não pointer-events:none: o toque atravessava para fora da ferramenta e
  // tirava o foco do campo.
  const raiz = useRef<HTMLDivElement>(null)
  const travadaAte = useRef(0)
  const travar = (ms = 1600) => {
    // 650ms: a rolagem suave da troca de etapa dura ~450ms, e um toque logo
    // depois ainda caía em outro controle (QA de 08/12). 1,2 s desde 20/12: um
    // clique sem pressa (650–1500 ms) depois de "Começar", "Medir novamente" ou
    // "Usar 26,4 cm" marcava "Medi os dois pés"; no celular, depois de "Já sei",
    // caía em "Ver como medir". 1,6 s, a mesma trava da grade: com 1,2 s um
    // toque a 1,4 s ainda caía na caixa dos dois pés.
    travadaAte.current = performance.now() + ms
  }
  useEffect(() => {
    const engolir = (ev: Event) => {
      // Tecla segurada repete sozinha e vencia a trava (QA de 08/12): a
      // repetição automática dentro da ferramenta nunca vale.
      if (ev instanceof KeyboardEvent && ev.repeat && (ev.key === 'Enter' || ev.key === ' ')) {
        if (ev.target instanceof Node && raiz.current?.contains(ev.target)) {
          ev.preventDefault()
          ev.stopPropagation()
        }
        return
      }
      if (performance.now() >= travadaAte.current) return
      // Durante a trava, o toque é engolido em qualquer lugar: a rolagem da
      // troca de etapa tirava o ponto sob o dedo de dentro da ferramenta.
      if (ev instanceof KeyboardEvent && (!(ev.target instanceof Node) || !raiz.current?.contains(ev.target))) return
      if (ev instanceof KeyboardEvent && ev.key !== 'Enter' && ev.key !== ' ') return
      ev.preventDefault()
      ev.stopPropagation()
    }
    const tipos = ['pointerdown', 'mousedown', 'click', 'keydown'] as const
    tipos.forEach((t) => window.addEventListener(t, engolir, true))
    return () => tipos.forEach((t) => window.removeEventListener(t, engolir, true))
  }, [])
  const primeiraEtapa = useRef(true)
  useEffect(() => {
    if (primeiraEtapa.current) {
      primeiraEtapa.current = false
      return
    }
    // Abrir por link também troca de etapa (para o resultado), e a trava
    // engolia o primeiro toque de quem já estava na página (QA de 08/12).
    if (!interagiu.current) return
    travar()
  }, [etapa])

  function irPara(e: Etapa) {
    interagiu.current = true
    setEtapa(e)
  }

  function comecar() {
    if (!iniciou.current) {
      iniciou.current = true
      rastrearFerramentaIniciada(FERRAMENTA)
    }
    irPara('informar')
  }

  function reverMedicao() {
    rastrearFerramentaAjuda(FERRAMENTA)
    irPara('medir')
  }

  function falhar(campo: 'unico' | 'esq' | 'dir', leitura: Exclude<Leitura, { ok: true }>) {
    // O erro entra acima do botão e o foco no campo rola a página até ~1 s
    // depois: um segundo toque sem pressa caía em "Para uma equipe", na caixa
    // dos dois pés ou em "Ver como medir" (QA de 17/12). Trava de 1,3 s, e de
    // 1,7 s desde 20/12: no computador, um clique a 1350–1500 ms ainda caía em
    // "Para uma equipe".
    travar(1700)
    // vez muda a cada tentativa: o alerta remonta e o leitor de tela anuncia
    // de novo o mesmo erro (QA de 11/12).
    setErro({ campo, leitura, vez: Date.now() })
    rastrearFerramentaMedidaInvalida(FERRAMENTA, leitura.erro)
    const id = campo === 'unico' ? 'medida' : campo === 'esq' ? 'medida-esq' : 'medida-dir'
    // focus() sozinho concorria com a rolagem suave do Tab e deixava o campo
    // fora da tela no celular deitado (QA de 08/12): foca sem rolar e rola
    // até ele.
    const el = document.getElementById(id)
    // Pelo Enter (ou "Concluído" no celular) o foco já estava no campo, o
    // focus() não disparava o onFocus que leva a mensagem à tela, e com texto
    // a 200% o erro e o "Usar 26,4 cm" ficavam abaixo dela (0 de 23, QA de
    // 30/12): o mesmo ajuste roda por um focusin sintético.
    const jaFocado = document.activeElement === el
    el?.focus({ preventScroll: true })
    el?.scrollIntoView({ block: 'nearest', behavior: 'auto' })
    if (jaFocado) el?.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
  }

  function calcular(ev: React.FormEvent) {
    ev.preventDefault()
    let cm: number
    let medidas: { esquerdo: number; direito: number } | null = null
    if (doisPes) {
      const a = lerMedida(textoEsq)
      if (!a.ok) return falhar('esq', a)
      const b = lerMedida(textoDir)
      if (!b.ok) return falhar('dir', b)
      medidas = { esquerdo: a.cm, direito: b.cm }
      cm = maiorPe(a.cm, b.cm).maior
    } else {
      const l = lerMedida(texto)
      if (!l.ok) return falhar('unico', l)
      cm = l.cm
    }
    setErro(null)
    setPes(medidas)
    const novo: Estado = medidas ? { cm, ...medidas, para, calcado } : { cm, para, calcado }
    setEstado(novo)
    if (!iniciou.current) {
      iniciou.current = true
      rastrearFerramentaIniciada(FERRAMENTA)
    }
    const e = estimar(cm)
    rastrearFerramentaConcluida('estimativa-geral', FERRAMENTA)
    rastrearFerramentaResultado(FERRAMENTA, 'estimativa-geral', para === 'equipe' ? 'b2b' : 'b2c', {
      numero: textoEstimativa(e),
      dois_pes: Boolean(medidas),
      origem: calcado ? 'qual-calcado' : 'direto',
    })
    irPara('resultado')
  }

  function aceitarSugestao(campo: 'unico' | 'esq' | 'dir', cm: number) {
    travar()
    const v = formatarCm(cm)
    if (campo === 'unico') setTexto(v)
    else if (campo === 'esq') setTextoEsq(v)
    else setTextoDir(v)
    setErro(null)
    // O botão "Usar X cm" some junto com o erro; sem isto o foco caía no
    // body e quem usa teclado ou leitor de tela recomeçava do topo.
    const id = campo === 'unico' ? 'medida' : campo === 'esq' ? 'medida-esq' : 'medida-dir'
    requestAnimationFrame(() => document.getElementById(id)?.focus())
  }

  function refazer() {
    rastrearFerramentaReiniciada(FERRAMENTA)
    setEstado(null)
    setPes(null)
    setTexto('')
    setTextoEsq('')
    setTextoDir('')
    setErro(null)
    if (window.location.search) {
      // Preserva só a origem do teste de calçado; a medida sai da URL.
      window.history.replaceState(null, '', calcado ? `${CAMINHO}?calcado=${calcado}` : CAMINHO)
    }
    irPara('informar')
  }

  const indice = ETAPAS.findIndex((x) => x.id === etapa)

  return (
    <div ref={raiz} className="max-w-3xl hyphens-auto" data-ferramenta={FERRAMENTA}>
      {/* Antes da hidratação, o toque em "Já sei" se perdia sem aviso (5 de 5
          no Pixel 7 com 3G, QA de 30/12): os controles ficam desativados até
          o React assumir, como no orçamento. */}
      <fieldset disabled={!pronto} aria-busy={!pronto} className="m-0 min-w-0 border-0 p-0">
      {/* Três etapas. A lista é a navegação visual; o anúncio é o parágrafo. */}
      <ol className="mb-8 grid grid-cols-3 gap-2" aria-label="Etapas da calculadora">
        {ETAPAS.map((x, i) => (
          <li key={x.id} className="min-w-0" aria-current={i === indice ? 'step' : undefined}>
            <span className={`block h-1 ${i <= indice ? 'bg-tower-red' : 'bg-rule'}`} aria-hidden="true" />
            <span className={`mt-2 block font-display text-sm font-bold [overflow-wrap:anywhere] ${i === indice ? 'text-ink' : 'text-ink-3'}`}>
              {i + 1}. {x.rotulo}
            </span>
          </li>
        ))}
      </ol>
      <p className="sr-only" aria-live="polite">
        Etapa {indice + 1} de 3: {ETAPAS[indice].rotulo}
        {/* O número não era anunciado: só "Etapa 3 de 3: Resultado" (QA de 14/12). */}
        {etapa === 'resultado' && estado ? `. Numeração estimada: ${textoEstimativa(estimar(estado.cm))}.` : ''}
      </p>

      {calcado && etapa !== 'resultado' && (
        <p className="mb-6 border-l-4 border-ink bg-paper-2 px-4 py-3 text-[0.92rem]">
          Você veio do teste de calçado, com resultado <strong>{NOME_FAMILIA[calcado]}</strong>. Falta a numeração.
        </p>
      )}

      {etapa === 'medir' && (
        <section aria-labelledby="etapa">
          <h2 id="etapa" ref={titulo} tabIndex={-1} className="text-2xl outline-none sm:text-3xl">
            Como medir o seu pé
          </h2>
          <p className="mt-3 text-ink-2">
            Não precisa saber a sua numeração atual. Você só precisa medir o pé — e medir é mais
            confiável do que partir do número do tênis, que muda de marca para marca.
          </p>
          {/* Atalho para quem já mediu: no celular, o botão do fim da etapa
              fica duas telas abaixo, depois da ilustração e dos passos. */}
          <button
            type="button"
            onClick={comecar}
            className="mt-4 inline-flex min-h-11 items-center gap-2 font-display text-sm font-bold text-tower-red-deep underline underline-offset-4"
          >
            Já sei quanto mede meu pé <IconeSeta />
          </button>

          <div className="mt-6 grid items-start gap-6 md:grid-cols-[1.1fr_1fr]">
            <IlustracaoMedida className="w-full border border-rule bg-paper-2 p-2" />
            <ol className="space-y-3 text-[0.98rem] leading-relaxed">
              {[
                'Coloque uma folha no chão, encostada na parede.',
                'Fique em pé sobre a folha, com a meia que você usa no trabalho.',
                'Encoste o calcanhar na parede.',
                'Marque no papel a ponta do dedo mais longo — que nem sempre é o dedão.',
                'Meça, em centímetros, da parede até a marca.',
                'Repita no outro pé. Vale a medida do maior.',
              ].map((p, i) => (
                <li key={p} className="flex gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center bg-ink font-display text-sm font-bold text-paper">
                    {i + 1}
                  </span>
                  <span>{p}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-6 border-l-4 border-tower-red bg-tower-red-soft px-5 py-4 text-[0.95rem] leading-relaxed">
            <strong>Quando medir:</strong> no fim do dia, em pé, com o peso nos dois pés. O pé incha ao
            longo do dia e se alonga quando recebe o peso do corpo; medido de manhã e sentado, sai menor
            do que vai estar no fim do turno.
          </div>

          <button type="button" onClick={comecar} className="btn btn-red mt-8 w-full sm:w-auto">
            Começar: já medi o pé <IconeSeta />
          </button>
        </section>
      )}

      {etapa === 'informar' && (
        <section aria-labelledby="etapa">
          <h2 id="etapa" ref={titulo} tabIndex={-1} className="text-2xl outline-none sm:text-3xl">
            Quanto mede o seu maior pé?
          </h2>

          <form onSubmit={calcular} noValidate className="mt-6 max-w-md">
            {!doisPes ? (
              <Campo
                id="medida"
                rotulo="Comprimento do maior pé"
                valor={texto}
                aoMudar={(v) => {
                  setTexto(v)
                  if (erro) setErro(null)
                }}
                erro={erro?.campo === 'unico' ? erro.leitura : null}
                vez={erro?.vez ?? 0}
                aoAceitar={(cm) => aceitarSugestao('unico', cm)}
              />
            ) : (
              <div className="grid gap-5 sm:grid-cols-2">
                <Campo
                  id="medida-esq"
                  rotulo="Pé esquerdo"
                  valor={textoEsq}
                  aoMudar={(v) => {
                    setTextoEsq(v)
                    if (erro) setErro(null)
                  }}
                  erro={erro?.campo === 'esq' ? erro.leitura : null}
                vez={erro?.vez ?? 0}
                  aoAceitar={(cm) => aceitarSugestao('esq', cm)}
                />
                <Campo
                  id="medida-dir"
                  rotulo="Pé direito"
                  valor={textoDir}
                  aoMudar={(v) => {
                    setTextoDir(v)
                    if (erro) setErro(null)
                  }}
                  erro={erro?.campo === 'dir' ? erro.leitura : null}
                vez={erro?.vez ?? 0}
                  aoAceitar={(cm) => aceitarSugestao('dir', cm)}
                />
              </div>
            )}

            <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-[0.95rem]">
              <input
                type="checkbox"
                checked={doisPes}
                onChange={(e) => {
                  // Marcar ou desmarcar muda o formulário de altura: o segundo
                  // toque caía em "Calcular" ou no "Pé direito" (QA de 08/12).
                  travar()
                  setDoisPes(e.target.checked)
                  // O campo que entra ou sai acima empurra a caixa para fora da
                  // tela com texto ampliado (QA de 08/12): ela volta à vista.
                  // A trava não bastava: depois dela, o toque seguinte caía em
                  // "Calcular", que subia para o lugar da caixa, e calculava com
                  // a medida antiga do campo único (QA de 11/12). A página rola
                  // o quanto o formulário mudou e a caixa fica sob o dedo.
                  const caixa = e.currentTarget
                  const antes = caixa.getBoundingClientRect().top
                  requestAnimationFrame(() => {
                    const delta = caixa.getBoundingClientRect().top - antes
                    if (delta) window.scrollBy({ top: delta, behavior: 'instant' })
                    caixa.scrollIntoView({ block: 'nearest', behavior: 'auto' })
                  })
                  setErro(null)
                }}
                className="h-5 w-5 accent-[var(--color-ink)]"
              />
              Medi os dois pés e deram medidas diferentes
            </label>

            <fieldset className="mt-5">
              <legend className="font-display text-sm font-bold">A compra é para: <span className="font-normal text-ink-3">(opcional)</span></legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {(
                  [
                    ['mim', 'Para mim'],
                    ['equipe', 'Para uma equipe'],
                  ] as [Para, string][]
                ).map(([v, r]) => (
                  <label
                    key={v}
                    className={`relative flex min-h-11 cursor-pointer items-center gap-2 border px-4 font-display text-sm font-semibold ${
                      para === v ? 'border-ink bg-ink text-paper' : 'border-rule-strong bg-paper hover:border-ink'
                    }`}
                  >
                    <input
                      type="radio"
                      name="para"
                      value={v}
                      checked={para === v}
                      onChange={() => setPara(v)}
                      className="sr-only"
                    />
                    {r}
                  </label>
                ))}
              </div>
            </fieldset>

            <button type="submit" className="btn btn-red mt-7 w-full text-base">
              Calcular meu tamanho
            </button>
          </form>

          <button
            type="button"
            onClick={reverMedicao}
            className="mt-4 inline-flex min-h-11 items-center text-sm underline underline-offset-4 hover:text-tower-red"
          >
            Ainda não mediu? Ver como medir
          </button>
        </section>
      )}

      {etapa === 'resultado' && estado && (
        <Resultado
          estado={estado}
          pes={pes}
          titulo={titulo}
          refazer={refazer}
          aoMudarLargura={(l) => {
            rastrearFerramenta('largura', l, FERRAMENTA)
            setEstado({ ...estado, largura: l })
          }}
        />
      )}
      </fieldset>
    </div>
  )
}

/* ------------------------------------------------------------------ campo */

function Campo({
  id,
  rotulo,
  valor,
  aoMudar,
  erro,
  vez,
  aoAceitar,
  autoFocus,
}: {
  id: string
  rotulo: string
  valor: string
  aoMudar: (v: string) => void
  erro: Exclude<Leitura, { ok: true }> | null
  vez: number
  aoAceitar: (cm: number) => void
  autoFocus?: boolean
}) {
  const dica = `${id}-dica`
  const msg = `${id}-erro`
  return (
    <div>
      <label htmlFor={id} className="block font-display text-sm font-bold">
        {rotulo}, em centímetros
      </label>
      <div className="mt-2 flex items-stretch">
        <input
          id={id}
          name={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          placeholder="26,4"
          value={valor}
          onChange={(e) => aoMudar(e.target.value)}
          onFocus={(e) => {
            // No celular o teclado sobe por cima da metade de baixo da tela.
            // Centralizar o campo deixa o botão de calcular à vista.
            const el = e.currentTarget
            if (focoDaEtapa) return
            // Celular deitado passa de 768 px de largura e ficava de fora: o
            // campo com o erro saía 13 px abaixo da tela (QA de 14/12).
            // Com erro, o campo vai ao topo: centralizado, a mensagem e o
            // "Usar 26,4 cm" ficavam abaixo da tela com texto a 200% (até 279 px
            // a 320 px, QA de 17/12).
            // 768 exatos (tablet em pé) ficava de fora (QA de 26/12).
            if (window.innerWidth <= 768 || window.innerHeight < 500)
              setTimeout(() => {
                const comErro = el.getAttribute('aria-invalid') === 'true'
                const aviso = comErro ? document.getElementById(msg) : null
                if (!aviso) {
                  el.scrollIntoView({ block: 'center', behavior: suave() })
                  return
                }
                // Campo no topo; se o campo, a dica e a mensagem não cabem
                // juntos, o fim da mensagem manda: deitado com texto a 200% o
                // "Usar 26,4 cm" ficava abaixo da tela (QA de 20/12).
                // A folga desconta o cabeçalho fixo e a folga de rolagem do
                // site, e o topo é o do rótulo: só com a margem do campo (0),
                // campo e rótulo iam para baixo do cabeçalho no celular em pé
                // (108 de 108 com erro, QA de 23/12).
                const cabecalho = document.querySelector('header')
                const fixo = cabecalho && getComputedStyle(cabecalho).position === 'sticky' ? cabecalho.getBoundingClientRect().height : 0
                const folga = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
                const margem = Math.max(fixo, folga) + 8
                const rotulo = el.id ? document.querySelector(`label[for="${el.id}"]`) : null
                const acima = rotulo && rotulo.getBoundingClientRect().top < el.getBoundingClientRect().top ? rotulo : el
                const topo = acima.getBoundingClientRect().top + window.scrollY - margem
                const fim = aviso.getBoundingClientRect().bottom + window.scrollY + 8
                const alvo = fim - topo > window.innerHeight ? fim - window.innerHeight : topo
                window.scrollTo({ top: alvo, behavior: suave() })
              }, 250)
          }}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? `${msg} ${dica}` : dica}
          autoFocus={autoFocus}
          className={`${CAMPO} ${erro ? 'border-tower-red' : ''}`}
        />
        <span className="flex items-center border border-l-0 border-rule-strong bg-paper-2 px-[min(1rem,3vw)] font-display text-[max(1rem,min(1.25rem,5vw))] font-bold text-ink-2" aria-hidden="true">
          cm
        </span>
      </div>
      <p id={dica} className="mt-2 text-sm text-ink-3">
        Pode usar vírgula ou ponto. Exemplo: 26,4.
      </p>
      {erro && (
        <div key={vez} id={msg} role="alert" className="mt-2 text-[0.95rem] font-semibold text-tower-red-deep">
          {MENSAGEM_ERRO[erro.erro]}
          {erro.erro === 'mm' && (
            <button
              type="button"
              onClick={() => aoAceitar(erro.sugestaoCm)}
              className="flex min-h-11 items-center underline underline-offset-4"
            >
              Usar {formatarCm(erro.sugestaoCm)} cm
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/* -------------------------------------------------------------- resultado */

function Resultado({
  estado,
  pes,
  titulo,
  refazer,
  aoMudarLargura,
}: {
  estado: Estado
  pes: { esquerdo: number; direito: number } | null
  titulo: React.RefObject<HTMLHeadingElement | null>
  refazer: () => void
  aoMudarLargura: (l: Largura) => void
}) {
  const [copia, setCopia] = useState<'' | 'ok' | 'falhou'>('')
  // O aviso fala do resultado copiado; mudou o resultado, o aviso sai.
  useEffect(() => setCopia(''), [estado])
  const ultimoEnvio = useRef(0)
  const e = estimar(estado.cm)
  const b2b = estado.para === 'equipe'
  const mensagem = mensagemWhatsApp(estado)
  const linkZap = linkWhatsApp('ferramenta-tamanho', mensagem.length > LIMITE_MENSAGEM ? undefined : mensagem)
  const dif = pes ? maiorPe(pes.esquerdo, pes.direito) : null
  const cm = formatarCm(estado.cm)

  // O resultado mora na URL: recarregar, voltar e compartilhar dão no mesmo.
  useEffect(() => {
    window.history.replaceState(null, '', `${CAMINHO}?${serializar(estado)}`)
  }, [estado])

  async function compartilhar() {
    // Duplo toque abria a folha de compartilhar e ainda copiava, anunciando
    // "Resultado copiado." (6 de 6 no Pixel 7, QA de 30/12): trava de 1 s,
    // como as outras saídas.
    if (Date.now() - ultimoCompartilhar < 1000) return
    ultimoCompartilhar = Date.now()
    rastrearCta('compartilhar-resultado', CAMINHO)
    const url = window.location.href
    const texto = textoCompartilhar(estado)
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Meu tamanho de botina', text: texto, url })
        return
      }
    } catch (e) {
      // Cancelar a folha (AbortError) ou tocar de novo com ela aberta
      // (InvalidStateError) não é pedido de cópia: copiava mesmo assim.
      const nome = (e as { name?: string } | null)?.name
      if (nome === 'AbortError' || nome === 'InvalidStateError') return
      // Outro erro (navegador que recusa): cai no copiar.
    }
    try {
      await navigator.clipboard.writeText(`${texto} ${url}`)
      // Limpa antes: a mesma frase de novo não seria anunciada (QA de 11/12).
      setCopia('')
      window.setTimeout(() => setCopia('ok'), 100)
    } catch {
      // Falhava calada (QA de 03/12); o orçamento já avisava desde 27/11.
      setCopia('')
      window.setTimeout(() => setCopia('falhou'), 100)
    }
  }

  return (
    <section aria-labelledby="etapa" data-resultado={e.tipo}>
      <div className="border border-ink bg-paper">
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-rule px-[min(1.5rem,5vw)] py-4">
          <h2 id="etapa" ref={titulo} tabIndex={-1} className="eyebrow scroll-mt-4 outline-none [@media(min-height:40rem)]:scroll-mt-28">
            Numeração estimada
          </h2>
          <span className="max-w-full border border-rule-strong px-2 py-1 font-display [overflow-wrap:anywhere] text-xs font-bold uppercase tracking-wide text-ink-2">
            Estimativa geral
          </span>
        </div>
        <div className="px-[min(1.5rem,5vw)] py-8 text-center sm:py-10">
          <p
            className={`font-display font-bold leading-none tracking-tight text-ink [overflow-wrap:normal] ${
              e.tipo === 'unico'
                ? 'text-[min(4.5rem,20vw)] sm:text-[min(6rem,20vw)]'
                : 'text-[min(3rem,13vw)] min-[360px]:text-[min(3.75rem,13vw)] sm:text-[min(4.5rem,13vw)]'
            }`}
            data-numero
          >
            {textoEstimativa(e)}
          </p>
          <p className="mt-4 font-display text-lg font-semibold">
            Seu pé: {cm} cm
            {dif && dif.lado !== 'iguais' && <span className="font-normal text-ink-2"> — o {dif.lado}, que é o maior</span>}
          </p>
        </div>
        <div className="border-t border-rule bg-paper-2 px-[min(1.5rem,5vw)] py-5 text-[0.98rem] leading-relaxed">
          {e.tipo === 'unico' ? (
            <p>
              Pela referência usada nesta ferramenta, {cm} cm corresponde aproximadamente ao{' '}
              <strong>{e.numero}</strong>. É um bom ponto de partida para a prova.
            </p>
          ) : (
            <p>
              Pela referência usada nesta ferramenta, {cm} cm fica <strong>entre o {e.de} e o {e.ate}</strong>.
              Vale provar os dois: nessa faixa, quem decide é a forma do modelo.
            </p>
          )}
          <p className="mt-2 text-ink-2">
            A forma muda entre marcas e modelos. Antes de comprar, confira a tabela do modelo ou prove.
          </p>
        </div>
      </div>

      {dif && dif.diferenca >= 0.5 && (
        <p className="mt-4 border-l-4 border-ink bg-paper-2 px-4 py-3 text-[0.95rem]">
          {/* "16,0 cm de diferença. É comum." com 18 e 34 cm (QA de 20/12). */}
          Seus pés têm {formatarCm(dif.diferenca)} cm de diferença.{' '}
          {dif.diferenca > 1 ? 'Antes de comprar, vale medir de novo os dois, para conferir.' : 'É comum.'} A numeração vem do
          maior, e a prova se faz com os dois pés calçados.
        </p>
      )}

      {foraDaGrade(e) && (
        <p className="mt-4 border-l-4 border-tower-red bg-tower-red-soft px-4 py-3 text-[0.95rem]">
          Essa numeração fica fora da grade de {GRADE_MIN} a {GRADE_MAX} do orçamento do site. Vale
          perguntar se o modelo que você procura é fabricado nela.
        </p>
      )}

      {metadeForaDaGrade(e) !== null && e.tipo !== 'unico' && (
        <p className="mt-4 border-l-4 border-tower-red bg-tower-red-soft px-4 py-3 text-[0.95rem]">
          O {metadeForaDaGrade(e)} fica fora da grade de {GRADE_MIN} a {GRADE_MAX} do orçamento do site.
          Vale provar o {metadeForaDaGrade(e) === e.de ? e.ate : e.de} ou perguntar se o modelo é
          fabricado no {metadeForaDaGrade(e)}.
        </p>
      )}

      {/* Refinar: largura. Orienta, não muda o número — não há dado de largura
          dos modelos para mudar com honestidade. */}
      <details className="mt-6 border border-rule p-[min(1.25rem,4vw)]" open={Boolean(estado.largura)}>
        <summary className="flex min-h-11 cursor-pointer items-center font-display font-bold">
          Quero melhorar a estimativa
        </summary>
        <fieldset className="mt-3">
          <legend className="text-[0.95rem] text-ink-2">Como você considera o seu pé?</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {(
              [
                ['estreito', 'Estreito'],
                ['normal', 'Normal'],
                ['largo', 'Largo'],
                ['nao-sei', 'Não sei'],
              ] as [Largura, string][]
            ).map(([v, r]) => (
              <label
                key={v}
                className={`relative flex min-h-11 cursor-pointer items-center border px-[min(1rem,3vw)] font-display text-sm font-semibold ${
                  estado.largura === v ? 'border-ink bg-ink text-paper' : 'border-rule-strong bg-paper hover:border-ink'
                }`}
              >
                <input type="radio" name="largura" value={v} checked={estado.largura === v} onChange={() => aoMudarLargura(v)} className="sr-only" />
                {r}
              </label>
            ))}
          </div>
        </fieldset>
        {/* Região viva sempre presente: criada já com texto, a primeira escolha
            não era anunciada por parte dos leitores de tela (QA de 03/12). */}
        <p className={`text-[0.95rem] leading-relaxed ${estado.largura ? 'mt-4' : ''}`} aria-live="polite">
          {estado.largura &&
            (ORIENTACAO_LARGURA[estado.largura] ??
              'Com pé de largura comum, o número estimado vale como está. A prova confirma.')}
        </p>
        <p className="mt-4 text-sm text-ink-3">
          {MODELOS_UTILIZAVEIS.length === 0
            ? 'Tabela por modelo: ainda não publicamos a tabela oficial de nenhum modelo, então o resultado acima é só a estimativa geral. A numeração do modelo se confirma na conversa.'
            : null}
        </p>
      </details>

      {/* Conferir na prova */}
      <div className="mt-10 grid gap-8 md:grid-cols-2">
        <div>
          <h3 className="text-xl">Como saber se ficou bom</h3>
          <ul className="mt-4 space-y-3 text-[0.95rem] leading-relaxed">
            {[
              'Prove no fim do dia, com a meia do trabalho, e caminhe alguns minutos.',
              'Entre o dedo mais longo e a ponta, sobra cerca de 1 cm.',
              'Os dedos não encostam na biqueira, nem por cima nem na ponta.',
              'O calcanhar fica no lugar ao andar, sem subir e descer.',
              'As laterais não apertam. Se apertam, é a forma, e trocar de número não resolve.',
            ].map((x) => (
              <li key={x} className="flex gap-3">
                <span aria-hidden="true" className="mt-1 h-2 w-2 shrink-0 bg-tower-red" />
                {x}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-xl">Botina laceia?</h3>
          <p className="mt-4 text-[0.95rem] leading-relaxed text-ink-2">
            O couro amacia e cede um pouco na largura e no peito do pé. O comprimento não aumenta, e a
            biqueira de proteção não cede nada. Calçado que aperta na prova vai continuar apertando:
            não vale comprar esperando que lacee. O que fazer quando já machuca está em{' '}
            <Link href="/conhecimento/botina-que-machuca-calcado-ou-numeracao/" className="underline underline-offset-4 hover:text-tower-red">
              botina que machuca
            </Link>
            .
          </p>
        </div>
      </div>

      {/* Tamanho não é escolha de EPI */}
      <div className="mt-10 border border-ink p-[min(1.5rem,5vw)]">
        <p className="eyebrow">Agora falta escolher o modelo certo</p>
        <p className="mt-3 text-[0.98rem] leading-relaxed">
          Esta calculadora trata só do tamanho. Tipo de proteção, biqueira, solado e CA dependem do
          risco da atividade, e não da numeração.
        </p>
        {estado.calcado ? (
          <p className="mt-3 text-[0.98rem]">
            Pelo teste que você fez, o caminho é <strong>{NOME_FAMILIA[estado.calcado]}</strong>.{' '}
            <Link
              href={PAGINA_FAMILIA[estado.calcado].href}
              className="font-semibold underline underline-offset-4 hover:text-tower-red"
              onClick={() => rastrearCta('familia-do-teste', CAMINHO)}
            >
              {PAGINA_FAMILIA[estado.calcado].rotulo}
            </Link>
          </p>
        ) : (
          <Link
            href="/ferramentas/qual-calcado-usar/"
            className="btn btn-ink mt-5"
            onClick={() => rastrearCta('qual-calcado', CAMINHO)}
          >
            Descobrir qual calçado é ideal para meu trabalho <IconeSeta />
          </Link>
        )}
      </div>

      {/* CTA principal */}
      <div className="mt-10 band-ink p-[min(1.5rem,5vw)] sm:p-[min(2rem,5vw)]">
        <h3 className="text-xl sm:text-2xl">{b2b ? 'Vai comprar para vários funcionários?' : 'Quer confirmar antes de comprar?'}</h3>
        <p className="mt-3 max-w-xl text-paper/80">
          {b2b
            ? 'Em vez de repetir o cálculo pessoa a pessoa, monte a grade da equipe e envie pronta. Ou mande a sua medida agora e a gente ajuda a organizar o resto.'
            : 'A mensagem já vai com a sua medida e a numeração estimada. A gente confirma a numeração do modelo antes do pedido.'}
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <a
            href={linkZap}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-zap"
            onClick={(ev) => {
              // Duplo clique abria duas abas (QA de 03/12).
              const agora = Date.now()
              if (agora - ultimoEnvio.current < 1000) {
                ev.preventDefault()
                return
              }
              ultimoEnvio.current = agora
              rastrearWhatsApp({
                contexto: 'ferramenta-tamanho',
                pagina: CAMINHO,
                secao: b2b ? 'resultado-equipe' : 'resultado',
                publico: b2b ? 'b2b' : 'b2c',
                categoria: estado.calcado,
              })
            }}
          >
            <IconeWhatsApp />
            Falar com a Tower
            <span className="sr-only"> (WhatsApp, abre em nova aba)</span>
          </a>
          {b2b && (
            <Link href={`/ferramentas/grade-de-numeracao/${estado.calcado ? `?calcado=${estado.calcado}` : ''}`} className="btn btn-linha" onClick={() => rastrearCta('grade-equipe', CAMINHO)}>
              Montar a grade da equipe
            </Link>
          )}
        </div>
        <details className="mt-5 text-xs text-paper/60">
          <summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4">Ver a mensagem que vai ser enviada</summary>
          <p className="mt-3 whitespace-pre-line italic leading-relaxed">{mensagem}</p>
        </details>
      </div>

      {!b2b && (
        <p className="mt-6 text-[0.95rem] text-ink-2">
          Comprando para uma equipe?{' '}
          {/* Levava à grade sem a família do teste de calçado (QA de 20/12). */}
          <Link href={`/ferramentas/grade-de-numeracao/${estado.calcado ? `?calcado=${estado.calcado}` : ''}`} className="font-semibold underline underline-offset-4 hover:text-tower-red" onClick={() => rastrearCta('grade-equipe', CAMINHO)}>
            Monte a grade de numeração
          </Link>{' '}
          e envie o pedido pronto.
        </p>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-rule pt-6 text-sm">
        <button type="button" onClick={compartilhar} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:text-tower-red">
          Compartilhar resultado
        </button>
        <button type="button" onClick={refazer} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:text-tower-red">
          Medir novamente
        </button>
        <span aria-live="polite" className="text-ink-3">
          {copia === 'ok'
            ? 'Resultado copiado.'
            : copia === 'falhou'
              ? 'Não foi possível copiar. O link do resultado está na barra de endereço.'
              : ''}
        </span>
      </div>
    </section>
  )
}

let ultimoCompartilhar = 0
