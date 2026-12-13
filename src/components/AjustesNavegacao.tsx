'use client'

import { useEffect } from 'react'
import { rastrearWhatsApp } from '@/lib/analytics'

/**
 * Dois ajustes do site inteiro, num lugar só (QA das ferramentas de 04/12).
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
 */
export function AjustesNavegacao() {
  useEffect(() => {
    // Um relógio por destino: todo WhatsApp conta como um só; os demais, por endereço.
    const ultimo = new Map<string, number>()
    const aoClicar = (ev: MouseEvent) => {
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
