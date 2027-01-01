'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { IconeSeta, IconeWhatsApp } from '@/components/Icones'
import { linkWhatsApp, LIMITE_MENSAGEM } from '@/lib/whatsapp'
import {
  rastrearCta,
  rastrearFerramenta,
  rastrearFerramentaConcluida,
  rastrearFerramentaIniciada,
  rastrearFerramentaReiniciada,
  rastrearFerramentaResultado,
  rastrearWhatsApp,
} from '@/lib/analytics'
import {
  calcular,
  CHAVE_LOCAL,
  conferir,
  csvGrade,
  CSV_MODELO,
  duplicados,
  ESTADO_INICIAL,
  faixaEquipe,
  interpretarLista,
  LIMITE_ALERTA_POR_NUMERO,
  LIMITE_POR_NUMERO,
  cortar,
  lerQuantidade,
  lerSalvo,
  LIMITE_PESSOAS,
  mensagemWhatsApp,
  novoId,
  NUMEROS,
  PARES_POR_PESSOA_MAX,
  paraSalvar,
  RESERVA_PCT_MAX,
  sugestaoPorNumeracao,
  temConteudo,
  textoGrade,
  type Estado,
  type Importacao,
  type Resultado,
  type SabeModelo,
} from '@/lib/grade-equipe'
import { NOME_FAMILIA, ehFamilia, type FamiliaOrigem } from '@/lib/tamanho-calcado'

/**
 * Calculadora de grade de numeração da equipe.
 *
 * Três etapas — equipe, pedido, grade pronta — e nenhuma obrigatória além
 * da primeira. Quem já tem "40: 12, 41: 8, 42: 4" digita, clica duas vezes
 * e tem a grade; pares por pessoa e reserva já vêm no valor neutro (1 par,
 * sem reserva).
 *
 * O total aparece enquanto a pessoa digita, porque é o que responde "está
 * faltando alguém?" antes de ela precisar perguntar.
 *
 * Nada aqui depende de servidor: a conta é feita no navegador, a grade fica
 * salva no navegador (sem os nomes), e a mensagem do WhatsApp é montada no
 * navegador.
 */

const FERRAMENTA = 'grade-equipe'
const CAMINHO = '/ferramentas/grade-de-numeracao/'

type Etapa = 'equipe' | 'pedido' | 'resultado'
const ETAPAS: { id: Etapa; rotulo: string }[] = [
  { id: 'equipe', rotulo: 'Equipe' },
  { id: 'pedido', rotulo: 'Pedido' },
  { id: 'resultado', rotulo: 'Grade pronta' },
]

const GRUPOS_SUGERIDOS = ['Produção', 'Logística', 'Manutenção', 'Limpeza', 'Cozinha', 'Administrativo', 'Forma feminina']

// Enter segurado no + e no − repetia o clique ~30 vezes por segundo, e no −
// da reserva o foco pulava para o + e passava a somar (QA de 20/12). Espaço já
// não repetia.
const semRepeticao = (e: React.KeyboardEvent) => {
  if (e.repeat) e.preventDefault()
}
const BOTAO_PASSO =
  'flex h-11 w-11 shrink-0 items-center justify-center border border-campo bg-paper font-display text-xl font-bold hover:border-ink hover:bg-paper-2 disabled:opacity-40'
const CAMPO_NUM =
  'h-11 w-16 border border-campo bg-paper text-center font-display text-lg font-bold tabular-nums focus:border-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-ink'
const CAMPO_TXT =
  'min-h-11 w-full border border-campo bg-paper px-3 text-[0.98rem] focus:border-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-ink'
const CHIP = (ativo: boolean) =>
  `relative flex min-h-11 cursor-pointer items-center border px-4 font-display text-sm font-semibold ${
    ativo ? 'border-ink bg-ink text-paper' : 'border-rule-strong bg-paper hover:border-ink'
  }`

