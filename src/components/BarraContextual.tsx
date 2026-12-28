'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { linkWhatsApp } from '@/lib/whatsapp'
import { barraDaRota } from '@/lib/barra-contextual'
import { rastrearWhatsApp, rastrearBarra } from '@/lib/analytics'
import { MEDICAO_CONFIGURADA, lerConsentimento, ouvirConsentimento } from '@/lib/consentimento'
import { IconeWhatsApp } from './Icones'

/**
 * Barra contextual — substitui o botão flutuante.
 *
 * POR QUE SUBSTITUI, E NÃO SOMA. O site já tem CTA no meio do texto
 * (`CtaLinha`), CTA de fechamento (`FechamentoCta`) e o botão flutuante.
 * Acrescentar uma barra sobre isso seria a quarta camada da mesma pilha, que
 * é exatamente o empilhamento que a gente decidiu não ter. A barra faz o que
 * o círculo verde fazia — atalho sempre disponível — e faz o que ele não
 * fazia: dizer POR QUE falar agora.
 *
 * NÃO GUARDA NADA. O fechamento vive em estado de React: vale para a página
 * em que a pessoa fechou, e a barra volta na rota seguinte, ao voltar no
 * histórico e num recarregamento (efeito "Rota nova, barra nova"; comentário
 * corrigido no QA de 19/12). Dava para persistir em
 * sessionStorage, e eu não persisti de propósito. Desde que o GA4 entrou, o
 * site grava uma coisa no navegador: a resposta ao banner de consentimento —
 * e é só. Somar um segundo registro para lembrar que alguém fechou uma barra
 * transformaria "gravamos exatamente uma coisa, e é a sua escolha" em uma
 * lista, que é uma frase pior de escrever numa política e de defender.
 *
 * ESPERA O BANNER SAIR. Enquanto o consentimento não foi respondido, o banner
 * ocupa a mesma borda de baixo. Duas barras fixas empilhadas é o empilhamento
 * que a gente decidiu não ter — e perguntar sobre dados e vender ao mesmo
 * tempo é pior ainda.
 *
 * NÃO CONCORRE COM O CTA DA PÁGINA. Enquanto qualquer botão de WhatsApp do
 * conteúdo está na tela, a barra recolhe. Isso apareceu numa captura: no
 * fechamento de um artigo, a barra repetia palavra por palavra o título do
 * bloco de fechamento, com dois botões verdes visíveis ao mesmo tempo. A
 * barra existe para quem está longe de um CTA; perto de um, ela é eco.
 *
 * SEM CLS. O espaçador embaixo existe sempre, mesmo com a barra escondida, e
 * tem a altura dela. A barra entra e sai sem mover uma linha de conteúdo.
 *
 * O ESPAÇADOR É MEDIDO, NÃO CHUTADO. A altura da barra depende de quantas
 * linhas a frase ocupa, e a frase muda por página: medido, vai de 78px no
 * desktop a 127px em 320px de largura. Um espaçador de altura fixa reservava
 * 76px e deixava a barra cobrir o fim do rodapé em 51 das 52 páginas. Aqui um
 * ResizeObserver copia a altura real. O espaçador fica depois do rodapé, no
 * fim do documento, então corrigir a altura na hidratação não desloca nada
 * visível — o valor fixo das classes é só o ponto de partida do HTML.
 *
 * SEM BIBLIOTECA. Um listener de scroll com `passive: true` e um `rAF` para
 * não recalcular a cada pixel.
 */
