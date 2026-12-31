'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { apagarCookiesDoGa } from '@/components/ControleConsentimento'
import {
  GA_ID,
  MEDICAO_CONFIGURADA,
  gravarConsentimento,
  lerConsentimento,
  ouvirConsentimento,
  padroesNegados,
  type Estado,
} from '@/lib/consentimento'

/**
 * Medição e consentimento, no mesmo componente porque são a mesma decisão.
 *
 * ORDEM QUE IMPORTA: o banner pergunta, e só depois do "Aceitar" o gtag.js é
 * baixado. Antes disso o navegador não fala com nenhum host do Google. Quem
 * recusa nunca baixa nada. Isso é verificável e está verificado em
 * docs/ferramentas/qa-privacidade.mjs, que roda as duas trilhas.
 *
 * SEM MEDIÇÃO CONFIGURADA, SEM BANNER. Se `NEXT_PUBLIC_GA_ID` não estiver
 * definida — desenvolvimento, prévia de deploy, ou o dia em que a Tower
 * desligar o GA4 — este componente não renderiza nada e o site volta a ser o
 * que era: zero cookie, zero host externo, sem banner. Pedir consentimento
 * para uma ferramenta que não existe é encenação de conformidade, e é
 * exatamente o que /politica-de-cookies/ critica.
 */
