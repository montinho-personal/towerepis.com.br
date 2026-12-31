'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { rastrearWhatsApp } from '@/lib/analytics'

/**
 * Quatro ajustes do site inteiro, num lugar só (QA das ferramentas de 04/12).
 *
 * 1. DUPLO CLIQUE NO WHATSAPP (e em todo link que abre nova aba). Dois cliques ou dois toques rápidos num link
 *    de WhatsApp abriam duas abas — em todos os botões do site, menos na barra,
 *    que tinha a trava própria desde 28/11. Um ouvinte só, na fase de captura,
 *    cobre cabeçalho, menu, rodapé, CTAs do corpo e ferramentas: o segundo
 *    clique em até 1s é ignorado.
 *
 * 2. VOLTAR E AVANÇAR DO NAVEGADOR. O `data-scroll-behavior` do <html> só
 *    desliga a rolagem suave nas trocas de página por link. No histórico, a
 *    página de destino rolava com animação de ~1s desde a posição antiga, e a
 *    barra contextual lia "fim da página" no caminho e ficava no topo. No
 *    popstate a rolagem fica instantânea por um instante.
 *
 * 3. ÂNCORA NA MESMA PÁGINA. Clicar num link "#…" nativo ("Pular para o
 *    conteúdo", sumários) criava uma entrada de histórico sem o estado do
 *    roteador do Next; depois de ir a outra página e voltar, a URL era a da
 *    página anterior e a tela continuava a da seguinte (auditoria de 22/12,
 *    4 de 4). O clique passa a gravar a entrada pelo pushState, que o Next
 *    acompanha, e faz o resto que o navegador fazia: rola até o alvo e põe o
 *    ponto de partida do Tab nele.
 *
 * 4. PÁGINA NOVA COMEÇA NO TOPO. Vindo por link de uma página rolada, a nova
 *    chegava 10 a 58 px abaixo do topo, com o cabeçalho compacto e a trilha
 *    sob ele (33 de 40 da home para o orçamento; uma vez no meio do
 *    formulário, QA de 24/12): o Next rola até o segmento novo, e o cabeçalho
 *    que cresce no topo desloca a conta. Depois de um clique num link interno
 *    sem âncora, a página nova é posta no topo. Voltar e Avançar não passam
 *    por aqui: neles vale a posição guardada.
 */
export function AjustesNavegacao() {
  const caminho = usePathname()
  const destino = useRef<string | null>(null)
  // Navegação pelo teclado: rolagem imediata até o foco (ver html.teclado em
  // globals.css).
  useEffect(() => {
    const raiz = document.documentElement
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key === 'Tab') raiz.classList.add('teclado')
    }
    const ponteiro = () => raiz.classList.remove('teclado')
    window.addEventListener('keydown', tecla, true)
    window.addEventListener('pointerdown', ponteiro, true)
    return () => {
      window.removeEventListener('keydown', tecla, true)
      window.removeEventListener('pointerdown', ponteiro, true)
    }
  }, [])

  useEffect(() => {
    if (destino.current !== caminho) return
    destino.current = null
    if (window.location.hash) return
    const topo = () => {
      if (window.scrollY !== 0) window.scrollTo({ top: 0, behavior: 'instant' })
    }
    const quadro = requestAnimationFrame(topo)
    const relogio = window.setTimeout(topo, 150)
    return () => {
      cancelAnimationFrame(quadro)
      window.clearTimeout(relogio)
    }
  }, [caminho])

  useEffect(() => {
    // Sem olhar defaultPrevented: o Link do Next cancela o clique para navegar
    // sozinho, e é justamente esse clique que interessa.
    const aoLinkInterno = (ev: MouseEvent) => {
      if (ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return
      const a = (ev.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return
      if (a.origin !== window.location.origin || a.hash || a.pathname === window.location.pathname) return
      destino.current = a.pathname
    }
    document.addEventListener('click', aoLinkInterno)
    const aoHistorico = () => {
      destino.current = null
    }
    window.addEventListener('popstate', aoHistorico)
    return () => {
      document.removeEventListener('click', aoLinkInterno)
      window.removeEventListener('popstate', aoHistorico)
    }
  }, [])

  useEffect(() => {
    // Um relógio por destino: todo WhatsApp conta como um só; os demais, por endereço.
    const ultimo = new Map<string, number>()
    const aoClicar = (ev: MouseEvent) => {
      // Botão do meio abre nova aba pelo auxclick, que passava pela trava:
      // dois cliques, duas abas (5 de 5, QA de 31/12).
      if (ev.type === 'auxclick' && ev.button !== 1) return
      const a = (ev.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      // WhatsApp e qualquer link que abre em nova aba (política de
      // privacidade no orçamento abria duas abas, QA de 06/12).
      if (!a || !(/^(wa\.me|(api|web)\.whatsapp\.com)$/.test(a.hostname) || a.target === '_blank')) return
      const chave = /whatsapp|wa\.me/.test(a.hostname) ? 'whatsapp' : a.href
      const agora = Date.now()
      if (agora - (ultimo.get(chave) ?? 0) < 1000) {
        ev.preventDefault()
        ev.stopImmediatePropagation()
        return
      }
      ultimo.set(chave, agora)
      // Links fixos do cabeçalho e do rodapé (componentes de servidor) não
      // tinham evento: 260 de 260 cliques sem whatsapp_click na auditoria de
      // 13/12. Eles se marcam com data-whats-secao e o evento sai daqui.
      const secao = a.dataset.whatsSecao
      if (secao && chave === 'whatsapp') {
        rastrearWhatsApp({ contexto: a.dataset.whatsContexto ?? secao, pagina: window.location.pathname, secao })
      }
    }
    let relogio = 0
    const aoVoltar = () => {
      const raiz = document.documentElement
      raiz.style.scrollBehavior = 'auto'
      window.clearTimeout(relogio)
      relogio = window.setTimeout(() => {
        raiz.style.scrollBehavior = ''
      }, 1000)
    }
    const aoAncora = (ev: MouseEvent) => {
      if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return
      const a = (ev.target as Element | null)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null
      if (!a || (a.target && a.target !== '_self')) return
      let id = ''
      try {
        id = decodeURIComponent(a.getAttribute('href')!.slice(1))
      } catch {
        return
      }
      const alvo = id ? document.getElementById(id) : null
      if (!alvo) return
      ev.preventDefault()
      if (window.location.hash !== `#${id}`) window.history.pushState(null, '', `#${id}`)
      alvo.scrollIntoView({ block: 'start' })
      if (!alvo.matches('a[href], button, input, select, textarea, [tabindex]')) alvo.setAttribute('tabindex', '-1')
      alvo.focus({ preventScroll: true })
    }
    document.addEventListener('click', aoClicar, true)
    document.addEventListener('auxclick', aoClicar, true)
    document.addEventListener('click', aoAncora)
    window.addEventListener('popstate', aoVoltar)
    return () => {
      document.removeEventListener('click', aoClicar, true)
      document.removeEventListener('auxclick', aoClicar, true)
      document.removeEventListener('click', aoAncora)
      window.removeEventListener('popstate', aoVoltar)
      window.clearTimeout(relogio)
    }
  }, [])
  return null
}
