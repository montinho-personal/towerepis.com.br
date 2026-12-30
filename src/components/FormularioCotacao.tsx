'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CATEGORIAS_COTACAO,
  NUMERACOES,
  PRAZOS_COTACAO,
  buscarCategoria,
} from '@/content/cotacao'
import {
  linkWhatsApp,
  mensagemCotacao,
  quantidadeValida,
  LIMITE_MENSAGEM,
  type ItemCotacao,
} from '@/lib/whatsapp'
import {
  rastrearFormIniciado,
  rastrearFormConcluido,
  rastrearWhatsApp,
} from '@/lib/analytics'
import { IconeWhatsApp } from './Icones'

/**
 * Construtor de cotação.
 *
 * Não guarda nada e não envia nada para servidor nenhum: monta o texto no
 * próprio navegador e abre o WhatsApp com ele pronto. A Tower recebe um
 * pedido que dá para cotar direto, em vez de um "oi, quanto custa botina?"
 * seguido de dez perguntas.
 *
 * A grade de numeração existe porque é o dado que mais falta num pedido de
 * calçado para equipe — sem ela, o orçamento não sai na primeira resposta.
 */

const novoItem = (): ItemCotacao => ({
  id: Math.random().toString(36).slice(2, 9),
  categoria: '',
  descricao: '',
  quantidade: '',
  numeracao: {},
})

/** Numerações do item com valor que não entra na conta (QA de 03/12). */
const NUMERACOES_ITEM_INVALIDAS = (item: ItemCotacao) =>
  Object.entries(item.numeracao)
    .filter(([, v]) => !!v && v.trim() !== '' && quantidadeValida(v) === null)
    .map(([n]) => n)
    .sort((a, b) => Number(a) - Number(b))

const rotulo = 'block font-display text-sm font-bold'
const campo =
  // Recuo lateral limitado pela tela: com texto a 200% o px-4 dobrava e o
  // seletor cortava a categoria escolhida (QA de 09/12).
  'mt-2 w-full border border-campo bg-paper px-[min(1rem,3vw)] py-3 text-base focus:border-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-ink'