export function Medicao() {
  const pathname = usePathname()
  const [estado, setEstado] = useState<Estado | null>(null)
  const [decidiu, setDecidiu] = useState(false)
  const carregado = useRef(false)
  const respondeuAqui = useRef(false)

  // Lê a escolha depois da hidratação. Antes disso o servidor não sabe — e
  // renderizar o banner no HTML estático faria ele piscar para quem já
  // respondeu.
  useEffect(() => {
    const inicial = lerConsentimento()
    // Sem resposta válida (nunca respondeu, versão antiga, ou um aceite que
    // não pôde ser gravado com o armazenamento cheio): os _ga que tenham
    // sobrado saem, porque a política diz "se você não aceitou, não há cookie
    // nenhum" (auditoria de 16/12).
    if (inicial !== 'aceito') apagarCookiesDoGa()
    setEstado(inicial)
    setDecidiu(true)
    return ouvirConsentimento((novo, deOutraAba) => {
      // Resposta dada em outra aba com o banner aberto nesta: o banner sumia,
      // o foco caía no <body> e ninguém anunciava nada; o controle da
      // política também ficava calado, contando com o banner (QA de 22/12).
      // Aqui o banner é tratado como se tivesse sido respondido nesta aba.
      const banner = document.querySelector<HTMLElement>('[aria-labelledby="consentimento-titulo"]')
      if (banner && novo !== null && !respondeuAqui.current && deOutraAba) {
        const tinhaFoco = banner.contains(document.activeElement)
        anunciar(novo, ' em outra aba')
        if (tinhaFoco) requestAnimationFrame(focarDepoisDoBanner)
      } else if (!respondeuAqui.current) {
        // Escolha mudada fora do banner (política, outra aba): o "medição
        // aceita" antigo ficava na região e o leitor de tela o achava depois
        // da recusa (24 de 24, QA de 31/12). A política anuncia a sua.
        setAviso('')
      }
      respondeuAqui.current = false
      setEstado(novo)
    })
  }, [])

  // Carrega o gtag.js uma única vez, e só com aceite.
  useEffect(() => {
    if (!MEDICAO_CONFIGURADA || estado !== 'aceito') return
    // Aceitou de novo na mesma página, depois de recusar.
    ;(window as unknown as Record<string, boolean>)[`ga-disable-${GA_ID}`] = false
    if (carregado.current) {
      window.gtag?.('consent', 'update', { analytics_storage: 'granted' })
      return
    }
    carregado.current = true

    padroesNegados()
    window.gtag!('consent', 'update', { analytics_storage: 'granted' })

    const s = document.createElement('script')
    s.async = true
    s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`
    document.head.appendChild(s)

    window.gtag!('js', new Date())
    // Endereço e referenciador vão pelo `set`, não pela `config`: no gtag o
    // parâmetro da `config` vale mais que o do `set`, e depois de uma troca de
    // página sem recarregar os eventos das ferramentas saíam com o endereço e
    // o referenciador da primeira página (auditoria de 31/12).
    window.gtag!('set', {
      // Sem os parâmetros do link: a calculadora de botina guarda a medida do pé
      // na URL compartilhada (?pe=26.3), e o GA4 manda a URL inteira em todo
      // envio. QA de 28/11. O mesmo vale para o referenciador interno.
      page_location: enderecoSemParametros(),
      page_referrer: referenciadorSemParametros(),
    })
    window.gtag!('config', GA_ID, {
      // O App Router troca de página sem recarregar; a visualização é enviada
      // à mão no efeito abaixo, senão o GA4 registraria só a primeira.
      send_page_view: false,
      // O GA4 anonimiza o IP por padrão, mas declarar deixa a intenção no
      // código, onde quem revisar a política vai procurar.
      anonymize_ip: true,
    })
  }, [estado])

  // Recusar ou apagar a resposta depois de aceitar, sem recarregar: o gtag.js
  // já está na página e continuaria com consentimento concedido. O QA de 28/11
  // mediu isso na política de cookies. Volta o consentimento para negado e
  // desliga o GA4 nesta página (a chave `ga-disable-<id>` é a do próprio
  // Google); a próxima carga já não baixa o script.
  useEffect(() => {
    if (!carregado.current || estado === 'aceito') return
    window.gtag?.('consent', 'update', { analytics_storage: 'denied' })
    ;(window as unknown as Record<string, boolean>)[`ga-disable-${GA_ID}`] = true
  }, [estado])

  // Visualização de página, inclusive nas trocas de rota do lado do cliente.
  // Um page_view por página: aceitar de novo na mesma página mandava outro
  // (QA de 04/12).
  const ultimaVista = useRef<string | null>(null)
  // Na troca de página pelo cliente o document.referrer não muda, e todo
  // page_view levava o referenciador de entrada (a busca, por exemplo) em
  // vez da página anterior do site (auditoria de 07/12).
  const anterior = useRef<string | null>(null)
  const atual = useRef(pathname)
  useEffect(() => {
    if (atual.current === pathname) return
    anterior.current = atual.current
    atual.current = pathname
    // Página nova é visita nova: recusar, sair, voltar e aceitar perdia o
    // page_view dessa visita (QA de 13/12).
    ultimaVista.current = null
  }, [pathname])
  useEffect(() => {
    if (estado !== 'aceito' || !carregado.current) return
    if (ultimaVista.current === pathname) return
    ultimaVista.current = pathname
    const local = enderecoSemParametros()
    const caminho = pathname
    const referenciador = anterior.current ? `${window.location.origin}${anterior.current}` : referenciadorSemParametros()
    window.gtag?.('set', { page_location: local, page_referrer: referenciador })
    // Na troca pelo cliente o Next aplica o <title> novo depois deste efeito:
    // o page_view saía com título vazio (QA de 07/12). Espera o título, até 1s.
    let tentativas = 0
    const enviar = () => {
      if (!document.title && tentativas++ < 20) return void window.setTimeout(enviar, 50)
      window.gtag?.('event', 'page_view', {
        page_path: caminho,
        page_location: local,
        page_referrer: referenciador,
        page_title: document.title,
      })
    }
    window.setTimeout(enviar, 0)
  }, [pathname, estado])

  // O banner some ao responder, e com ele o botão que tinha o foco. Quem usa
  // leitor de tela não ouviria nada; esta região avisa que a escolha valeu.
  const [aviso, setAviso] = useState('')
  const anunciar = useCallback((novo: Estado, onde = '') => {
    // Limpa antes: a mesma resposta depois de "Apagar minha resposta" deixava
    // o texto igual e o leitor de tela não ouvia nada (QA de 19/12).
    setAviso('')
    window.setTimeout(
      () =>
        setAviso(
          novo === 'aceito'
            ? `Resposta registrada${onde}: medição aceita. Dá para mudar na política de cookies.`
            : `Resposta registrada${onde}: medição recusada. Dá para mudar na política de cookies.`,
        ),
      100,
    )
  }, [])
  const responder = useCallback((novo: Estado) => {
    respondeuAqui.current = true
    gravarConsentimento(novo)
    // Recusar no banner também apaga _ga que tenha sobrado de um aceite
    // anterior (versão nova da pergunta, armazenamento limpo à mão). Antes,
    // só os botões da política faziam isso (QA de 04/12).
    if (novo === 'recusado') apagarCookiesDoGa()
    // Duplo toque: o banner some no primeiro e o segundo caía no que estava
    // atrás — numa rota abria o WhatsApp, noutra avançava a calculadora (QA de
    // 04/12). A página ignora toques por 700ms depois da resposta — com 450ms,
    // um toque a 470ms ainda atravessava (QA de 13/12); 700ms é a trava da barra.
    const raiz = document.documentElement
    raiz.style.pointerEvents = 'none'
    // O segundo clique caía no <html> e tirava o foco para o <body> (72 de 72,
    // QA de 31/12): durante a trava, clique não move o foco.
    const semFoco = (ev: MouseEvent) => ev.preventDefault()
    window.addEventListener('mousedown', semFoco, true)
    window.setTimeout(() => {
      raiz.style.pointerEvents = ''
      window.removeEventListener('mousedown', semFoco, true)
    }, 700)
    anunciar(novo)
  }, [anunciar])

  if (!MEDICAO_CONFIGURADA) return null
  const status = (
    <div role="status" className="sr-only">
      {aviso}
    </div>
  )
  // Enquanto não sabemos o que a pessoa já respondeu, não mostramos nada.
  if (!decidiu || estado !== null) return status

  return (
    <>
      {status}
      <Banner onResponder={responder} />
    </>
  )
}

let focoAntesDoBanner: HTMLElement | null = null

/** Endereço da página sem `?…` nem `#…`. */
// Quem chegou ao banner pelo Tab a partir do rodapé tinha o foco jogado
// para o <main>, inteiro acima da tela (QA de 19/12): vai para a região
// que está na tela, o rodapé, quando o conteúdo já ficou para trás.
function focarDepoisDoBanner() {
  // Quem estava num controle da página quando o banner abriu (o "Apagar" da
  // política devolve o banner com o foco em "Recusar a medição") volta para
  // ele: o foco ia ao topo do <main>, até 7.322 px acima da tela (QA de 25/12).
  if (focoAntesDoBanner?.isConnected && !focoAntesDoBanner.closest('[aria-labelledby="consentimento-titulo"]')) {
    const volta = focoAntesDoBanner
    focoAntesDoBanner = null
    volta.focus({ preventScroll: true })
    volta.scrollIntoView({ block: 'nearest' })
    return
  }
  const main = document.getElementById('conteudo')
  // O rodapé do site, não a citação em <footer> dentro do <main> da home e de
  // /a-tower/: o foco ia para 3.500 a 22.000 px acima da tela (60 de 60, QA de
  // 31/12).
  const rodape = document.querySelector<HTMLElement>('footer:not(main footer)')
  const alvo = main && main.getBoundingClientRect().bottom <= 0 && rodape ? rodape : main
  if (!alvo) return
  if (!alvo.hasAttribute('tabindex')) alvo.setAttribute('tabindex', '-1')
  alvo.focus({ preventScroll: true })
}

function enderecoSemParametros() {
  return `${window.location.origin}${window.location.pathname}`
}

/** Referenciador sem parâmetros; fora do site, só a origem. */
function referenciadorSemParametros() {
  if (!document.referrer) return ''
  try {
    const u = new URL(document.referrer)
    return u.origin === window.location.origin ? `${u.origin}${u.pathname}` : u.origin
  } catch {
    return ''
  }
}

/**
 * O banner.
 *
 * DUAS AÇÕES IDÊNTICAS. "Aceitar" e "Recusar" usam a MESMA classe de botão,
 * a mesma largura e a mesma área de toque — não é o aceite sólido ao lado de
 * uma recusa em texto cinza, que é o padrão escuro mais comum deste tipo de
 * banner. Quem quiser saber por que os dois parecem iguais: é de propósito, e
 * é o ponto todo. Não existe caixa pré-marcada, não existe X que valha como
 * aceite, e não há como fechar sem responder — sem escolha, nada carrega.
 *
 * NÃO EMPILHA COM A BARRA CONTEXTUAL. As duas moram embaixo. Enquanto este
 * banner está na tela a barra não aparece — quem chegou agora está sendo
 * perguntado sobre dados, e vender no meio disso é o empilhamento que a gente
 * decidiu não ter.
 */
function Banner({ onResponder: responderFora }: { onResponder: (e: Estado) => void }) {
  const [detalhe, setDetalhe] = useState(false)
  const caixa = useRef<HTMLDivElement>(null)
  // Os botões presos ao pé cobriam o que recebia o foco dentro do banner
  // quando ele rola por dentro (zoom, texto ampliado, detalhes abertos; QA de
  // 10/12): a rolagem do próprio banner reserva a altura deles.
  const pe = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = pe.current
    const box = caixa.current
    if (!el || !box || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => {
      box.style.scrollPaddingBottom = `${Math.ceil(el.getBoundingClientRect().height) + 8}px`
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // O botão que tinha o foco some com o banner. Sem isto o foco caía no
  // <body> e o Tab seguinte voltava ao topo (QA de 28/11). Vai para o início
  // do conteúdo, que é o ponto previsível.
  // O banner que volta depois de "Apagar minha resposta" aparece sob o dedo:
  // o segundo toque do duplo toque gravava uma recusa (QA de 07/12).
  const montouEm = useRef(0)
  useEffect(() => {
    montouEm.current = Date.now()
  }, [])
  const onResponder = (e: Estado) => {
    if (Date.now() - montouEm.current < 500) return
    const tinhaFoco = !!caixa.current?.contains(document.activeElement)
    responderFora(e)
    if (!tinhaFoco) return
    requestAnimationFrame(focarDepoisDoBanner)
  }

  // Foco entra no banner ao aparecer, para quem navega por teclado não ter de
  // percorrer a página inteira até o fim do documento para achar a pergunta.
  // Só que roubar foco de quem já começou a ler é pior do que o problema:
  // então só move se ninguém tiver interagido ainda.
  useEffect(() => {
    const ativo = document.activeElement
    focoAntesDoBanner = ativo instanceof HTMLElement && ativo !== document.body ? ativo : null
    if (ativo === document.body || ativo === null) {
      caixa.current?.focus()
    }
  }, [])

  // Enquanto o banner está aberto, a página por trás continua tabulável. Sem
  // reserva embaixo, o foco do teclado parava atrás dele (QA de 28/11: 45 de
  // 76 paradas escondidas a 390px) e o fim do rodapé ficava inalcançável. A
  // altura é medida, como na barra contextual, e sai junto com o banner.
  useEffect(() => {
    const el = caixa.current
    if (!el) return
    const raiz = document.documentElement
    const aplicar = () => {
      const h = `${Math.ceil(el.getBoundingClientRect().height)}px`
      raiz.style.scrollPaddingBottom = h
      document.body.style.paddingBottom = h
    }
    const observador = new ResizeObserver(aplicar)
    observador.observe(el)
    aplicar()
    return () => {
      observador.disconnect()
      raiz.style.scrollPaddingBottom = ''
      document.body.style.paddingBottom = ''
    }
  }, [])

  return (
    <div
      ref={caixa}
      tabIndex={-1}
      role="dialog"
      aria-modal="false"
      aria-labelledby="consentimento-titulo"
      className="band-ink fixed inset-x-0 bottom-0 z-50 max-h-[50vh] overflow-y-auto border-t-2 border-ink focus:outline-none [@media(min-height:40rem)]:max-h-[85vh]"
    >
      <div className="wrap py-3 sm:py-6">
        <div className="grid gap-2 sm:gap-5 lg:grid-cols-[1.35fr_1fr] lg:items-start lg:gap-12">
          <div className="min-w-0">
            {/* Altura do banner (QA de 04/12): em 320×568 ele tomava 75% da tela e,
                somado ao cabeçalho e ao placar da grade, escondia o foco do
                teclado. No celular sai o rótulo (o título já nomeia o diálogo),
                a entrelinha aperta e os vãos diminuem; o texto não muda. Em
                tela baixa (zoom, paisagem) o banner para em 45% da altura, com
                rolagem própria. */}
            <p className="eyebrow eyebrow-red hidden sm:block">Medição de audiência</p>
            <h2 id="consentimento-titulo" className="text-lg font-bold sm:mt-3 sm:text-xl">
              Podemos medir quais conteúdos ajudam?
            </h2>
            <p className="mt-2 max-w-xl text-[0.95rem] leading-snug text-paper/80 sm:mt-3 sm:leading-relaxed">
              A Tower quer saber quais textos levam a uma conversa útil, e para isso
              usaria o Google Analytics — que grava um cookie.{' '}
              <strong className="font-semibold text-paper">
                Enquanto você não responder, nada é carregado
              </strong>
              , nem o script do Google. Recusar não muda nada no site.
            </p>

            <button
              type="button"
              onClick={(ev) => {
                const botao = ev.currentTarget
                setDetalhe((v) => !v)
                // O botão desce ou sobe com os detalhes e ficava sob os botões presos.
                requestAnimationFrame(() => botao.scrollIntoView({ block: 'nearest', behavior: 'auto' }))
              }}
              aria-expanded={detalhe}
              className="inline-flex min-h-11 items-center text-[0.9rem] sm:mt-2 underline underline-offset-4 hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper"
            >
              {detalhe ? 'Ocultar detalhes' : 'Ver detalhes'}
            </button>

            {detalhe && (
              <div className="mt-4 border-t border-grafite-600 pt-4 text-[0.9rem] leading-relaxed text-paper/75">
                <dl className="grid gap-3">
                  <div>
                    <dt className="font-semibold text-paper">Necessários — sempre ativos</dt>
                    <dd>
                      Só o registro da sua resposta aqui, guardado no seu navegador para
                      não perguntarmos de novo. Não é cookie e não identifica você.
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-paper">
                      Análise — só com o seu aceite
                    </dt>
                    <dd>
                      Google Analytics 4. Cookies <code>_ga</code> e{' '}
                      <code>_ga_&lt;id&gt;</code>, até 2 anos, para distinguir visitas.
                      Dados tratados também nos Estados Unidos.
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-paper">Publicidade — não usamos</dt>
                    <dd>
                      Nenhum. Não há remarketing, pixel nem venda de dados, e o
                      armazenamento de anúncio fica negado mesmo se você aceitar.
                    </dd>
                  </div>
                </dl>
                <p className="mt-3">
                  Detalhe completo na{' '}
                  <Link
                    href="/politica-de-cookies/"
                    className="underline underline-offset-4 hover:text-paper"
                  >
                    política de cookies
                  </Link>
                  . Você pode mudar de ideia quando quiser, por lá.
                </p>
              </div>
            )}
          </div>

          {/* Os dois botões dividem a largura em partes iguais: a escolha não
              tem lado favorito. */}
          {/* Os botões ficam presos ao pé do banner quando ele rola por dentro
              (tela baixa, zoom, texto ampliado): sem isso só apareciam rolando
              (QA de 07/12). Coluna em rem: com texto a 200% viram uma coluna. */}
          {/* Com texto a 200% a coluna de 8rem virava uma coluna só e os dois
              botões, com 96px cada, tomavam o banner: sobravam 35px para a
              pergunta a 320×568 (QA de 13/12). Agora sempre lado a lado, com
              recuo e altura limitados pela tela, sem descer de 44px. */}
          <div ref={pe} className="sticky bottom-0 grid grid-cols-2 gap-2 bg-grafite-800 py-[min(0.5rem,1.5vh)] lg:static lg:pt-8">
            <button
              type="button"
              onClick={() => onResponder('recusado')}
              className="btn btn-linha w-full min-h-[max(44px,min(3rem,10vh))] !px-[min(1rem,3vw)] !py-[min(0.95rem,1.5vh)]"
            >
              Recusar
            </button>
            <button
              type="button"
              onClick={() => onResponder('aceito')}
              className="btn btn-linha w-full min-h-[max(44px,min(3rem,10vh))] !px-[min(1rem,3vw)] !py-[min(0.95rem,1.5vh)]"
            >
              Aceitar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