const pares = (n: number) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'par' : 'pares'}`
// Milhar em todo número da tela, da tabela e da impressão (QA de 14/12:
// "1200" ao lado de "1.215 pares").
const mil = (n: number) => n.toLocaleString('pt-BR')
// "37 e 38 e 39 e 40" com empate (auditoria de 14/12): vírgulas e um "e" só no fim.
const listaPt = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`)
const LIMITE_EQUIPE = 100000
const pessoas = (n: number) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'pessoa' : 'pessoas'}`

export function GradeEquipe({ tamanho = false }: { tamanho?: boolean }) {
  const [estado, setEstado] = useState<Estado>(ESTADO_INICIAL)
  const [textos, setTextos] = useState<Record<string, string>>({})
  const [etapa, setEtapa] = useState<Etapa>('equipe')
  const [carregado, setCarregado] = useState(false)
  const [restaurado, setRestaurado] = useState(false)
  const [aviso, setAviso] = useState('')
  const [limpando, setLimpando] = useState(false)
  const [tentouVazio, setTentouVazio] = useState(false)
  const titulo = useRef<HTMLHeadingElement>(null)
  const interagiu = useRef(false)
  const iniciou = useRef(false)

  // Carrega o que ficou salvo e a origem do teste de calçado.
  useEffect(() => {
    let salvo: Estado | null = null
    try {
      salvo = lerSalvo(window.localStorage.getItem(CHAVE_LOCAL))
    } catch {
      salvo = null
    }
    const calcado = new URLSearchParams(window.location.search).get('calcado')
    const origem = ehFamilia(calcado) ? calcado : undefined
    if (salvo && temConteudo(salvo)) {
      setEstado({ ...salvo, calcado: origem ?? salvo.calcado })
      setTextos(Object.fromEntries(Object.entries(salvo.contagem).map(([k, v]) => [k, String(v)])))
      setRestaurado(true)
    } else if (origem) {
      setEstado((e) => ({ ...e, calcado: origem }))
    }
    setCarregado(true)
  }, [])

  // Sair por um link interno nos 300ms depois de digitar perdia a última
  // edição: a navegação do Next não dispara pagehide (QA de 08/12). Ao
  // desmontar, salva o que estiver pendente.
  const salvarJa = useRef<() => void>(() => {})
  useEffect(() => () => salvarJa.current(), [])

  // Salva a cada mudança, sem os nomes. Grade vazia não deixa rastro.
  // Uma aba só aberta, sem mexer, apagava ao sair a grade salva por outra aba
  // (24 de 24, QA de 30/12): só grava quem mudou algo, e ao sair só grava o
  // que ainda não foi salvo.
  const primeiraCarga = useRef(true)
  useEffect(() => {
    if (!carregado) return
    if (primeiraCarga.current) {
      primeiraCarga.current = false
      return
    }
    let pendente = true
    const gravar = () => {
      if (!pendente) return
      pendente = false
      try {
        if (temConteudo(estado)) window.localStorage.setItem(CHAVE_LOCAL, paraSalvar(estado))
        else window.localStorage.removeItem(CHAVE_LOCAL)
      } catch {
        // navegador sem armazenamento: a ferramenta funciona igual, só não lembra
      }
    }
    const t = setTimeout(gravar, 300)
    // Recarregar ou fechar nos 300ms depois de digitar perdia a última edição.
    const agora = () => {
      clearTimeout(t)
      gravar()
    }
    window.addEventListener('pagehide', agora)
    salvarJa.current = agora
    return () => {
      clearTimeout(t)
      window.removeEventListener('pagehide', agora)
    }
  }, [estado, carregado])

  // Duas abas: o que uma gravava sumia quando a outra editava de novo, sem
  // aviso (5 de 5, QA de 01/01). Esta aba passa a acompanhar a outra. Se ela
  // tem nomes (que não ficam salvos), não troca sozinha: avisa e deixa
  // escolher. Sem isto, a última aba a gravar apagava a mudança da outra.
  const estadoAtual = useRef(estado)
  estadoAtual.current = estado
  const [outraAba, setOutraAba] = useState<'' | 'atualizada' | 'conflito'>('')
  const adotar = useCallback((salvo: Estado | null) => {
    const novo = salvo ?? { ...ESTADO_INICIAL, calcado: estadoAtual.current.calcado }
    setEstado(novo)
    setTextos(Object.fromEntries(Object.entries(novo.contagem).map(([k, v]) => [k, String(v)])))
    setOutraAba('atualizada')
  }, [])
  const versaoOutraAba = useRef<string | null>(null)
  useEffect(() => {
    if (!carregado) return
    const aoMudar = (ev: StorageEvent) => {
      if (ev.key !== CHAVE_LOCAL || ev.storageArea !== window.localStorage) return
      // A mesma grade (eco da própria gravação) não muda nada.
      if (ev.newValue === paraSalvar(estadoAtual.current)) return
      const salvo = lerSalvo(ev.newValue)
      if (estadoAtual.current.pessoas.some((p) => p.nome)) {
        versaoOutraAba.current = ev.newValue
        setOutraAba('conflito')
        return
      }
      adotar(salvo)
    }
    window.addEventListener('storage', aoMudar)
    return () => window.removeEventListener('storage', aoMudar)
  }, [carregado, adotar])

  useEffect(() => {
    if (!interagiu.current) return
    const el = titulo.current
    if (!el) return
    el.focus({ preventScroll: true })
    requestAnimationFrame(() => el.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }))
  }, [etapa])

  const resultado = useMemo(() => calcular(estado), [estado])
  const conf = conferir(estado, resultado)
  const textoEquipe = textos.equipe ?? (estado.equipeInformada ? String(estado.equipeInformada) : '')
  const avisoEquipe = avisoQuantidade(textoEquipe, LIMITE_EQUIPE)

  function mudar(parcial: Partial<Estado>) {
    if (!iniciou.current) {
      iniciou.current = true
      rastrearFerramentaIniciada(FERRAMENTA)
    }
    setEstado((e) => ({ ...e, ...parcial }))
  }

  // Trava de duplo clique: a etapa nova monta outro botão (ou um link) bem
  // embaixo do cursor, e o segundo clique o acionava — "Continuar" virava
  // "Voltar", "Gerar" virava "Ajustar" (QA 26/11/2026).
  const ultimaTroca = useRef(0)
  // Enter ou Espaço repetido logo depois de trocar de etapa ou de abrir a
  // confirmação de limpar: o segundo Espaço rolava a etapa nova para longe do
  // título, e o segundo Enter cancelava a confirmação (QA de 11/12).
  const travaTecla = useRef(0)
  useEffect(() => {
    const engolir = (ev: KeyboardEvent) => {
      if ((ev.key === ' ' || ev.key === 'Enter') && Date.now() < travaTecla.current) {
        ev.preventDefault()
        ev.stopPropagation()
      }
    }
    window.addEventListener('keydown', engolir, true)
    return () => window.removeEventListener('keydown', engolir, true)
  }, [])
  function irPara(e: Etapa) {
    const agora = Date.now()
    if (agora - ultimaTroca.current < 450) return
    ultimaTroca.current = agora
    travaTecla.current = agora + 500
    interagiu.current = true
    setEtapa(e)
    document.body.style.pointerEvents = 'none'
    // 450 ms cobriam só o toque rápido: um segundo toque "sem pressa" (500 a
    // 1000 ms) caía numa opção da etapa nova e mudava pares por pessoa, modo
    // ou reserva sem a pessoa ver (QA de 17/12). Toque fica bloqueado 1,2 s.
    // 1,6 s desde 20/12: a 1,2–1,5 s a página já parou com uma opção sob o
    // dedo — "Ajustar" duas vezes virava 3 pares por pessoa (72 em vez de 24),
    // "Voltar" duas vezes trocava para o modo lista (14 de 14 no Pixel 7).
    // O segundo clique de um duplo clique caía no <html>, sem alvo, e tirava
    // o foco do título para o <body> (4 de 4, QA de 30/12).
    const semFoco = (ev: MouseEvent) => ev.preventDefault()
    window.addEventListener('mousedown', semFoco, true)
    window.setTimeout(() => {
      document.body.style.pointerEvents = ''
      window.removeEventListener('mousedown', semFoco, true)
    }, 1600)
  }

  function gerar() {
    if (Date.now() - ultimaTroca.current < 450) return
    const r = calcular(estado)
    rastrearFerramentaConcluida(faixaEquipe(r.pessoas + r.pendentes), FERRAMENTA)
    rastrearFerramentaResultado(FERRAMENTA, estado.reserva.tipo, 'b2b', {
      faixa_equipe: faixaEquipe(r.pessoas + r.pendentes),
      pares_total: r.pedido,
      pares_por_pessoa: estado.paresPorPessoa,
      reserva_pct: estado.reserva.tipo === 'percentual' ? estado.reserva.pct : undefined,
      modo: estado.modo,
      pendentes: r.pendentes > 0,
    })
    irPara('resultado')
  }

  // "Grade apagada." ficava na tela até o resultado da grade nova (QA de
  // 14/12): sai quando a pessoa começa a preencher de novo.
  useEffect(() => {
    if (aviso && temConteudo(estado)) setAviso('')
  }, [estado, aviso])

  // Cancelar desmontava o botão com foco e o foco caía no <body> (QA de 03/12):
  // volta para o "Limpar grade", que reaparece.
  function cancelarLimpar() {
    setLimpando(false)
    requestAnimationFrame(() => document.getElementById('pedir-limpar')?.focus())
  }

  function limpar() {
    rastrearFerramentaReiniciada(FERRAMENTA)
    setEstado({ ...ESTADO_INICIAL, calcado: estado.calcado })
    setTextos({})
    setLimpando(false)
    setRestaurado(false)
    setAviso('Grade apagada.')
    // Na etapa Equipe a etapa não muda, e o efeito que leva o foco ao título
    // não rodava: o foco caía no <body> (QA de 03/12).
    // O foco ia ao título sem rolar: o título ficava até 10.000 px acima da
    // tela e a pessoa via só o fim do formulário vazio (QA de 20/12).
    requestAnimationFrame(() => {
      const t = document.getElementById('etapa')
      if (!t) return
      t.focus({ preventScroll: true })
      t.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    })
    try {
      window.localStorage.removeItem(CHAVE_LOCAL)
    } catch {}
    irPara('equipe')
  }

  const indice = ETAPAS.findIndex((x) => x.id === etapa)
  // Só pendentes também não gera grade: a etapa 2 ficava com o "Gerar grade"
  // desabilitado e nenhuma frase dizia por quê (QA de 23/12).
  const vazio = resultado.pessoas === 0

  return (
    <div className="max-w-4xl hyphens-auto" data-ferramenta={FERRAMENTA}>
      {/* Digitar antes da hidratação se perdia sem aviso: o React apagava o
          campo ao assumir (40 de 40 no Pixel 7 com 3G, QA de 30/12). Até o
          estado salvo ser lido, os controles ficam desativados. */}
      <fieldset disabled={!carregado} aria-busy={!carregado} className="m-0 min-w-0 border-0 p-0">
      <ol className="mb-6 grid grid-cols-3 gap-2" aria-label="Etapas da calculadora">
        {ETAPAS.map((x, i) => (
          <li key={x.id} aria-current={i === indice ? 'step' : undefined}>
            <span className={`block h-1 ${i <= indice ? 'bg-tower-red' : 'bg-rule'}`} aria-hidden="true" />
            {/* Com texto a 200% "Equipe" virava "Equi|pe" (QA de 14/12): o
                Chromium não hifeniza palavra curta, então a fonte tem teto. */}
            <span className={`mt-2 block font-display text-[max(0.75rem,min(0.875rem,3.4vw))] font-bold ${i === indice ? 'text-ink' : 'text-ink-3'}`}>
              {i + 1}. {x.rotulo}
            </span>
          </li>
        ))}
      </ol>
      <p className="sr-only" aria-live="polite">
        Etapa {indice + 1} de 3: {ETAPAS[indice].rotulo}
      </p>

      {restaurado && etapa === 'equipe' && (
        <p className="mb-6 border-l-4 border-ink bg-paper-2 px-4 py-3 text-[0.92rem]">
          Recuperamos a grade que você estava montando neste navegador. Os nomes não ficam salvos,
          só números e setores.
        </p>
      )}
      <div role="status">{aviso && <p className="mb-6 text-sm text-ink-2">{aviso}</p>}</div>
      <div role="status">
        {outraAba === 'atualizada' && (
          <p className="mb-6 border-l-4 border-ink bg-paper-2 px-4 py-3 text-[0.92rem]">
            A grade foi mudada em outra aba deste navegador e esta aba foi atualizada.
          </p>
        )}
      </div>
      {outraAba === 'conflito' && (
        <div role="alert" className="mb-6 border-l-4 border-tower-red bg-paper-2 px-4 py-3 text-[0.92rem]">
          <p>
            A grade foi mudada em outra aba deste navegador. Se continuar aqui, a mudança da outra aba se perde.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" className="btn btn-ink" onClick={() => adotar(lerSalvo(versaoOutraAba.current))}>
              Usar a versão da outra aba
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setOutraAba('')}>
              Continuar com esta
            </button>
          </div>
          <p className="mt-2 text-sm text-ink-3">A versão da outra aba não traz os nomes: eles não ficam salvos.</p>
        </div>
      )}

      {etapa !== 'resultado' && <Placar r={resultado} estado={estado} />}

      {etapa === 'equipe' && (
        <section aria-labelledby="etapa">
          <h2 id="etapa" ref={titulo} tabIndex={-1} className="scroll-mt-4 text-2xl outline-none sm:text-3xl">
            Informe a numeração da equipe
          </h2>
          <p className="mt-3 max-w-2xl text-ink-2">
            Não precisa preencher números que a equipe não usa, nem saber o total antes: a soma é
            feita enquanto você digita.
          </p>

          <fieldset className="mt-6">
            <legend className="font-display text-sm font-bold">Como você tem a numeração?</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {(
                [
                  ['grade', 'Já tenho a quantidade por número', 'Ex.: 40 → 12 pessoas'],
                  ['lista', 'Quero montar a lista por pessoa', 'Um nome por linha, ou colar uma lista'],
                ] as const
              ).map(([v, r, d]) => (
                <label key={v} className={`${CHIP(estado.modo === v)} flex-col items-start justify-center py-3`}>
                  <input
                    type="radio"
                    name="modo"
                    value={v}
                    checked={estado.modo === v}
                    onChange={() => {
                      mudar({ modo: v })
                      rastrearFerramenta('modo', v, FERRAMENTA)
                    }}
                    className="sr-only"
                  />
                  <span>{r}</span>
                  <span className={`mt-1 text-xs font-normal ${estado.modo === v ? 'text-paper/75' : 'text-ink-3'}`}>{d}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {estado.modo === 'grade' ? (
            <ModoGrade estado={estado} textos={textos} setTextos={setTextos} mudar={mudar} />
          ) : (
            <ModoLista estado={estado} mudar={mudar} />
          )}

          <div className="mt-8 max-w-md">
            <label htmlFor="equipe-informada" className="block font-display text-sm font-bold">
              Quantas pessoas tem a equipe? <span className="font-normal text-ink-3">(opcional, só para conferir)</span>
            </label>
            <input
              id="equipe-informada"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={textoEquipe}
              onChange={(e) => {
                const v = e.target.value
                setTextos((t) => ({ ...t, equipe: v }))
                mudar({ equipeInformada: lerQuantidade(v, LIMITE_EQUIPE) || undefined })
              }}
              aria-invalid={avisoEquipe ? true : undefined}
              aria-describedby={avisoEquipe ? 'equipe-informada-msg' : undefined}
              onBlur={() => estado.equipeInformada && rastrearFerramenta('equipe-informada', faixaEquipe(estado.equipeInformada), FERRAMENTA)}
              className={`${CAMPO_TXT} mt-2 max-w-40 font-display text-lg font-bold tabular-nums ${avisoEquipe ? 'border-tower-red' : ''}`}
            />
            {avisoEquipe && (
              <p id="equipe-informada-msg" className="mt-1 text-sm font-semibold text-tower-red-deep">
                {avisoEquipe}
              </p>
            )}
            <AvisoCalmo texto={avisoEquipe} />
            {!avisoEquipe && <Conferencia conf={conf} />}
          </div>

          {vazio && tentouVazio && (
            <p role="alert" className="mt-6 font-semibold text-tower-red-deep">
              {resultado.pendentes > 0
                ? 'Todas as pessoas estão como pendentes. Informe a numeração de pelo menos uma para gerar a grade.'
                : 'A grade está vazia. Informe pelo menos uma numeração.'}
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              const errado = Object.keys(textos)
                .filter((k) => k === 'equipe' || estado.modo === 'grade')
                .find((k) => lerQuantidade(textos[k], k === 'equipe' ? LIMITE_EQUIPE : undefined) === null)
              if (errado) {
                setTentouVazio(false)
                return document.getElementById(errado === 'equipe' ? 'equipe-informada' : errado === 'pendentes' ? 'pendentes' : `n-${errado}`)?.focus()
              }
              if (vazio) return setTentouVazio(true)
              setTentouVazio(false)
              irPara('pedido')
            }}
            className="btn btn-red mt-8 w-full sm:w-auto"
          >
            Continuar <IconeSeta />
          </button>
        </section>
      )}

      {etapa === 'pedido' && (
        <EtapaPedido
          estado={estado}
          resultado={resultado}
          conf={conf}
          mudar={mudar}
          titulo={titulo}
          voltar={() => irPara('equipe')}
          gerar={gerar}
        />
      )}

      {etapa === 'resultado' && (
        <ResultadoGrade
          estado={estado}
          r={resultado}
          conf={conf}
          titulo={titulo}
          tamanho={tamanho}
          editar={() => irPara('equipe')}
          ajustar={() => irPara('pedido')}
          pedirLimpar={() => {
            travaTecla.current = Date.now() + 500
            setLimpando(true)
          }}
        />
      )}

      {temConteudo(estado) && (
        <div className="mt-10 border-t border-rule pt-5 text-sm print:hidden">
          <p className="text-ink-3">Seu progresso fica salvo neste navegador, sem os nomes.</p>
          {!limpando ? (
            <button type="button" id="pedir-limpar" onKeyDown={(e) => e.repeat && e.preventDefault()} onClick={() => {
              travaTecla.current = Date.now() + 500
              setLimpando(true)
            }} className="mt-1 inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:text-tower-red">
              Limpar grade
            </button>
          ) : (
            <div
              role="alertdialog"
              aria-labelledby="limpar-titulo"
              className="mt-3 max-w-md border border-tower-red bg-tower-red-soft p-4"
              onKeyDown={(ev) => {
                if (ev.key === 'Escape') cancelarLimpar()
              }}
            >
              <p id="limpar-titulo" className="font-semibold">
                Tem certeza? Os dados desta grade serão apagados.
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                <button type="button" onClick={limpar} onKeyDown={(e) => e.repeat && e.preventDefault()} className="btn btn-red">
                  Apagar grade
                </button>
                {/* Enter segurado abria e fechava a confirmação sem parar (QA de
                    14/12): a repetição da tecla não conta aqui. */}
                <button type="button" onClick={cancelarLimpar} onKeyDown={(e) => e.repeat && e.preventDefault()} className="btn btn-ghost" autoFocus>
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      </fieldset>
    </div>
  )
}

/* ------------------------------------------------------------- placar */

// focus() não rola quando o elemento já está na tela, mesmo atrás do placar
// fixo (WCAG 2.4.11). 'nearest' respeita o scroll-padding e só rola se preciso.
function focarVisivel(el: HTMLElement | null | undefined) {
  if (!el) return
  el.focus({ preventScroll: true })
  el.scrollIntoView({ block: 'nearest' })
}

// Número com ponto de milhar que só quebra no ponto ("1.500" nunca vira
// cinco linhas de um dígito com texto ampliado).
function milhar(v: number) {
  const partes = v.toLocaleString('pt-BR').split('.')
  return partes.map((p, i) => (i ? <span key={i}>.<wbr />{p}</span> : p))
}

function Placar({ r, estado }: { r: Resultado; estado: Estado }) {
  return (
    <div data-placar className="z-10 mb-6 grid grid-cols-[repeat(auto-fit,minmax(min(100%,5.5rem),1fr))] border border-ink bg-paper text-center [@media(min-height:40rem)]:sticky [@media(min-height:40rem)]:top-14 sm:[@media(min-height:40rem)]:top-16">
      <p className="border-r border-rule px-2 py-2">
        <span className="block font-display text-xl font-bold tabular-nums [overflow-wrap:normal] sm:text-2xl">{milhar(r.pessoas)}</span>
        <span className="block hyphens-auto break-words text-xs text-ink-2">com numeração</span>
      </p>
      <p className="border-r border-rule px-2 py-2">
        <span className="block font-display text-xl font-bold tabular-nums [overflow-wrap:normal] sm:text-2xl">{milhar(r.pendentes)}</span>
        <span className="block hyphens-auto break-words text-xs text-ink-2">pendentes</span>
      </p>
      <p className="px-2 py-2">
        <span className="block font-display text-xl font-bold tabular-nums [overflow-wrap:normal] sm:text-2xl">{milhar(r.pedido)}</span>
        <span className="block hyphens-auto break-words text-xs text-ink-2">{estado.reserva.tipo === 'nenhuma' && estado.paresPorPessoa === 1 ? r.pedido === 1 ? 'par' : 'pares' : 'pares no pedido'}</span>
      </p>
    </div>
  )
}

/**
 * Anúncio para leitor de tela que espera a pessoa parar: a conferência e a
 * reserva falavam a cada tecla — "1234" no 38 gerava quatro anúncios (QA de
 * 14/12). O texto visível muda na hora; o anúncio sai 1s depois da última
 * mudança, e não sai na primeira renderização.
 */
function useAnuncioCalmo(texto: string) {
  const [anuncio, setAnuncio] = useState('')
  const primeiro = useRef(true)
  useEffect(() => {
    if (primeiro.current) {
      primeiro.current = false
      return
    }
    const t = window.setTimeout(() => setAnuncio(texto), 1000)
    return () => window.clearTimeout(t)
  }, [texto])
  return anuncio
}

function Conferencia({ conf }: { conf: ReturnType<typeof conferir> }) {
  const texto =
    conf.tipo === 'ok'
      ? '✓ A grade fecha com o total informado.'
      : conf.tipo === 'faltam'
        ? `${conf.n === 1 ? 'Falta' : 'Faltam'} ${pessoas(conf.n)} para fechar a quantidade informada.`
        : conf.tipo === 'sobram'
          ? `A grade tem ${pessoas(conf.n)} a mais que o total informado.`
          : ''
  const anuncio = useAnuncioCalmo(texto)
  return (
    <div>
      {texto && (
        <p className={`mt-2 text-[0.95rem] font-semibold ${conf.tipo === 'ok' ? '' : 'text-tower-red-deep'}`}>{texto}</p>
      )}
      {/* A região existe sempre e só o texto muda (WCAG 4.1.3). */}
      <p role="status" className="sr-only">{anuncio.replace('✓ ', '')}</p>
    </div>
  )
}

/**
 * Aviso de campo: o texto visível sai na hora, preso ao campo por
 * aria-describedby; o anúncio espera a pessoa parar de digitar. Com
 * role="alert", "12345" no 40 gerava "Confira: 1.234…" e depois "12.345…", e
 * a grade grande chegava a 32 alertas (QA de 17/12). A região fica montada.
 */
// Campo de quantidade digitado: o caractere recusado sumia sem aviso ("2,5"
// virava 25, "12a" virava 12) nos pendentes e na equipe (QA de 01/01), como
// já acontecia nas numerações antes de 20/12. O texto fica como digitado e o
// valor inválido sai da conta, com mensagem.
function avisoQuantidade(texto: string, max: number) {
  if (lerQuantidade(texto, max) !== null) return ''
  return /^\d+$/.test(texto.trim()) ? `Até ${max.toLocaleString('pt-BR')}.` : 'Use só números inteiros, como 12.'
}

function AvisoCalmo({ texto }: { texto: string }) {
  const anuncio = useAnuncioCalmo(texto)
  return <span role="status" className="sr-only">{anuncio}</span>
}

function DescricaoReserva({ texto }: { texto: string }) {
  const anuncio = useAnuncioCalmo(texto)
  return (
    <>
      <p className="mt-2 text-sm text-ink-2">{texto}</p>
      <p role="status" className="sr-only">{anuncio}</p>
    </>
  )
}

/* ------------------------------------------------------------ modo grade */

function ModoGrade({
  estado,
  textos,
  setTextos,
  mudar,
}: {
  estado: Estado
  textos: Record<string, string>
  setTextos: React.Dispatch<React.SetStateAction<Record<string, string>>>
  mudar: (p: Partial<Estado>) => void
}) {
  function definir(n: string, texto: string) {
    setTextos((t) => ({ ...t, [n]: texto }))
    const q = lerQuantidade(texto)
    const contagem = { ...estado.contagem }
    // Valor inválido sai da conta: antes o placar seguia somando o último
    // valor válido ("25000" contava 2500, "12a" contava 12).
    if (q === null) {
      delete contagem[n]
      return mudar({ contagem })
    }
    if (q) contagem[n] = q
    else delete contagem[n]
    mudar({ contagem })
  }
  const [anuncioPasso, setAnuncioPasso] = useState('')
  function passo(n: string, d: number) {
    const atual = estado.contagem[n] ?? 0
    // O "+" passava de 20.000 e o campo ia a 20001 (auditoria de 20/12).
    const novo = Math.min(LIMITE_POR_NUMERO, Math.max(0, atual + d))
    definir(n, String(novo))
    // O + e o − mudavam o campo em silêncio para o leitor de tela; os da
    // reserva já anunciavam (QA de 23/12). Limpa antes, para repetir a frase.
    setAnuncioPasso('')
    window.setTimeout(() => setAnuncioPasso(`${novo === 1 ? '1 pessoa' : `${novo.toLocaleString('pt-BR')} pessoas`} no ${n}`), 100)
    // Em 0 o "−" fica desabilitado e perdia o foco (QA de 03/12): vai ao campo.
    if (novo === 0) requestAnimationFrame(() => document.getElementById(`n-${n}`)?.focus())
  }
  // O + e o − dos pendentes mudavam o campo em silêncio (0 de 30, WCAG 4.1.3,
  // QA de 30/12): anunciam como os das numerações.
  const textoPend = textos.pendentes ?? (estado.pendentes ? String(estado.pendentes) : '')
  const avisoPend = avisoQuantidade(textoPend, LIMITE_POR_NUMERO)
  function passoPendente(d: number) {
    const novo = Math.min(LIMITE_POR_NUMERO, Math.max(0, estado.pendentes + d))
    setTextos((t) => ({ ...t, pendentes: novo ? String(novo) : '' }))
    mudar({ pendentes: novo })
    setAnuncioPasso('')
    window.setTimeout(() => setAnuncioPasso(`${novo === 1 ? '1 pessoa pendente' : `${novo.toLocaleString('pt-BR')} pessoas pendentes`}`), 100)
  }

  return (
    <div className="mt-6">
      <p className="text-sm text-ink-3">Pessoas por numeração. Use + e − ou digite.</p>
      <span role="status" className="sr-only">{anuncioPasso}</span>
      {/* Colunas pelo espaço, não pela tela: com o texto a 200% as duas colunas
          fixas se sobrepunham e o "+" de uma ficava sob o campo da outra (QA de 03/12). */}
      <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-x-8 gap-y-2">
        {NUMEROS.map((num) => {
          const n = String(num)
          const q = estado.contagem[n] ?? 0
          const texto = textos[n] ?? (q ? String(q) : '')
          const invalido = lerQuantidade(texto) === null
          const alto = q > LIMITE_ALERTA_POR_NUMERO
          const aviso = invalido
            ? /^\d+$/.test(texto.trim())
              ? `Até ${LIMITE_POR_NUMERO.toLocaleString('pt-BR')} pessoas por numeração.`
              : 'Use só números inteiros, como 12.'
            : alto
              ? `Confira: ${q.toLocaleString('pt-BR')} pessoas no ${n}?`
              : ''
          return (
            <li key={n}>
              <div className={`flex flex-wrap items-center gap-2 border px-3 py-1.5 ${q > 0 ? 'border-ink' : 'border-rule'}`}>
                <label htmlFor={`n-${n}`} className="w-20 min-w-0 shrink font-display text-lg font-bold">
                  {n}
                  <span className="sr-only"> — pessoas que calçam {n}</span>
                </label>
                <button type="button" className={BOTAO_PASSO} onKeyDown={semRepeticao} onClick={() => passo(n, -1)} disabled={q === 0} aria-label={`Menos uma pessoa no ${n}`}>
                  −
                </button>
                <input
                  id={`n-${n}`}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="0"
                  value={texto}
                  onChange={(e) => definir(n, e.target.value)}
                  onFocus={(e) => e.currentTarget.select()}
                  aria-invalid={invalido || undefined}
                  aria-describedby={invalido || alto ? `n-${n}-msg` : undefined}
                  className={`${CAMPO_NUM} ${invalido ? 'border-tower-red' : ''}`}
                />
                <button type="button" className={BOTAO_PASSO} onKeyDown={semRepeticao} onClick={() => passo(n, 1)} disabled={q >= LIMITE_POR_NUMERO} aria-label={`Mais uma pessoa no ${n}`}>
                  +
                </button>
              </div>
              {aviso && (
                <p id={`n-${n}-msg`} className="mt-1 text-sm font-semibold text-tower-red-deep">
                  {aviso}
                </p>
              )}
              <AvisoCalmo texto={aviso} />
            </li>
          )
        })}
      </ul>

      <div className="mt-6 flex flex-wrap items-center gap-3 border border-dashed border-rule-strong px-3 py-2">
        <label htmlFor="pendentes" className="font-display font-bold">
          Numeração a confirmar
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={BOTAO_PASSO} onKeyDown={semRepeticao} onClick={() => {
              passoPendente(-1)
              if (estado.pendentes <= 1) requestAnimationFrame(() => document.getElementById('pendentes')?.focus())
            }} disabled={!estado.pendentes} aria-label="Menos uma pessoa pendente">
            −
          </button>
          <input
            id="pendentes"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            value={textoPend}
            onChange={(e) => {
              const v = e.target.value
              setTextos((t) => ({ ...t, pendentes: v }))
              mudar({ pendentes: lerQuantidade(v) ?? 0 })
            }}
            onFocus={(e) => e.currentTarget.select()}
            aria-invalid={avisoPend ? true : undefined}
            aria-describedby={avisoPend ? 'pendentes-msg' : undefined}
            className={`${CAMPO_NUM} ${avisoPend ? 'border-tower-red' : ''}`}
          />
          <button type="button" className={BOTAO_PASSO} onKeyDown={semRepeticao} onClick={() => passoPendente(1)} aria-label="Mais uma pessoa pendente">
            +
          </button>
        </div>
        {avisoPend && (
          <p id="pendentes-msg" className="w-full text-sm font-semibold text-tower-red-deep">
            {avisoPend}
          </p>
        )}
        <AvisoCalmo texto={avisoPend} />
        <p className="w-full text-sm text-ink-3">Não sabe o número de alguém? Marque como pendente. Pendente não entra no pedido.</p>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------ modo lista */

function ModoLista({ estado, mudar }: { estado: Estado; mudar: (p: Partial<Estado>) => void }) {
  const [nome, setNome] = useState('')
  const [numero, setNumero] = useState('')
  const [grupo, setGrupo] = useState('')
  const [colado, setColado] = useState('')
  const [imp, setImp] = useState<Importacao | null>(null)
  // O aviso do teto (linha 0) não é linha da lista: "Uma linha ficou de fora"
  // aparecia em cima de "1.000 pessoas" (QA de 01/01).
  const foraLinhas = imp ? imp.ignoradas.filter((x) => !x.motivo.startsWith('a grade aceita até')).length : 0
  const nomeRef = useRef<HTMLInputElement>(null)
  const impRef = useRef<HTMLDivElement>(null)
  // Com milhares de pessoas, cada tecla no Nome ou na caixa de colar refazia a
  // lista inteira (um <select> por pessoa) e a conta dos repetidos: 0,5 a 1,3 s
  // por tecla no Pixel 7 (QA de 30/12). As duas só mudam com a lista.
  const dup = useMemo(() => duplicados(estado.pessoas), [estado.pessoas])
  // Adicionar e Remover moviam o foco certo, mas nada confirmava a ação para
  // o leitor de tela (QA de 17/12). Limpa antes para repetir a mesma frase.
  const [acao, setAcao] = useState('')
  const contar = (n: number) => (n === 0 ? 'A lista ficou vazia.' : n === 1 ? 'Agora é 1 pessoa.' : `Agora são ${pessoas(n)}.`)
  function anunciar(texto: string) {
    setAcao('')
    window.setTimeout(() => setAcao(texto), 100)
  }

  const ultimoAdd = useRef(0)
  const [cheio, setCheio] = useState(false)
  const lotada = estado.pessoas.length >= LIMITE_PESSOAS
  useEffect(() => {
    if (!lotada) setCheio(false)
  }, [lotada])
  function adicionar(ev: React.FormEvent) {
    ev.preventDefault()
    if (!numero) return
    // Duplo clique em "Adicionar" criava a pessoa e uma cópia sem nome. Só a
    // cópia sem nome é barrada: quem digitava rápido perdia a pessoa seguinte,
    // já com outro nome, sem aviso (0,3 a 0,6 s depois, auditoria de 30/12).
    if (Date.now() - ultimoAdd.current < 700 && !nome.trim()) return
    // O teto valia só na importação: com 5.000 pessoas, "Adicionar" seguia
    // aceitando, e o excedente sumia ao recarregar sem aviso (QA de 01/01).
    if (estado.pessoas.length >= LIMITE_PESSOAS) {
      setCheio(true)
      return
    }
    ultimoAdd.current = Date.now()
    mudar({
      pessoas: [
        ...estado.pessoas,
        { id: novoId(), nome: nome.trim() || undefined, numero: numero === 'pendente' ? null : Number(numero), grupo: grupo.trim() || undefined },
      ],
    })
    const total = estado.pessoas.length + 1
    anunciar(`Entrou na lista: ${nome.trim() || `pessoa ${total}`}, numeração ${numero === 'pendente' ? 'pendente' : numero}. ${contar(total)}`)
    setNome('')
    // O número e o grupo ficam: a próxima pessoa costuma ser do mesmo setor.
    nomeRef.current?.focus()
  }

  function importar(texto: string) {
    // Planilha do Excel (.xlsx) renomeada para .csv é um zip: mostrava lixo
    // binário na lista de ignoradas (QA de 05/12).
    if (texto.startsWith('PK') || texto.includes('\u0000')) {
      setImp({ pessoas: [], ignoradas: [{ linha: 0, texto: 'arquivo', motivo: 'o arquivo não é CSV: no Excel, use "Salvar como" e escolha CSV' }], cabecalhos: 0 })
      return
    }
    const r = interpretarLista(texto)
    // O salvamento local guarda até LIMITE_PESSOAS; acima disso a grade era
    // cortada sem aviso ao recarregar. O teto vale já na importação.
    const cabem = Math.max(0, LIMITE_PESSOAS - estado.pessoas.length)
    if (r.pessoas.length > cabem) {
      r.ignoradas.push({ linha: 0, texto: `${(r.pessoas.length - cabem).toLocaleString('pt-BR')} pessoas`, motivo: `a grade aceita até ${LIMITE_PESSOAS.toLocaleString('pt-BR')} pessoas; as demais ficaram de fora` })
      r.pessoas = r.pessoas.slice(0, cabem)
    }
    setImp(r)
    rastrearFerramenta('importacao', `${r.pessoas.length}/${r.pessoas.length + r.ignoradas.length}`, FERRAMENTA)
    if (r.pessoas.length) mudar({ pessoas: [...estado.pessoas, ...r.pessoas] })
    setColado('')
    // A caixa esvazia e o botão desabilita: sem isto o foco caía no body.
    requestAnimationFrame(() => focarVisivel(impRef.current))
  }

  function arquivo(ev: React.ChangeEvent<HTMLInputElement>) {
    const f = ev.target.files?.[0]
    if (!f) return
    if (f.size > 2_000_000) {
      setImp({ pessoas: [], ignoradas: [{ linha: 0, texto: f.name, motivo: 'arquivo grande demais para uma lista de equipe' }], cabecalhos: 0 })
      return
    }
    // Planilha salva pelo Excel em "CSV" costuma vir em Windows-1252, e os
    // acentos chegavam quebrados ("Expedi��o") até a mensagem (QA de 03/12).
    // Lê em UTF-8; se aparecer o caractere de substituição, lê de novo em 1252.
    f.arrayBuffer().then((buf) => {
      const utf8 = new TextDecoder('utf-8').decode(buf)
      importar(utf8.includes('\uFFFD') ? new TextDecoder('windows-1252').decode(buf) : utf8)
    })
    ev.target.value = ''
  }

  function baixarModelo() {
    // Enter segurado baixava 14 cópias (QA de 14/12): a mesma trava do CSV.
    if (saidaRepetida('modelo')) return
    rastrearCta('baixar-modelo-csv', CAMINHO)
    baixar('modelo-grade-equipe.csv', CSV_MODELO)
  }

  // A lista só muda com as pessoas: sem isso, cada tecla no Nome ou na caixa
  // de colar redesenhava um <select> por pessoa (0,5 a 1,3 s por tecla no
  // Pixel 7 com 3.000 a 5.000 pessoas, QA de 30/12).
  const linhas = useMemo(
    () => (
    <ul className="mt-3 divide-y divide-rule border-y border-rule">
      {estado.pessoas.map((p, i) => (
        <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 [contain-intrinsic-size:auto_3.5rem] [content-visibility:auto]">
          <span className="min-w-0 basis-full hyphens-auto break-words sm:basis-0 sm:flex-1">{p.nome || <span className="text-ink-3">Pessoa {i + 1}</span>}</span>
          <label className="sr-only" htmlFor={`pn-${p.id}`}>
            Numeração de {p.nome || `pessoa ${i + 1}`} (linha {i + 1})
          </label>
          <select
            id={`pn-${p.id}`}
            value={p.numero ?? 'pendente'}
            onChange={(e) =>
              mudar({
                pessoas: estado.pessoas.map((x) => (x.id === p.id ? { ...x, numero: e.target.value === 'pendente' ? null : Number(e.target.value) } : x)),
              })
            }
            className="min-h-11 border border-campo bg-paper px-2 font-display font-bold"
          >
            {NUMEROS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
            <option value="pendente">Pendente</option>
          </select>
          {p.grupo && <span className="text-sm text-ink-2">{p.grupo}</span>}
          <button
            type="button"
            data-remover
            // Enter ou Espaço segurado repetia o clique e apagava várias
            // pessoas (QA de 08/12).
            onKeyDown={(e) => e.repeat && e.preventDefault()}
            onClick={() => {
              // Duplo toque: a linha de baixo subia para baixo do dedo e o
              // segundo toque apagava outra pessoa (QA de 05/12).
              if (Date.now() - ultimoRemover < 700) return
              ultimoRemover = Date.now()
              mudar({ pessoas: estado.pessoas.filter((x) => x.id !== p.id) })
              anunciar(`Saiu da lista: ${p.nome || `pessoa ${i + 1}`}. ${contar(estado.pessoas.length - 1)}`)
              // O botão sumia com a linha e o foco caía no <body> (QA de 03/12):
              // vai para o Remover seguinte, o anterior ou o campo do nome.
              requestAnimationFrame(() => {
                const bs = document.querySelectorAll<HTMLElement>('[data-remover]')
                focarVisivel(bs[i] ?? bs[i - 1] ?? document.getElementById('p-nome'))
              })
            }}
            className="inline-flex min-h-11 items-center px-2 text-sm underline underline-offset-4 hover:text-tower-red"
            aria-label={`Remover ${p.nome || `pessoa ${i + 1}`} (linha ${i + 1})`}
          >
            Remover
          </button>
        </li>
      ))}
    </ul>
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [estado.pessoas],
  )

  return (
    <div className="mt-6">
      <p className="border-l-4 border-ink bg-paper-2 px-4 py-3 text-[0.92rem]">
        O nome é opcional — pode ser apelido, iniciais ou matrícula. Ele fica só nesta tela: não vai
        para a mensagem, para o arquivo nem para o que fica salvo no navegador.
      </p>
      <p role="status" className="sr-only">{acao}</p>

      <form onSubmit={adicionar} className="mt-4 grid gap-3 sm:grid-cols-[1.4fr_0.8fr_1.2fr_auto] sm:items-end">
        <div>
          <label htmlFor="p-nome" className="block font-display text-sm font-bold">
            Nome <span className="font-normal text-ink-3">(opcional)</span>
          </label>
          <input id="p-nome" ref={nomeRef} value={nome} onChange={(e) => setNome(cortar(e.target.value, 60))} onKeyDown={(e) => e.repeat && e.key === 'Enter' && e.preventDefault()} autoComplete="off" className={`${CAMPO_TXT} mt-1`} />
        </div>
        <div>
          <label htmlFor="p-numero" className="block font-display text-sm font-bold">
            Numeração
          </label>
          <select id="p-numero" value={numero} onChange={(e) => setNumero(e.target.value)} required className={`${CAMPO_TXT} mt-1`}>
            <option value="">Escolha</option>
            {NUMEROS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
            <option value="pendente">Pendente</option>
          </select>
        </div>
        <div>
          <label htmlFor="p-grupo" className="block font-display text-sm font-bold">
            Setor ou grupo <span className="font-normal text-ink-3">(opcional)</span>
          </label>
          <input id="p-grupo" list="grupos-sugeridos" value={grupo} onChange={(e) => setGrupo(cortar(e.target.value, 40))} autoComplete="off" className={`${CAMPO_TXT} mt-1`} />
          <datalist id="grupos-sugeridos">
            {GRUPOS_SUGERIDOS.map((g) => (
              <option key={g} value={g} />
            ))}
          </datalist>
        </div>
        <button type="submit" className="btn btn-ink" disabled={!numero}>
          Adicionar
        </button>
      </form>
      <div role="alert">
        {cheio && lotada && (
          <p className="mt-2 font-semibold text-tower-red-deep">
            A grade aceita até {LIMITE_PESSOAS.toLocaleString('pt-BR')} pessoas. Para incluir mais alguém, remova uma pessoa da lista.
          </p>
        )}
      </div>

      <details className="mt-5 border border-rule p-4">
        <summary className="flex min-h-11 cursor-pointer items-center font-display font-bold">Colar uma lista ou importar planilha</summary>
        <p className="mt-2 text-sm text-ink-2">
          Uma pessoa por linha, com a numeração em qualquer posição: <code>Carlos, 40</code> ou só{' '}
          <code>40</code>. Para quem ainda não sabe, escreva <code>?</code>, <code>pendente</code> ou <code>não sei</code>. Para
          separar por setor, comece com a linha de títulos <code>nome, numeração, setor</code> (em
          qualquer ordem).
        </p>
        <label htmlFor="colar" className="sr-only">
          Lista para colar
        </label>
        <textarea
          id="colar"
          value={colado}
          onChange={(e) => setColado(e.target.value)}
          rows={5}
          placeholder={'nome, numeração, setor\nCarlos, 40, Expedição\nJoão, 42, Logística'}
          className="mt-3 w-full border border-campo bg-paper p-3 font-mono text-sm focus:border-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-ink"
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-ink" onClick={() => importar(colado)} disabled={!colado.trim()}>
            Interpretar lista
          </button>
          <label className="btn btn-ghost relative cursor-pointer">
            Importar arquivo CSV
            <input type="file" accept=".csv,.txt,text/csv,text/plain" onChange={arquivo} className="sr-only" />
          </label>
          <button type="button" onClick={baixarModelo} onKeyDown={(e) => e.repeat && e.preventDefault()} className="inline-flex min-h-11 items-center text-sm underline underline-offset-4 hover:text-tower-red">
            Baixar modelo de planilha
          </button>
        </div>
        <div role="status" ref={impRef} tabIndex={-1} className="mt-4 text-[0.95rem]">
        {imp && (
          <div>
            <p className="font-semibold">
              {imp.pessoas.length ? `${pessoas(imp.pessoas.length)} ${imp.pessoas.length === 1 ? 'adicionada' : 'adicionadas'}.` : 'Nenhuma pessoa reconhecida.'}
              {imp.cabecalhos ? ' Cabeçalho ignorado.' : ''}
            </p>
            {imp.ignoradas.length > 0 && (
              <>
                <p className="mt-2 text-tower-red-deep">
                  {foraLinhas === 0
                    ? 'Parte da lista ficou de fora:'
                    : `${foraLinhas === 1 ? 'Uma linha ficou de fora' : `${foraLinhas.toLocaleString('pt-BR')} linhas ficaram de fora`} — confira e adicione à mão:`}
                </p>
                <ul className="mt-1 list-disc pl-5 text-sm">
                  {imp.ignoradas.slice(0, 10).map((x) => (
                    <li key={`${x.linha}-${x.texto}`}>
                      {x.linha ? `linha ${x.linha}: ` : ''}
                      <code>{x.texto}</code> — {x.motivo}
                    </li>
                  ))}
                </ul>
                {imp.ignoradas.length > 10 && (
                  <p className="mt-1 text-sm">e mais {imp.ignoradas.length - 10} {imp.ignoradas.length - 10 === 1 ? 'linha' : 'linhas'} — confira a lista original.</p>
                )}
              </>
            )}
          </div>
        )}
        </div>
      </details>

      {estado.pessoas.length > 0 && (
        <div className="mt-6">
          <h3 className="font-display text-base font-bold">
            {pessoas(estado.pessoas.length)} na lista
          </h3>
          <div role="status">
            {dup.length > 0 && (
              <p className="mt-2 text-[0.95rem] font-semibold text-tower-red-deep">
                Nome repetido: {dup.join(', ')}. Pode ser a mesma pessoa lançada duas vezes.
              </p>
            )}
          </div>
          {linhas}
        </div>
      )}
    </div>
  )
}

/* ---------------------------------------------------------- etapa pedido */

function EtapaPedido({
  estado,
  resultado,
  conf,
  mudar,
  titulo,
  voltar,
  gerar,
}: {
  estado: Estado
  resultado: Resultado
  conf: ReturnType<typeof conferir>
  mudar: (p: Partial<Estado>) => void
  titulo: React.RefObject<HTMLHeadingElement | null>
  voltar: () => void
  gerar: () => void
}) {
  const ppp = estado.paresPorPessoa
  const res = estado.reserva
  const pct = res.tipo === 'percentual' ? res.pct : 0
  // "Outro" é um modo escolhido, não um valor: antes, digitar "10" passava
  // pelo "1", que casava com o chip de 1 par, e o campo sumia no meio da
  // digitação (o mesmo com "50" e o chip de 5%). QA 26/11/2026.
  const [outroPares, setOutroPares] = useState(![1, 2].includes(ppp))
  const [textoPpp, setTextoPpp] = useState(String(ppp))
  const pppInvalido = outroPares && !lerQuantidade(textoPpp, PARES_POR_PESSOA_MAX)
  const [outroPct, setOutroPct] = useState(res.tipo === 'percentual' && ![5, 10, 15].includes(res.pct))
  const [textoPct, setTextoPct] = useState(String(pct))
  const pctInvalido = textoPct.trim() === '' || lerQuantidade(textoPct, RESERVA_PCT_MAX) === null
  const usados = resultado.linhas.filter((l) => l.pessoas > 0)

  function porNumero(n: string, v: number) {
    const atual = res.tipo === 'numeracao' ? res.porNumero : {}
    const novo = { ...atual }
    if (v > 0) novo[n] = v
    else delete novo[n]
    mudar({ reserva: { tipo: 'numeracao', porNumero: novo } })
  }

  return (
    <section aria-labelledby="etapa">
      <h2 id="etapa" ref={titulo} tabIndex={-1} className="scroll-mt-4 text-2xl outline-none sm:text-3xl">
        Monte o pedido
      </h2>
      <p className="mt-3 text-ink-2">Dá para ajustar tudo depois. Se não precisar mudar nada, é só gerar a grade.</p>

      <fieldset className="mt-8">
        <legend className="font-display text-lg font-bold">Quantos pares por pessoa?</legend>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {[1, 2].map((n) => (
            <label key={n} className={CHIP(!outroPares && ppp === n)}>
              <input
                type="radio"
                name="ppp"
                checked={!outroPares && ppp === n}
                onChange={() => {
                  rastrearFerramenta('pares-por-pessoa', String(n), FERRAMENTA)
                  setOutroPares(false)
                  mudar({ paresPorPessoa: n })
                }}
                className="sr-only"
              />
              {pares(n)}
            </label>
          ))}
          <label className={CHIP(outroPares)}>
            <input
              type="radio"
              name="ppp"
              checked={outroPares}
              onChange={() => {
                setOutroPares(true)
                setTextoPpp('3')
                mudar({ paresPorPessoa: 3 })
              }}
              className="sr-only"
            />
            Outro
          </label>
          {outroPares && (
            <>
              <label htmlFor="ppp-outro" className="sr-only">
                Pares por pessoa
              </label>
              <input
                id="ppp-outro"
                type="text"
                inputMode="numeric"
                value={textoPpp}
                onChange={(e) => {
                  setTextoPpp(e.target.value)
                  const q = lerQuantidade(e.target.value, PARES_POR_PESSOA_MAX)
                  if (q) mudar({ paresPorPessoa: q })
                }}
                onBlur={() => rastrearFerramenta('pares-por-pessoa', String(ppp), FERRAMENTA)}
                aria-invalid={pppInvalido || undefined}
                aria-describedby={pppInvalido ? 'ppp-outro-msg' : undefined}
                className={`${CAMPO_NUM} ${pppInvalido ? 'border-tower-red' : ''}`}
              />
              {/* O campo mostrava "11" e a conta usava 1, sem aviso (QA de 03/12). */}
              {pppInvalido && (
                <span id="ppp-outro-msg" className="basis-full text-sm font-semibold text-tower-red-deep">
                  Use um número inteiro de 1 a {PARES_POR_PESSOA_MAX}. Valendo agora: {ppp}.
                </span>
              )}
              <AvisoCalmo texto={pppInvalido ? `Use um número inteiro de 1 a ${PARES_POR_PESSOA_MAX}. Valendo agora: ${ppp}.` : ''} />
            </>
          )}
        </div>
        {ppp > 1 && (
          <p className="mt-2 text-sm text-ink-2">
            {resultado.pessoas.toLocaleString('pt-BR')} {resultado.pessoas === 1 ? 'pessoa' : 'pessoas'} × {ppp} pares = {resultado.base.toLocaleString('pt-BR')} pares-base. Cada número é multiplicado igual: 10 pessoas no 40 viram {10 * ppp} pares.
          </p>
        )}
      </fieldset>

      <fieldset className="mt-8">
        <legend className="font-display text-lg font-bold">Quer incluir pares de reserva?</legend>
        <p className="mt-1 max-w-2xl text-sm text-ink-2">
          A reserva é uma decisão sua. Não existe percentual técnico de referência para ela: na
          prática, serve para admissões e para trocas por dano, e vale conforme a rotatividade da
          equipe.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {(
            [
              ['nenhuma', 'Sem reserva'],
              ['percentual', 'Percentual'],
              ['numeracao', 'Por numeração'],
            ] as const
          ).map(([t, r]) => (
            <label key={t} className={CHIP(res.tipo === t)}>
              <input
                type="radio"
                name="reserva"
                checked={res.tipo === t}
                onChange={() => {
                  rastrearFerramenta('reserva', t, FERRAMENTA)
                  setOutroPct(false)
                  mudar({
                    reserva:
                      t === 'nenhuma'
                        ? { tipo: 'nenhuma' }
                        : t === 'percentual'
                          ? { tipo: 'percentual', pct: 5 }
                          : { tipo: 'numeracao', porNumero: sugestaoPorNumeracao(new Map(usados.map((l) => [l.numero, l.pessoas]))) },
                  })
                }}
                className="sr-only"
              />
              {r}
            </label>
          ))}
        </div>

        {res.tipo === 'percentual' && (
          <div className="mt-4">
            <p className="font-display text-sm font-bold">Percentual sobre os pares-base</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {[5, 10, 15].map((p) => (
                <label key={p} className={CHIP(!outroPct && pct === p)}>
                  <input
                    type="radio"
                    name="pct"
                    checked={!outroPct && pct === p}
                    onChange={() => {
                      rastrearFerramenta('reserva-percentual', String(p), FERRAMENTA)
                      setOutroPct(false)
                      mudar({ reserva: { tipo: 'percentual', pct: p } })
                    }}
                    className="sr-only"
                  />
                  {p}%
                </label>
              ))}
              <label className={CHIP(outroPct)}>
                <input
                  type="radio"
                  name="pct"
                  checked={outroPct}
                  onChange={() => {
                    setOutroPct(true)
                    setTextoPct('8')
                    mudar({ reserva: { tipo: 'percentual', pct: 8 } })
                  }}
                  className="sr-only"
                />
                Outro
              </label>
              {outroPct && (
                <span className="flex items-center gap-1">
                  <label htmlFor="pct-outro" className="sr-only">
                    Percentual de reserva
                  </label>
                  <input
                    id="pct-outro"
                    type="text"
                    inputMode="numeric"
                    value={textoPct}
                    onChange={(e) => {
                      setTextoPct(e.target.value)
                      const q = lerQuantidade(e.target.value, RESERVA_PCT_MAX)
                      if (q !== null && e.target.value.trim() !== '') mudar({ reserva: { tipo: 'percentual', pct: q } })
                    }}
                    onBlur={() => rastrearFerramenta('reserva-percentual', String(pct), FERRAMENTA)}
                    aria-invalid={pctInvalido || undefined}
                    aria-describedby={pctInvalido ? 'pct-outro-msg' : undefined}
                    className={`${CAMPO_NUM} ${pctInvalido ? 'border-tower-red' : ''}`}
                  />
                  <span className="font-display font-bold">%</span>
                </span>
              )}
              {/* "60", "5,5" e "100" ficavam escritos e a conta seguia com outro
                  percentual, sem aviso (QA de 03/12). */}
              {outroPct && pctInvalido && (
                <span id="pct-outro-msg" className="basis-full text-sm font-semibold text-tower-red-deep">
                  Use um número inteiro de 0 a {RESERVA_PCT_MAX}. Valendo agora: {pct}%.
                </span>
              )}
              <AvisoCalmo texto={outroPct && pctInvalido ? `Use um número inteiro de 0 a ${RESERVA_PCT_MAX}. Valendo agora: ${pct}%.` : ''} />
            </div>
            <DescricaoReserva texto={resultado.reservaDescricao} />
          </div>
        )}

        {res.tipo === 'numeracao' && (
          <div className="mt-4">
            <p className="max-w-2xl text-sm text-ink-2">
              Começamos com um par a mais nos números que, juntos, somam metade da equipe — os mais
              frequentes — e nenhum nos menos pedidos. Ajuste como quiser.
            </p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {usados.map((l) => {
                const n = String(l.numero)
                const v = res.porNumero[n] ?? 0
                return (
                  <li key={n} className="flex flex-wrap items-center gap-2 border border-rule px-3 py-1.5">
                    <span className="w-24 shrink-0 whitespace-nowrap font-display font-bold">
                      {n} <span className="text-xs font-normal text-ink-3">({l.pessoas.toLocaleString('pt-BR')})</span>
                    </span>
                    <button
                      type="button"
                      className={BOTAO_PASSO} onKeyDown={semRepeticao}
                      onClick={(ev) => {
                        porNumero(n, Math.max(0, v - 1))
                        // No 0 o botão desabilita e o foco caía no <body> (QA de
                        // 11/12): passa para o "+" do mesmo número.
                        const mais = ev.currentTarget.parentElement?.querySelector<HTMLButtonElement>('[data-mais]')
                        if (v - 1 <= 0) requestAnimationFrame(() => mais?.focus())
                      }}
                      disabled={!v}
                      aria-label={`Menos um par de reserva no ${n}`}
                    >
                      −
                    </button>
                    <span className="w-8 text-center font-display text-lg font-bold tabular-nums" aria-hidden="true">
                      {v}
                    </span>
                    <span className="sr-only" aria-live="polite">{`Reserva no ${n}: ${v}`}</span>
                    <button type="button" data-mais className={BOTAO_PASSO} onKeyDown={semRepeticao} onClick={() => porNumero(n, v + 1)} aria-label={`Mais um par de reserva no ${n}`}>
                      +
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </fieldset>

      <fieldset className="mt-8">
        <legend className="font-display text-lg font-bold">
          Já sabe qual modelo precisa? <span className="text-sm font-normal text-ink-3">(opcional)</span>
        </legend>
        {ehFamilia(estado.calcado) && (
          <p className="mt-2 text-sm text-ink-2">
            Do teste de calçado: <strong>{NOME_FAMILIA[estado.calcado]}</strong>.
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {(
            [
              ['sim', 'Sim'],
              ['nao', 'Não'],
              ['avaliando', 'Estou avaliando'],
            ] as [SabeModelo, string][]
          ).map(([v, r]) => (
            <label key={v} className={CHIP(estado.modelo?.sabe === v)}>
              <input
                type="radio"
                name="modelo"
                checked={estado.modelo?.sabe === v}
                onChange={() => {
                  rastrearFerramenta('sabe-modelo', v, FERRAMENTA)
                  mudar({ modelo: { sabe: v, nome: v === 'sim' ? estado.modelo?.nome : undefined } })
                }}
                className="sr-only"
              />
              {r}
            </label>
          ))}
        </div>
        {estado.modelo?.sabe === 'sim' && (
          <div className="mt-3 max-w-md">
            <label htmlFor="modelo-nome" className="block text-sm font-bold">
              Qual? <span className="font-normal text-ink-3">(vai na mensagem, se você preencher)</span>
            </label>
            <input
              id="modelo-nome"
              value={estado.modelo.nome ?? ''}
              onChange={(e) => mudar({ modelo: { sabe: 'sim', nome: cortar(e.target.value, 80) } })}
              autoComplete="off"
              className={`${CAMPO_TXT} mt-1`}
            />
          </div>
        )}
        {estado.modelo && estado.modelo.sabe !== 'sim' && !estado.calcado && (
          <p className="mt-3 text-[0.95rem]">
            <Link
              href="/ferramentas/qual-calcado-usar/"
              className="font-semibold underline underline-offset-4 hover:text-tower-red"
              onClick={() => rastrearCta('qual-calcado', CAMINHO)}
            >
              Descobrir qual calçado é ideal
            </Link>{' '}
            — a grade fica salva aqui enquanto isso.
          </p>
        )}
      </fieldset>

      {/* Conferência antes de gerar */}
      <div className="mt-10 border border-ink bg-paper-2 p-5 sm:p-6">
        <h3 className="font-display text-lg font-bold">Confira sua equipe</h3>
        <dl className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,6.5rem),1fr))] gap-x-6 gap-y-3 sm:grid-cols-4">
          <Dado rotulo="Com numeração" valor={resultado.pessoas.toLocaleString('pt-BR')} />
          <Dado rotulo="Pendentes" valor={resultado.pendentes.toLocaleString('pt-BR')} />
          <Dado rotulo="Maior concentração" valor={listaPt(resultado.maisFrequentes.map(String)) || '—'} />
          <Dado rotulo="Faixa" valor={resultado.faixa ? `${resultado.faixa.min}–${resultado.faixa.max}` : '—'} />
        </dl>
        {resultado.pendentes > 0 && (
          <p className="mt-4 text-[0.95rem]">
            {pessoas(resultado.pendentes)} sem numeração {resultado.pendentes === 1 ? 'fica' : 'ficam'} fora do pedido. A reserva não
            cobre pendências: são coisas diferentes.
          </p>
        )}
        <Conferencia conf={conf} />
        {(conf.tipo === 'faltam' || conf.tipo === 'sobram') && (
          <button type="button" onClick={voltar} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4 hover:text-tower-red">
            Voltar e corrigir
          </button>
        )}
      </div>

      {/* Ordem do DOM = ordem que o celular mostra (Gerar em cima), para o Tab
          seguir o que se vê; no computador, row-reverse põe o Voltar à esquerda. */}
      {resultado.pedido === 0 && (
        <p className="mt-6 font-semibold text-tower-red-deep">
          Sem nenhuma numeração informada não há grade para gerar. Volte e informe a numeração de pelo menos uma pessoa.
        </p>
      )}
      <div className="mt-8 flex flex-col gap-3 sm:flex-row-reverse sm:justify-end">
        <button type="button" onClick={gerar} className="btn btn-red sm:min-w-56" disabled={resultado.pedido === 0}>
          Gerar grade <IconeSeta />
        </button>
        <button type="button" onClick={voltar} className="btn btn-ghost">
          Voltar
        </button>
      </div>
    </section>
  )
}

function Dado({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div>
      <dt className="hyphens-auto text-xs uppercase tracking-wide text-ink-2">{rotulo}</dt>
      <dd className="mt-1 font-display text-[max(1rem,min(1.5rem,6vw))] font-bold tabular-nums [overflow-wrap:normal]">{valor}</dd>
    </div>
  )
}

/* ------------------------------------------------------------- resultado */

// Travas de duplo toque fora do estado do React: valem entre renderizações.
let ultimoRemover = 0
const ultimaSaida: Record<string, number> = {}
const saidaRepetida = (qual: 'csv' | 'imprimir' | 'modelo' | 'copiar') => {
  const agora = Date.now()
  if (agora - (ultimaSaida[qual] ?? 0) < 1000) return true
  ultimaSaida[qual] = agora
  return false
}

function baixar(nome: string, conteudo: string) {
  const blob = new Blob([conteudo], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function ResultadoGrade({
  estado,
  r,
  conf,
  titulo,
  tamanho,
  editar,
  ajustar,
  pedirLimpar,
}: {
  estado: Estado
  r: Resultado
  conf: ReturnType<typeof conferir>
  titulo: React.RefObject<HTMLHeadingElement | null>
  tamanho: boolean
  editar: () => void
  ajustar: () => void
  pedirLimpar: () => void
}) {
  const [feito, setFeito] = useState('')
  const mensagem = mensagemWhatsApp(r, estado)
  const ultimoEnvio = useRef(0)
  const linkZap = linkWhatsApp('ferramenta-grade', mensagem.length > LIMITE_MENSAGEM ? undefined : mensagem)
  const maior = Math.max(1, ...r.linhas.map((l) => l.pedido))
  const grande = r.pessoas + r.pendentes > 30
  const modelo = estado.modelo?.sabe === 'sim' ? estado.modelo.nome?.trim() : undefined
  const data = new Date().toLocaleDateString('pt-BR')
  // Limpa antes: a segunda cópia ou o segundo CSV gravavam a mesma frase, o
  // DOM não mudava e o leitor de tela ficava calado (QA de 17/12).
  function avisar(texto: string) {
    setFeito('')
    window.setTimeout(() => setFeito(texto), 100)
  }

  async function copiar() {
    // Enter segurado copiava ~30 vezes por segundo e contava o evento a cada
    // vez (QA de 23/12): mesma trava de 1 s do CSV e da impressão.
    if (saidaRepetida('copiar')) return
    rastrearCta('copiar-grade', CAMINHO)
    try {
      await navigator.clipboard.writeText(textoGrade(r, estado))
      avisar('Grade copiada.')
    } catch {
      avisar('Não foi possível copiar. Selecione a tabela e copie à mão.')
    }
  }
  function csv() {
    if (saidaRepetida('csv')) return
    rastrearCta('baixar-csv', CAMINHO)
    // Data local, não UTC: depois das 21h em Fortaleza o arquivo saía com o dia
    // seguinte, diferente da impressão (QA de 03/12).
    const d = new Date()
    const hoje = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    baixar(`grade-de-calcados-${hoje}.csv`, csvGrade(r))
    avisar('Arquivo CSV baixado.')
  }
  function imprimir() {
    if (saidaRepetida('imprimir')) return
    rastrearCta('imprimir-grade', CAMINHO)
    // A classe restringe a impressão ao bloco da grade só nesta ação: o
    // resto do site continua imprimindo como sempre.
    document.body.classList.add('imprimindo-grade')
    const fim = () => {
      document.body.classList.remove('imprimindo-grade')
      window.removeEventListener('afterprint', fim)
    }
    window.addEventListener('afterprint', fim)
    window.print()
  }

  return (
    <section aria-labelledby="etapa" data-resultado>
      <h2 id="etapa" ref={titulo} tabIndex={-1} className="scroll-mt-4 text-2xl outline-none sm:text-3xl">
        Grade da sua equipe
      </h2>

      <dl className="mt-6 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] border border-ink sm:grid-cols-4">
        {[
          ['Pessoas com numeração', r.pessoas],
          ['Pares por pessoa', r.paresPorPessoa],
          ['Pares-base', r.base],
          ['Reserva', r.reserva],
        ].map(([k, v]) => (
          // "156.050" passava da célula com o celular deitado (QA de 20/12):
          // fonte com teto menor pela largura.
          <div key={k} className="border-b border-r border-rule px-4 py-3">
            <dt className="hyphens-auto text-xs uppercase tracking-wide text-ink-2">{k}</dt>
            <dd className="mt-1 font-display text-[max(1rem,min(1.5rem,4.5vw))] font-bold tabular-nums [overflow-wrap:normal]">{Number(v).toLocaleString('pt-BR')}</dd>
          </div>
        ))}
        {/* O total ocupa a linha inteira em toda largura: numa quinta coluna,
            "160.000 pares" já passava da célula com o celular deitado e
            "1.440.000 pares" fazia a página rolar para o lado (QA de 23/12). */}
        <div className="col-span-full bg-ink px-4 py-3 text-paper">
          <dt className="text-xs uppercase tracking-wide text-paper/75">Total do pedido</dt>
          {/* "172.048 pares" a 320 px com texto a 200% saía 43 px da tela
              (QA de 14/12): fonte com teto pela largura. */}
          <dd className="mt-1 font-display text-[max(1.25rem,min(1.875rem,8vw))] font-bold tabular-nums [overflow-wrap:normal]" data-total>
            {pares(r.pedido)}
          </dd>
        </div>
      </dl>
      <p className="mt-3 text-[0.95rem] text-ink-2">{r.reservaDescricao}</p>

      {r.pendentes > 0 && (
        <p className="mt-3 border-l-4 border-tower-red bg-tower-red-soft px-4 py-3 text-[0.95rem]" role="note">
          <strong>{pessoas(r.pendentes)} com numeração pendente</strong> {r.pendentes === 1 ? 'não está' : 'não estão'} no pedido. Quando
          souber os números, some à grade — a reserva não substitui essa conferência.
        </p>
      )}
      {(conf.tipo === 'faltam' || conf.tipo === 'sobram') && (
        <div className="mt-3 border-l-4 border-tower-red bg-tower-red-soft px-4 py-3">
          <Conferencia conf={conf} />
          <button type="button" onClick={editar} className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">
            Corrigir a grade
          </button>
        </div>
      )}

      {/* Celular: um cartão por número. */}
      <ul className="mt-6 space-y-2 md:hidden" aria-label="Grade por numeração">
        {r.linhas.map((l) => (
          <li key={l.numero} className="border border-rule px-4 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-display text-2xl font-bold"><span className="sr-only">Numeração </span>{l.numero}<span className="sr-only">:</span></span>
              <span className="min-w-0 text-right font-display text-lg font-bold [overflow-wrap:anywhere]">{pares(l.pedido)}</span>
            </div>
            <p className="mt-1 text-sm text-ink-2">
              {pessoas(l.pessoas)}
              {/* Com milhar, como o resto da tela: "= 40000 · reserva +4000" (QA de 26/12). */}
              {r.paresPorPessoa > 1 ? ` × ${r.paresPorPessoa} = ${mil(l.base)}` : ''}
              {l.reserva ? ` · reserva +${mil(l.reserva)}` : ''}
            </p>
            <span className="mt-2 block h-2 bg-tower-red" style={{ width: `${(l.pedido / maior) * 100}%` }} aria-hidden="true" />
          </li>
        ))}
      </ul>

      {/* Computador: tabela. */}
      {/* Contêiner próprio de rolagem: com texto a 200% ou números enormes a
          tabela estourava a página (QA de 03/12). */}
      <div className="mt-6 hidden overflow-x-auto md:block" role="region" aria-label="Grade de calçados por numeração" tabIndex={0}>
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">Grade de calçados por numeração</caption>
        <thead>
          <tr className="border-b-2 border-ink font-display text-sm">
            <th scope="col" className="py-2 pr-4">Numeração</th>
            <th scope="col" className="py-2 pr-4 text-right">Pessoas</th>
            <th scope="col" className="py-2 pr-4 text-right">Pares-base</th>
            <th scope="col" className="py-2 pr-4 text-right">Reserva</th>
            <th scope="col" className="py-2 pr-4 text-right">Pedido</th>
            <th scope="col" className="w-2/5 py-2">Distribuição</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {r.linhas.map((l) => (
            <tr key={l.numero} className="border-b border-rule">
              <th scope="row" className="py-2 pr-4 font-display text-lg font-bold">{l.numero}</th>
              <td className="py-2 pr-4 text-right">{mil(l.pessoas)}</td>
              <td className="py-2 pr-4 text-right">{mil(l.base)}</td>
              <td className="py-2 pr-4 text-right">{l.reserva ? mil(l.reserva) : '—'}</td>
              <td className="py-2 pr-4 text-right font-display font-bold">{mil(l.pedido)}</td>
              <td className="py-2">
                <span className="block h-3 bg-tower-red" style={{ width: `${(l.pedido / maior) * 100}%` }} aria-hidden="true" />
              </td>
            </tr>
          ))}
          <tr className="border-t-2 border-ink font-display font-bold">
            <th scope="row" className="py-2 pr-4">Total</th>
            <td className="py-2 pr-4 text-right">{mil(r.pessoas)}</td>
            <td className="py-2 pr-4 text-right">{mil(r.base)}</td>
            <td className="py-2 pr-4 text-right">{mil(r.reserva)}</td>
            <td className="py-2 pr-4 text-right">{mil(r.pedido)}</td>
            <td />
          </tr>
        </tbody>
      </table>
      </div>

      {r.ranking.length > 1 && (
        <p className="mt-4 text-[0.95rem]">
          <strong>Numerações com mais pares:</strong>{' '}
          {r.ranking.map((l, i) => `${i + 1}º ${l.numero} — ${pares(l.pedido)}`).join(' · ')}
          {r.faixa && <> · faixa de {r.faixa.min} a {r.faixa.max}</>}
        </p>
      )}

      {r.grupos.length > 1 && (
        <div className="mt-8">
          <h3 className="font-display text-lg font-bold">Grade por setor</h3>
          <p className="mt-1 text-sm text-ink-2">Sem reserva, que fica no total. Útil quando cada setor recebe um modelo.</p>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {r.grupos.map((g) => (
              <li key={g.nome} className="border border-rule p-4">
                <p className="font-display font-bold">
                  {g.nome} <span className="font-normal text-ink-2">— {pessoas(g.pessoas)}{g.pendentes ? `, +${mil(g.pendentes)} pendente${g.pendentes === 1 ? '' : 's'}` : ''}</span>
                </p>
                <p className="mt-2 text-[0.95rem] tabular-nums">
                  {g.linhas.map((x) => `${x.numero}: ${mil(x.pares)}`).join(' · ') || 'Só pendentes'}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Pedido sugerido: o formato que vira orçamento. */}
      <div className="mt-8 border border-rule bg-paper-2 p-5">
        <h3 className="font-display text-lg font-bold">Pedido sugerido</h3>
        <p className="mt-2 text-[0.95rem]">
          Produto: <strong>{modelo || (ehFamilia(estado.calcado) ? NOME_FAMILIA[estado.calcado] : 'a definir')}</strong>
        </p>
        <ul className="mt-2 columns-[9rem] gap-6 text-[0.95rem] tabular-nums">
          {r.linhas
            .filter((l) => l.pedido > 0)
            .map((l) => (
              <li key={l.numero}>
                Numeração {l.numero} — {pares(l.pedido)}
              </li>
            ))}
        </ul>
        {modelo && <p className="mt-3 text-sm text-ink-2">Seu pedido estimado para {modelo}: {pares(r.pedido)}. Disponibilidade e prazo se confirmam no orçamento.</p>}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" onClick={copiar} onKeyDown={(e) => e.repeat && e.preventDefault()} className="btn btn-ghost">
          Copiar grade
        </button>
        <button type="button" onClick={csv} onKeyDown={(e) => e.repeat && e.preventDefault()} className="btn btn-ghost">
          Baixar CSV
        </button>
        <button type="button" onClick={imprimir} onKeyDown={(e) => e.repeat && e.preventDefault()} className="btn btn-ghost">
          Imprimir ou salvar em PDF
        </button>
        <span role="status" className="text-sm text-ink-2">
          {feito}
        </span>
      </div>

      {/* CTA principal */}
      <div className="mt-10 band-ink p-6 sm:p-8">
        <h3 className="text-xl sm:text-2xl">Grade pronta. Quer cotar?</h3>
        <p className="mt-3 max-w-xl text-paper/80">
          {grande
            ? 'A mensagem já vai com a grade inteira. Para equipes desse tamanho, vale combinar um par de amostra por faixa de numeração antes de fechar: é o que mais evita troca depois da entrega.'
            : 'A mensagem já vai com a grade inteira, sem nenhum nome. A gente responde com as opções, preço e prazo.'}
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <a
            href={linkZap}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-zap"
            onClick={(ev) => {
              // Duplo clique abria duas abas do WhatsApp (QA de 03/12); a barra e
              // o orçamento já tinham esta guarda.
              const agora = Date.now()
              if (agora - ultimoEnvio.current < 1000) {
                ev.preventDefault()
                return
              }
              ultimoEnvio.current = agora
              rastrearWhatsApp({
                contexto: 'ferramenta-grade',
                pagina: CAMINHO,
                secao: 'resultado',
                publico: 'b2b',
                categoria: faixaEquipe(r.pessoas + r.pendentes),
              })
            }}
          >
            <IconeWhatsApp />
            Enviar grade para a Tower
            <span className="sr-only"> (WhatsApp, abre em nova aba)</span>
          </a>
        </div>
        <details className="mt-5 text-xs text-paper/60">
          <summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4">Ver a mensagem que vai ser enviada</summary>
          <p className="mt-3 whitespace-pre-line italic leading-relaxed">{mensagem}</p>
        </details>
      </div>

      {/* Próximos passos: cada pergunta tem a sua ferramenta ou o seu texto. */}
      <div className="mt-10 grid gap-3 sm:grid-cols-3">
        <Proximo
          href="/ferramentas/qual-calcado-usar/"
          eyebrow="Qual calçado?"
          texto="Descobrir o tipo certo para a atividade"
          cta="qual-calcado"
        />
        {tamanho ? (
          <Proximo href="/ferramentas/tamanho-de-botina/" eyebrow="Alguém não sabe o número?" texto="Calcular o tamanho pelo pé" cta="tamanho-botina" />
        ) : (
          <Proximo
            href="/conhecimento/grade-de-numeracao-como-definir-para-a-equipe/"
            eyebrow="Alguém não sabe o número?"
            texto="Como levantar a numeração pessoa a pessoa"
            cta="levantar-numeracao"
          />
        )}
        <Proximo
          href="/conhecimento/quantos-pares-por-ano-calcular-a-reposicao/"
          eyebrow="E ao longo do ano?"
          texto="Quantos pares a equipe consome"
          cta="reposicao-anual"
        />
      </div>

      <div className="mt-8 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <button type="button" onClick={editar} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:text-tower-red">
          Editar a equipe
        </button>
        <button type="button" onClick={ajustar} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:text-tower-red">
          Ajustar pares e reserva
        </button>
        <button type="button" onClick={pedirLimpar} onKeyDown={(e) => e.repeat && e.preventDefault()} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 hover:text-tower-red">
          Começar outra grade
        </button>
      </div>

      {/* Versão de impressão: só a grade, com data e origem. */}
      <div data-imprimir className="hidden">
        <p style={{ fontSize: 11 }}>Tower EPI&rsquo;s · {data}</p>
        <h2 style={{ fontSize: 20, margin: '4px 0 12px' }}>GRADE DE CALÇADOS</h2>
        <p style={{ fontSize: 12 }}>
          Produto: {modelo || (ehFamilia(estado.calcado) ? NOME_FAMILIA[estado.calcado] : 'a definir')} · Pessoas com numeração: {mil(r.pessoas)} · Pares por pessoa: {r.paresPorPessoa} · Reserva: {mil(r.reserva)}
          {r.pendentes ? ` · Pendentes (fora do total): ${mil(r.pendentes)}` : ''}
        </p>
        <table style={{ borderCollapse: 'collapse', marginTop: 12, fontSize: 13 }}>
          <thead>
            <tr>
              {['Numeração', 'Pessoas', 'Pares-base', 'Reserva', 'Pedido'].map((h) => (
                <th key={h} style={{ border: '1px solid #999', padding: '4px 10px', textAlign: 'left' }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {r.linhas.map((l) => (
              <tr key={l.numero}>
                {[l.numero, l.pessoas, l.base, l.reserva, l.pedido].map((v, i) => (
                  <td key={i} style={{ border: '1px solid #999', padding: '4px 10px' }}>
                    {typeof v === 'number' ? mil(v) : v}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              {['Total', r.pessoas, r.base, r.reserva, r.pedido].map((v, i) => (
                <td key={i} style={{ border: '1px solid #999', padding: '4px 10px', fontWeight: 700 }}>
                  {typeof v === 'number' ? mil(v) : v}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
        <p style={{ fontSize: 12, marginTop: 12 }}>{r.reservaDescricao}</p>
        <p style={{ fontSize: 12, marginTop: 24 }}>Observações: ____________________________________________</p>
        <p style={{ fontSize: 10, marginTop: 24 }}>Grade gerada gratuitamente em towerepis.com.br</p>
      </div>
    </section>
  )
}

function Proximo({ href, eyebrow, texto, cta }: { href: string; eyebrow: string; texto: string; cta: string }) {
  return (
    <Link href={href} onClick={() => rastrearCta(cta, CAMINHO)} className="block border border-rule p-4 transition-colors hover:border-ink">
      <span className="eyebrow block">{eyebrow}</span>
      <span className="mt-2 block font-display font-bold">{texto} →</span>
    </Link>
  )
}
