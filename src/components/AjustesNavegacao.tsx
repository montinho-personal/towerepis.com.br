'use client'

import { useEffect } from 'react'

/**
 * Dois ajustes do site inteiro, num lugar só (QA das ferramentas de 04/12).
 *
 * 1. DUPLO CLIQUE NO WHATSAPP. Dois cliques ou dois toques rápidos num link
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
 */
export function AjustesNavegacao() {
  useEffect(() => {
    let ultimo = 0
    const aoClicar = (ev: MouseEvent) => {
      const a = (ev.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || !/^(wa\.me|(api|web)\.whatsapp\.com)$/.test(a.hostname)) return
      const agora = Date.now()
      if (agora - ultimo < 1000) {
        ev.preventDefault()
        ev.stopImmediatePropagation()
        return
      }
      ultimo = agora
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
    document.addEventListener('click', aoClicar, true)
    window.addEventListener('popstate', aoVoltar)
    return () => {
      document.removeEventListener('click', aoClicar, true)
      window.removeEventListener('popstate', aoVoltar)
      window.clearTimeout(relogio)
    }
  }, [])
  return null
}