export function BarraContextual() {
  const pathname = usePathname()
  const barra = barraDaRota(pathname)

  // Visível e fechada valem para a rota em que aconteceram. Com booleanos, o
  // primeiro render da rota nova herdava "visível" da anterior (o reset abaixo
  // roda só depois do render): a barra nova aparecia no topo da página e
  // descia, e a impressão `barra_exibida` era contada sem a pessoa rolar
  // (QA de 22/12).
  const [visivelEm, setVisivelEm] = useState<string | null>(null)
  const [fechadaEm, setFechadaEm] = useState<string | null>(null)
  const visivel = visivelEm === pathname
  const fechada = fechadaEm === pathname
  const [focoNaBarra, setFocoNaBarra] = useState(false)
  // Duplo toque no Fechar: a barra fica inert na hora e ainda desliza por
  // 300ms, e o segundo toque abria o que estava atrás (QA de 07/12). Por
  // 500ms depois de fechar, toque e clique em qualquer lugar são engolidos.
  const fechouEm = useRef(0)
  useEffect(() => {
    const engolir = (ev: Event) => {
      // 500ms não bastavam: um segundo toque a 480–650ms abria o card atrás
      // da barra (QA de 16/12). Agora 900ms.
      if (Date.now() - fechouEm.current >= 900) return
      // Espaço ou Enter repetido depois de fechar pelo teclado rolava a página
      // (QA de 10/12); outras teclas seguem normais.
      if (ev instanceof KeyboardEvent && ev.key !== ' ' && ev.key !== 'Enter') return
      ev.preventDefault()
      ev.stopPropagation()
    }
    const tipos = ['pointerdown', 'mousedown', 'click', 'keydown'] as const
    tipos.forEach((t) => window.addEventListener(t, engolir, true))
    return () => tipos.forEach((t) => window.removeEventListener(t, engolir, true))
  }, [])
  const [ctaNaTela, setCtaNaTela] = useState(false)
  // Começa bloqueada quando existe medição configurada: o servidor não sabe se
  // a pessoa já respondeu, e aparecer sob o banner por um instante é pior do
  // que aparecer um instante depois.
  const [aguardandoBanner, setAguardandoBanner] = useState(MEDICAO_CONFIGURADA)
  const jaContou = useRef<string | null>(null)
  const caixa = useRef<HTMLDivElement>(null)
  // Dois cliques rápidos abriam duas abas do WhatsApp; o orçamento já tinha
  // essa guarda desde 27/11.
  const ultimoClique = useRef(0)
  const [altura, setAltura] = useState<number | null>(null)

  // Rota nova, barra nova: quem fechou numa página não fica sem barra no site
  // inteiro. Fechar é "agora não", não é "nunca mais".
  useEffect(() => {
    setFechadaEm(null)
    setVisivelEm(null)
  }, [pathname])

  // Recolhe perto de um CTA do conteúdo. A margem inferior negativa impede
  // que o botão apareça pela borda de baixo e desligue a barra por um pixel:
  // o CTA precisa estar de fato na leitura, não raspando a dobra.
  useEffect(() => {
    if (!MEDICAO_CONFIGURADA) return
    setAguardandoBanner(lerConsentimento() === null)
    return ouvirConsentimento((estado) => setAguardandoBanner(estado === null))
  }, [])

  useEffect(() => {
    const el = caixa.current
    if (!el) return
    const observador = new ResizeObserver(() => setAltura(el.getBoundingClientRect().height))
    observador.observe(el)
    return () => observador.disconnect()
  }, [barra, pathname])

  useEffect(() => {
    const alvos = document.querySelectorAll('main a[href*="wa.me"]')
    if (!alvos.length) return
    const naTela = new Set<Element>()
    const observador = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (e.isIntersecting) naTela.add(e.target)
          else naTela.delete(e.target)
        }
        setCtaNaTela(naTela.size > 0)
      },
      { rootMargin: '0px 0px -140px 0px' },
    )
    for (const alvo of alvos) observador.observe(alvo)
    return () => observador.disconnect()
  }, [pathname])

  useEffect(() => {
    if (!barra || fechada) return

    let pedido = 0
    const avaliar = () => {
      pedido = 0
      const rolavel = document.documentElement.scrollHeight - window.innerHeight
      // Página curta demais para ter rolagem própria: mostra depois de um
      // tempo de leitura, em vez de nunca.
      const proporcao = rolavel > 200 ? window.scrollY / rolavel : 1
      if (proporcao >= barra.gatilho) setVisivelEm(pathname)
    }
    const aoRolar = () => {
      if (!pedido) pedido = requestAnimationFrame(avaliar)
    }

    const relogio = window.setTimeout(avaliar, 6000)
    window.addEventListener('scroll', aoRolar, { passive: true })
    // Não avalia na hora: numa troca de rota por link, este efeito roda antes
    // de o Next voltar a página ao topo, e a leitura pegava a rolagem da página
    // anterior — a barra aparecia já no topo da página nova (QA de 28/11).
    const primeira = window.setTimeout(avaliar, 250)

    return () => {
      window.clearTimeout(relogio)
      window.clearTimeout(primeira)
      window.removeEventListener('scroll', aoRolar)
      if (pedido) cancelAnimationFrame(pedido)
    }
  }, [barra, fechada, pathname])

  // Uma impressão por página, e só quando ela realmente apareceu.
  useEffect(() => {
    if (!visivel || fechada || ctaNaTela || aguardandoBanner || !barra) return
    if (jaContou.current === pathname) return
    // Conta só se a barra ficar na tela: rolando direto até um CTA do
    // conteúdo, "visível" chegava antes do aviso do IntersectionObserver e a
    // impressão saía sem a barra entrar (20 de 20, QA de 25/12). Se o CTA
    // aparece nesse intervalo, a dependência muda e o relógio é cancelado.
    const relogio = window.setTimeout(() => {
      jaContou.current = pathname
      rastrearBarra('barra_exibida', { pagina: pathname, chamada: barra.chamada })
    }, 300)
    return () => window.clearTimeout(relogio)
  }, [visivel, fechada, ctaNaTela, aguardandoBanner, barra, pathname])

  // Com a barra na tela, o Tab rolava o elemento com foco até a borda de
  // baixo, e a barra ficava por cima dele (QA de 04/12: até 14 paradas
  // escondidas numa rota a 320px). A rolagem passa a reservar a altura dela.
  const naTela = !!barra && visivel && !fechada && !ctaNaTela && !aguardandoBanner
  useEffect(() => {
    if (!naTela || !altura) return
    const raiz = document.documentElement
    raiz.style.scrollPaddingBottom = `${Math.ceil(altura)}px`
    // A barra aparece depois de o Tab já ter rolado: o elemento com foco
    // ficava embaixo dela (WCAG 2.4.11, QA de 07/12). Com a folga aplicada,
    // 'nearest' só rola se ele estiver coberto.
    const ativo = document.activeElement
    // Alvo de âncora (tabindex -1, foco posto pelo AjustesNavegacao) fica de
    // fora: a barra entrava no meio da rolagem suave até ele, e o 'nearest'
    // imediato a interrompia, deixando o título no pé da tela, logo acima da
    // barra (10 de 10, QA de 28/12). A rolagem da âncora já o leva ao topo.
    const alvoDeAncora = ativo instanceof HTMLElement && ativo.getAttribute('tabindex') === '-1'
    if (ativo instanceof HTMLElement && ativo !== document.body && !alvoDeAncora && !ativo.closest('[aria-label="Atendimento rápido"]')) {
      const r = ativo.getBoundingClientRect()
      // Rolagem imediata: a suave (scroll-behavior do site) ainda corria quando
      // vinha o Tab seguinte, que perdia a própria rolagem e deixava o foco
      // inteiro sob a barra com CPU lenta (QA de 22/12).
      if (r.bottom > window.innerHeight - altura) ativo.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    }
    return () => {
      raiz.style.scrollPaddingBottom = ''
    }
  }, [naTela, altura])

  // Com o foco dentro, a barra não recolhe por causa de um CTA na tela: ficar
  // inert tirava o foco para o <body> (WCAG 2.4.3, QA de 07/12).
  const mostrando = !!barra && visivel && !fechada && (!ctaNaTela || focoNaBarra) && !aguardandoBanner
  // Hooks SEMPRE antes do `return null`: com o useRef depois dele, a troca
  // entre rota sem barra e rota com barra mudava o número de hooks e o React
  // derrubava a página ("This page couldn't load", erro #310; QA de 11/12).
  const apareceuEm = useRef(0)
  useEffect(() => {
    if (mostrando) apareceuEm.current = Date.now()
  }, [mostrando])

  if (!barra) return null

  return (
    <>
      {/* Reserva de espaço permanente: a barra nunca empurra conteúdo. */}
      <div
        aria-hidden="true"
        className="h-[4.75rem] sm:h-[4.25rem]"
        style={altura ? { height: altura } : undefined}
      />

      {/* `key` pela rota: sem ela, a barra da página anterior fazia a
          transição de saída (300ms) já com a frase da página nova, inteira à
          vista no topo dela (QA de 22/12). A rota nova começa com a barra
          escondida e sem animação. */}
      <div
        key={pathname}
        ref={caixa}
        role="complementary"
        aria-label="Atendimento rápido"
        className={`fixed inset-x-0 bottom-0 z-40 border-t-2 border-ink bg-grafite-800 text-paper transition-transform duration-300 motion-reduce:transition-none ${
          mostrando ? 'translate-y-0' : 'translate-y-full'
        }`}
        // Escondida também para leitor de tela e para o teclado enquanto não
        // aparece — barra invisível que ainda recebe foco é armadilha.
        inert={!mostrando}
        aria-hidden={!mostrando}
        onFocus={() => setFocoNaBarra(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocoNaBarra(false)
        }}
      >
        {/* A rolagem fica numa caixa interna e o Fechar, fora dela, no canto:
            preso ao pé da área que rola, com texto a 200% ele cobria até 29% do
            botão verde e o toque no verde fechava a barra (QA de 13/12). A
            reserva à direita (pr-14) impede que o conteúdo passe por baixo. */}
        <div className="max-h-[50vh] overflow-y-auto">
        {/* Recuos com teto pela largura: com texto a 200% a 320 px, wrap,
            reserva e Fechar em rem deixavam 168 px para a frase e o verde
            ficava escondido na área que rola (QA de 16/12). */}
        <div className="wrap flex flex-wrap items-center gap-3 px-[min(1.25rem,4vw)] py-3 pr-[max(52px,min(3.5rem,15vw))] sm:gap-6 sm:py-3.5 sm:pr-16">
          {/* `break-words` não é enfeite: em 320px a coluna de texto tem 96px,
              e "escorregando?" pede 101px. Sem isso, uma palavra longa empurra
              a barra inteira para fora da tela. Português tem muitas — a
              correção é da caixa, não da frase. */}
          {/* `basis-20` + `flex-wrap`: com o texto ampliado a 200% (WCAG 1.4.4) a
              coluna da frase chegava a 0px, uma letra por linha, e o fechar saía
              da tela (QA de 28/11). Agora a frase pega a linha inteira e os
              botões descem; no tamanho normal tudo cabe numa linha. */}
          <p className="min-w-0 flex-1 basis-32 hyphens-auto break-words text-[0.92rem] leading-snug sm:text-[1rem]">
            {barra.chamada}
          </p>

          <a
            href={linkWhatsApp(barra.contexto, barra.mensagem)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(ev) => {
              const agora = Date.now()
              // A barra que acabou de surgir (logo depois de responder ao banner,
              // por exemplo) aparecia sob o dedo e o toque seguinte abria o
              // WhatsApp (QA de 10/12): 700ms de carência.
              // 700ms não bastavam: no celular, um toque a 750–1000ms depois do
              // Aceitar caía no botão verde (QA de 16/12). Agora 1,2s.
              if (agora - apareceuEm.current < 1200) {
                ev.preventDefault()
                return
              }
              if (agora - ultimoClique.current < 1000) {
                ev.preventDefault()
                return
              }
              ultimoClique.current = agora
              rastrearBarra('barra_clique', { pagina: pathname, chamada: barra.chamada })
              rastrearWhatsApp({
                contexto: barra.contexto,
                pagina: pathname,
                secao: 'barra-contextual',
              })
            }}
            className="btn btn-zap max-w-full shrink-0 whitespace-nowrap px-[min(1rem,3vw)] py-2.5 text-[0.85rem] sm:px-5 sm:text-[0.9rem]"
          >
            <IconeWhatsApp className="h-4 w-4 shrink-0" />
            {/* A partir de 640px o rótulo inteiro pode quebrar linha: com texto
                a 200%, "Perguntar ao Helano…" passava da tela e a página
                rolava para o lado (116px a 640, 28px a 768; QA de 22/12). */}
            {/* No celular o rótulo curto: a frase acima já carrega o
                contexto, e o botão precisa caber sem quebrar. */}
            <span className="hidden whitespace-normal sm:inline">{barra.rotulo}</span>
            <span className="sm:hidden">WhatsApp</span>
            {/* A partir de 640px o rótulo não diz "WhatsApp" (QA de 10/12). */}
            {/* Com o span escondido dentro, o nome saía "WhatsApp ( abre em nova
                aba)" (QA de 19/12): duas frases inteiras, uma por largura. */}
            <span className="sr-only sm:hidden"> (abre em nova aba)</span>
            <span className="sr-only hidden sm:inline"> (WhatsApp, abre em nova aba)</span>
          </a>

          <button
            type="button"
            onClick={(ev) => {
              // A barra fica inert ao fechar e o foco caía no <body>. Quem fechou
              // pelo teclado volta ao início do conteúdo (QA de 28/11).
              fechouEm.current = Date.now()
              setFocoNaBarra(false)
              setFechadaEm(pathname)
              // Teclado, toque ou clique: o foco vai ao início do conteúdo. No
              // toque ia para o <body>, e um leitor de tela que toca perdia o
              // lugar (QA de 10/12).
              const main = document.getElementById('conteudo')
              if (main) {
                if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1')
                main.focus({ preventScroll: true })
              }
              rastrearBarra('barra_fechada', { pagina: pathname, chamada: barra.chamada })
            }}
            aria-label="Fechar atendimento rápido"
            className="absolute right-[max(0.25rem,calc((100vw-78rem)/2+0.5rem))] top-1 sm:top-1/2 sm:-translate-y-1/2 flex h-[max(44px,min(2.75rem,12vw))] w-[max(44px,min(2.75rem,12vw))] items-center justify-center text-paper/55 transition-colors hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper"
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
              <path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="2" />
            </svg>
          </button>
        </div>
        </div>
      </div>
    </>
  )
}