export function FormularioCotacao() {
  // O primeiro item sai no HTML do servidor: com id sorteado, a hidratação
  // sorteava outro e o foco depois de "Remover" caía no <body> (QA de 09/12).
  const [itens, setItens] = useState<ItemCotacao[]>(() => [{ ...novoItem(), id: 'item1' }])
  const [cidade, setCidade] = useState('')
  const [prazo, setPrazo] = useState('')
  const [nome, setNome] = useState('')
  const [empresa, setEmpresa] = useState('')
  const [observacao, setObservacao] = useState('')
  const [iniciado, setIniciado] = useState(false)
  const [pronto, setPronto] = useState(false)
  useEffect(() => setPronto(true), [])
  const [copiado, setCopiado] = useState(false)
  const [falhaCopia, setFalhaCopia] = useState(false)
  const ultimoEnvio = useRef(0)
  const botaoAdicionar = useRef<HTMLButtonElement>(null)
  // Remover renumera os itens: o leitor de tela ouvia nada (QA de 06/12).
  const [avisoRemocao, setAvisoRemocao] = useState('')
  // Só algarismos, até 5: "-3", "1e3", "1.5" e números enormes não entram.
  // Guarda o que a pessoa digitou. Tirar a pontuação trocava o número em
  // silêncio: "1,5" virava 15, "-3" virava 3 e colar 100.000 mandava 10.000
  // (QA de 03/12). Agora valor inválido fica no campo, marcado, e fora da conta.
  const entrada = (v: string) => v.slice(0, 12)
  const invalida = (v: string | undefined) => !!v && v.trim() !== '' && quantidadeValida(v) === null
  const ultimoRemover = useRef(0)
  const ultimoColar = useRef(0)

  const marcarInicio = () => {
    if (!iniciado) {
      setIniciado(true)
      rastrearFormIniciado('cotacao')
    }
  }

  function atualizar(id: string, campos: Partial<ItemCotacao>) {
    setItens((lista) =>
      lista.map((it) => (it.id === id ? { ...it, ...campos } : it)),
    )
  }

  function atualizarNumeracao(id: string, numero: string, valor: string) {
    setItens((lista) =>
      lista.map((it) =>
        it.id === id
          ? { ...it, numeracao: { ...it.numeracao, [numero]: valor } }
          : it,
      ),
    )
  }

  const itensValidos = itens.filter((i) => i.categoria !== '')
  const completo = itensValidos.length > 0

  const mensagem = useMemo(
    () =>
      completo
        ? mensagemCotacao({
            itens: itensValidos,
            cidade,
            prazo,
            nome,
            empresa,
            observacao,
          })
        : '',
    [completo, itensValidos, cidade, prazo, nome, empresa, observacao],
  )
  // Mudou a mensagem, o "Texto copiado" já não é verdade (QA de 03/12).
  useEffect(() => setCopiado(false), [mensagem])

  const longaDemais = mensagem.length > LIMITE_MENSAGEM

  const relogioCopia = useRef(0)

  function abrirWhatsApp() {
    // Duplo clique abria o WhatsApp duas vezes (QA 27/11/2026).
    if (Date.now() - ultimoEnvio.current < 1000) return
    ultimoEnvio.current = Date.now()
    rastrearFormConcluido('cotacao', {
      itens: itensValidos.length,
      prazo,
      tem_numeracao: itensValidos.some((i) =>
        Object.values(i.numeracao).some((q) => quantidadeValida(q) !== null),
      ),
    })
    rastrearWhatsApp({
      contexto: 'cotacao',
      pagina: '/orcamento/',
      secao: 'formulario',
      publico: empresa.trim() ? 'b2b' : 'b2c',
      categoria: itensValidos[0]?.categoria,
    })
    window.open(linkWhatsApp('cotacao', mensagem), '_blank', 'noopener,noreferrer')
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(mensagem)
      setFalhaCopia(false)
      // Copiar de novo reinicia o tempo do aviso (QA de 09/12). Limpa antes:
      // a mesma frase de novo não era anunciada ao leitor de tela (QA de 18/12).
      setCopiado(false)
      window.clearTimeout(relogioCopia.current)
      relogioCopia.current = window.setTimeout(() => {
        setCopiado(true)
        relogioCopia.current = window.setTimeout(() => setCopiado(false), 2500)
      }, 100)
    } catch {
      // Com a mensagem longa, este é o único caminho que sobra: falhar calado
      // deixava o cliente sem saída.
      setCopiado(false)
      setFalhaCopia(false)
      window.setTimeout(() => setFalhaCopia(true), 100)
    }
  }

  return (
    <div onFocus={marcarInicio}>
      {/* Desativado até o React assumir a página: com rede lenta o formulário
          ficava até 3,3 s na tela parecendo pronto, e o que a pessoa escolhia ou
          digitava nesse intervalo se perdia sem aviso — a mensagem saía sem a
          categoria e a cidade (9 de 9 no Pixel 7 com 3G, QA de 27/12). */}
      <fieldset disabled={!pronto} aria-busy={!pronto} className="m-0 min-w-0 border-0 p-0">
      {/* ITENS */}
      <ol className="space-y-6">
        {itens.map((item, indice) => {
          const cat = buscarCategoria(item.categoria)
          const totalPares = Object.values(item.numeracao).reduce(
            (s, q) => s + (quantidadeValida(q) ?? 0),
            0,
          )

          return (
            <li key={item.id} className="border border-rule-strong bg-paper p-[min(1.25rem,4vw)] sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <p className="numeral text-2xl text-tower-red">
                  {String(indice + 1).padStart(2, '0')}
                </p>
                {itens.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      // Duplo toque no celular apagava também o item seguinte, que
                      // subia para o lugar do botão (QA de 03/12).
                      if (Date.now() - ultimoRemover.current < 700) return
                      ultimoRemover.current = Date.now()
                      const vizinho = itens[indice + 1] ?? itens[indice - 1]
                      setItens((l) => l.filter((i) => i.id !== item.id))
                      // Esvazia antes: o mesmo texto duas vezes não era anunciado (QA de 09/12).
                      const aviso = `Item ${indice + 1} removido. ${itens.length - 1 === 1 ? 'Resta 1 item.' : `Restam ${itens.length - 1} itens.`}`
                      setAvisoRemocao('')
                      window.setTimeout(() => setAvisoRemocao(aviso), 50)
                      // O botão some junto com o item; o foco ia para "Adicionar",
                      // no fim da lista e fora da tela (QA de 06/12). Vai para a
                      // categoria do item que subiu para o lugar, ou do anterior.
                      // Sem rolagem suave: ela punha o segundo toque em outro alvo.
                      requestAnimationFrame(() => {
                        const el = vizinho ? document.getElementById(`cat-${vizinho.id}`) : botaoAdicionar.current
                        el?.focus({ preventScroll: true })
                        // behavior explícito: sem ele herdava o scroll-behavior
                        // suave do <html>, e com Enter logo depois do Tab o
                        // seletor ficava metade abaixo da tela (QA de 21/12).
                        el?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
                      })
                    }}
                    aria-label={`Remover o item ${indice + 1}`}
                    className="inline-flex min-h-11 items-center font-display text-sm font-semibold text-ink-3 underline underline-offset-4 hover:text-tower-red"
                  >
                    Remover
                  </button>
                )}
              </div>

              <div className="mt-4 space-y-5">
                <div>
                  <label htmlFor={`cat-${item.id}`} className={rotulo}>
                    O que você precisa?<span className="sr-only"> (item {indice + 1})</span>
                  </label>
                  <select
                    id={`cat-${item.id}`}
                    // Sem isto, o Voltar do navegador devolvia a categoria ao
                    // seletor e o estado ficava vazio: "Luvas" na tela, sem
                    // campo de quantidade e sem Enviar (QA de 12/12).
                    autoComplete="off"
                    value={item.categoria}
                    onChange={(e) =>
                      atualizar(item.id, { categoria: e.target.value, numeracao: {}, quantidade: '' })
                    }
                    className={campo}
                  >
                    {/* "Selecione a categoria" saía "Selecione a" com texto a
                        200% no celular (QA de 18/12); o rótulo já diz o quê. */}
                    <option value="">Selecione</option>
                    {CATEGORIAS_COTACAO.map((c) => (
                      <option key={c.valor} value={c.valor}>
                        {c.rotulo}
                      </option>
                    ))}
                  </select>
                  {/* O seletor tem uma linha só e cortava o nome no celular:
                      "Calçado de" a 320 px com texto a 200%, sem dizer qual
                      dos dois calçados (QA de 12/12). O nome inteiro aparece
                      embaixo; o leitor de tela já lê o valor do seletor. */}
                  {cat && (
                    // Também a partir de 768 px: com texto a 200% o seletor cortava em
                    // "Calçado de segurança (com" e os dois calçados ficavam iguais
                    // (QA de 24/12), como o prazo da rodada 23.
                    <p aria-hidden="true" className="mt-1 hyphens-auto text-sm text-ink-2">
                      {cat.rotulo}
                    </p>
                  )}
                </div>

                {cat && (
                  <>
                    <div>
                      <label htmlFor={`desc-${item.id}`} className={rotulo}>
                        Detalhe, do seu jeito<span className="sr-only"> (item {indice + 1})</span>{' '}
                        <span className="font-normal text-ink-3">(opcional)</span>
                      </label>
                      <p id={`desc-dica-${item.id}`} className="mt-1 text-sm text-ink-3">{cat.exemplo}</p>
                      <input
                        id={`desc-${item.id}`}
                        aria-describedby={`desc-dica-${item.id}`}
                        type="text"
                        value={item.descricao}
                        onChange={(e) => atualizar(item.id, { descricao: e.target.value })}
                        className={campo}
                      />
                    </div>

                    {cat.numeracao ? (
                      /* GRADE DE NUMERAÇÃO — o dado que faz o orçamento sair
                         na primeira resposta em vez da terceira. */
                      <fieldset>
                        <legend className={rotulo}>
                          Quantos pares de cada numeração?<span className="sr-only"> (item {indice + 1})</span>
                        </legend>
                        <p id={`grade-dica-${item.id}`} className="mt-1 text-sm text-ink-3">
                          Preencha só as que precisar. Se for um par só, marque 1 na sua
                          numeração.
                        </p>
                        {/* Colunas pela largura em rem, não 8 fixas: com texto a 200% a partir
                            de 640 px sobravam 8 a 23 px por caixa e "150" saía cortado; com
                            3,5rem, "12000" ainda cortava a 320 px (QA de 24/12). 4rem cabe o
                            máximo de 5 algarismos. */}
                        <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(4rem,1fr))] gap-2">
                          {NUMERACOES.map((n) => (
                            <label key={n} className="block">
                              <span className="block text-center font-display text-xs font-bold text-ink-2">
                                {n}
                              </span>
                              <input
                                type="text"
                                inputMode="numeric"
                                aria-label={`Item ${indice + 1}: pares na numeração ${n}`}
                                value={item.numeracao[n] ?? ''}
                                onChange={(e) =>
                                  atualizarNumeracao(item.id, n, entrada(e.target.value))
                                }
                                aria-invalid={invalida(item.numeracao[n]) || undefined}
                                aria-describedby={invalida(item.numeracao[n]) ? `grade-erro-${item.id}` : `grade-dica-${item.id}`}
                                className={`mt-1 min-h-11 w-full border ${invalida(item.numeracao[n]) ? 'border-tower-red' : 'border-campo'} bg-paper px-1 py-2 text-center text-base focus:border-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-ink`}
                              />
                            </label>
                          ))}
                        </div>
                        {NUMERACOES_ITEM_INVALIDAS(item).length > 0 && (
                          <p id={`grade-erro-${item.id}`} role="alert" className="mt-3 text-sm font-semibold text-tower-red-deep">
                            Use números inteiros de 1 a 99.999. Fora da conta: {NUMERACOES_ITEM_INVALIDAS(item).join(', ')}.
                          </p>
                        )}
                        <TotalPares total={totalPares} />
                      </fieldset>
                    ) : (
                      <div>
                        <label htmlFor={`qtd-${item.id}`} className={rotulo}>
                          Quantidade{' '}
                          <span className="font-normal text-ink-3">({cat.unidade})</span><span className="sr-only"> (item {indice + 1})</span>
                        </label>
                        <input
                          id={`qtd-${item.id}`}
                          type="text"
                          inputMode="numeric"
                          value={item.quantidade}
                          onChange={(e) =>
                            atualizar(item.id, { quantidade: entrada(e.target.value) })
                          }
                          placeholder="Ex.: 30"
                          aria-invalid={invalida(item.quantidade) || undefined}
                          aria-describedby={invalida(item.quantidade) ? `qtd-erro-${item.id}` : undefined}
                          className={`${campo} sm:max-w-[10rem] ${invalida(item.quantidade) ? 'border-tower-red' : ''}`}
                        />
                        {invalida(item.quantidade) && (
                          <p id={`qtd-erro-${item.id}`} role="alert" className="mt-2 text-sm font-semibold text-tower-red-deep">
                            Use um número inteiro de 1 a 99.999. Este valor fica fora da mensagem.
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </li>
          )
        })}
      </ol>

      <p role="status" className="sr-only">{avisoRemocao}</p>
      <button
        type="button"
        ref={botaoAdicionar}
        onClick={() => {
          // O Remover manda o foco para cá: Enter ou Espaço repetido no Remover
          // caía neste botão e criava um item vazio (QA de 06/12).
          if (Date.now() - ultimoRemover.current < 700) return
          const novo = novoItem()
          setItens((l) => [...l, novo])
          // O item novo empurra este botão para baixo: o segundo clique de um
          // duplo clique caía na área do item e tirava o foco do seletor para
          // o <body> (66 de 66, QA de 30/12). Por 600 ms, clique não move foco.
          const semFoco = (ev: MouseEvent) => {
            if (!(ev.target as Element | null)?.closest?.('select, input, textarea, button, a')) ev.preventDefault()
          }
          window.addEventListener('mousedown', semFoco, true)
          window.setTimeout(() => window.removeEventListener('mousedown', semFoco, true), 600)
          // Foco na categoria do item novo, que é o próximo passo.
          // Com movimento reduzido, a margem do item anterior aparece um quadro
          // depois do foco e empurrava o seletor 48 px para baixo da tela (8 de 8
          // deitado a 200%, QA de 27/12): confere de novo no quadro seguinte.
          requestAnimationFrame(() => {
            const el = document.getElementById(`cat-${novo.id}`)
            el?.focus()
            requestAnimationFrame(() => el?.scrollIntoView({ block: 'nearest', behavior: 'instant' }))
          })
        }}
        className="btn btn-ghost mt-5"
      >
        + Adicionar outro item
      </button>

      {/* ENTREGA E IDENTIFICAÇÃO */}
      <div className="mt-12 border-t-2 border-ink pt-8">
        <h2 className="eyebrow eyebrow-red">Entrega e contato</h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="cidade" className={rotulo}>
              Cidade
            </label>
            <input
              id="cidade"
              type="text"
              autoComplete="address-level2"
              value={cidade}
              onChange={(e) => setCidade(e.target.value)}
              placeholder="Fortaleza"
              className={campo}
            />
          </div>

          <div>
            <label htmlFor="prazo" className={rotulo}>
              Para quando você precisa?
            </label>
            <select
              id="prazo"
              autoComplete="off"
              value={prazo}
              onChange={(e) => setPrazo(e.target.value)}
              className={campo}
            >
              <option value="">Selecione</option>
              {PRAZOS_COTACAO.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            {/* Sem md:hidden: a partir de 1024 px a coluna do prazo é estreita e o
                seletor cortava "Estou levantando preço, sem pressa" (QA de 21/12). */}
            {prazo && (
              <p aria-hidden="true" className="mt-1 hyphens-auto text-sm text-ink-2">
                {prazo}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="nome" className={rotulo}>
              Seu nome <span className="font-normal text-ink-3">(opcional)</span>
            </label>
            <input
              id="nome"
              type="text"
              autoComplete="name"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className={campo}
            />
          </div>

          <div>
            <label htmlFor="empresa" className={rotulo}>
              Empresa <span className="font-normal text-ink-3">(se for o caso)</span>
            </label>
            <input
              id="empresa"
              type="text"
              autoComplete="organization"
              value={empresa}
              onChange={(e) => setEmpresa(e.target.value)}
              className={campo}
            />
          </div>
        </div>

        <div className="mt-5">
          <label htmlFor="obs" className={rotulo}>
            Mais alguma coisa? <span className="font-normal text-ink-3">(opcional)</span>
          </label>
          <textarea
            id="obs"
            // Como os seletores (rodada 14): o Voltar devolvia o texto ao campo
            // com o estado vazio, e ele sumia no primeiro toque (QA de 15/12).
            autoComplete="off"
            rows={3}
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
            placeholder="Ex.: já usamos um modelo parecido, mas a equipe reclamou que esquenta muito"
            className={campo}
          />
        </div>
      </div>

      {/* PRÉVIA — mostrar o texto reduz a hesitação de quem tem receio de incomodar. */}
      <div className="mt-12 border-t-2 border-ink pt-8">
        <h2 className="eyebrow eyebrow-red">Sua mensagem</h2>

        {completo ? (
          <>
            <pre className="mt-5 hyphens-auto whitespace-pre-wrap [overflow-wrap:anywhere] border-l-4 border-zap bg-paper-2 px-[min(1.25rem,4vw)] py-5 font-serif text-[0.95rem] leading-relaxed">
              {mensagem}
            </pre>

            {longaDemais && (
              <p
                role="alert"
                className="mt-4 border-l-4 border-tower-red bg-tower-red-soft px-5 py-4 text-[0.95rem]"
              >
                Sua cotação ficou longa e pode ser cortada pelo WhatsApp no meio do
                caminho. Use o botão <strong>Copiar texto</strong> e cole na conversa —
                assim nada se perde.
              </p>
            )}

            {/* AVISO DE PRIVACIDADE junto do botão, e não escondido no rodapé.
                O texto diz a verdade verificada: nada sai do navegador até
                você mandar, e quem recebe é o WhatsApp. */}
            <p className="mt-6 max-w-prose text-[0.85rem] leading-relaxed text-ink-3">
              O que você digitou fica só nesta página, no seu navegador, e não é salvo:
              se fechar ou recarregar, começa de novo. Nada é enviado para a Tower até
              você tocar no botão — e, quando toca, o que segue é a mensagem acima, pelo
              WhatsApp, que é um serviço de terceiro. Nome e empresa são opcionais.{' '}
              {/* Nova aba: na mesma aba, ler a política apagava o formulário. */}
              <a
                href="/politica-de-privacidade/"
                target="_blank"
                rel="noopener"
                className="underline underline-offset-4 hover:text-tower-red"
              >
                Política de privacidade<span className="sr-only"> (abre em nova aba)</span>
              </a>
              .
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              {!longaDemais && (
                <button type="button" onClick={abrirWhatsApp}
            // Enter segurado abria uma aba por segundo (QA de 09/12).
            onKeyDown={(e) => e.repeat && e.preventDefault()} className="btn btn-zap">
                  <IconeWhatsApp />
                  Enviar pelo WhatsApp
                  <span className="sr-only"> (abre em nova aba)</span>
                </button>
              )}
              <button type="button" onClick={copiar} className="btn btn-ghost">
                {copiado ? 'Texto copiado' : 'Copiar texto'}
              </button>
              {longaDemais && (
                <a
                  href={linkWhatsApp('cotacao')}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(ev) => {
                    // Duplo clique abria duas abas (QA de 03/12).
                    if (Date.now() - ultimoColar.current < 1000) {
                      ev.preventDefault()
                      return
                    }
                    ultimoColar.current = Date.now()
                    rastrearWhatsApp({
                      contexto: 'cotacao',
                      pagina: '/orcamento/',
                      secao: 'formulario-longo',
                      publico: empresa.trim() ? 'b2b' : 'b2c',
                    })
                  }}
                  className="btn btn-zap"
                >
                  <IconeWhatsApp />
                  Abrir o WhatsApp para colar
                  <span className="sr-only"> (abre em nova aba)</span>
                </a>
              )}
            </div>
            <p aria-live="polite" className="sr-only">
              {copiado ? 'Texto copiado para a área de transferência.' : ''}
            </p>
            <div role="status">
              {falhaCopia && (
                <p className="mt-3 text-[0.95rem] font-semibold text-tower-red-deep">
                  Não deu para copiar automaticamente. Selecione o texto da mensagem acima e copie à mão.
                </p>
              )}
            </div>
          </>
        ) : (
          <p className="mt-5 text-ink-2">
            Escolha ao menos uma categoria acima e a mensagem aparece aqui, pronta para
            você conferir antes de enviar.
          </p>
        )}
      </div>
      </fieldset>
    </div>
  )
}

/**
 * Total de pares do item. O texto muda na hora; o anúncio para leitor de tela
 * espera 1 s de pausa — digitar "120" gerava três anúncios (QA de 15/12),
 * como a grade da equipe corrigiu na rodada 16.
 */
function TotalPares({ total }: { total: number }) {
  const texto = total > 0 ? `${total.toLocaleString('pt-BR')} ${total === 1 ? 'par' : 'pares'} no total` : 'Nenhum par informado ainda'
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
  return (
    <>
      <p className="mt-3 text-sm font-semibold">{texto}</p>
      <p role="status" className="sr-only">{anuncio}</p>
    </>
  )
}
