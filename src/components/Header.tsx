'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Logo, REGUA_DA_MARCA } from './Logo'
import { WhatsAppCta } from './WhatsAppCta'
import { empresa } from '@/config/empresa'
import { linkWhatsApp } from '@/lib/whatsapp'

/**
 * Cabeçalho em duas linhas, como um cabeçalho de jornal.
 *
 * FITA (grafite, some ao rolar): os dois fatos que mais pesam e que não
 * cabem num logo — "Fortaleza — CE · Desde 1995" à esquerda, o WhatsApp à
 * direita. A direção de arte pediu o 1995 como ativo visual; aqui ele
 * abre toda página, em cima de tudo, sem gritar.
 *
 * MASTHEAD (papel): a marca em preto com o O vermelho, a navegação e o
 * botão de orçamento. O gesto que faz o cabeçalho ser desenhado, e não
 * montado, é a linha: a marca tem uma régua entre TOWER e EPI's, e a
 * navegação tem uma linha fina exatamente na mesma altura — a régua do
 * logo continua por baixo dos rótulos até o botão. No hover, o trecho da
 * linha sob o item fica vermelho. Uma ideia, tirada do próprio material.
 *
 * A altura da lista de navegação é igual à altura da marca, e a linha
 * fica a 53,2% dela (REGUA_DA_MARCA). Assim o alinhamento é geometria, não
 * pixel ajustado à mão — e continua certo quando o cabeçalho encolhe.
 *
 * TEXTO OPACO, SEMPRE. Sobre o degradê da marca, papel a 85% de opacidade
 * marca 4,49:1 no trecho claro e o telefone da fita marca 3,90:1 — reprova.
 * Opaco, o pior ponto do degradê (#e01e2f) ainda dá 4,62:1. Não existe
 * hierarquia por opacidade neste cabeçalho; quem marca o item sob o cursor é
 * o trecho branco da régua.
 *
 * FUNDO VERMELHO, decidido pelo cliente depois do teste. O que o teste
 * tinha apontado continua verdade, e cada ponto virou uma escolha explícita:
 * a marca vai em recorte branco (o O vermelho não se lê sobre vermelho); o
 * botão de orçamento inverte para branco com o rótulo em vermelho profundo,
 * para seguir sendo a ação mais forte da tela; e o WhatsApp do menu no
 * celular deixa o verde e vira contorno claro, porque verde sobre vermelho
 * briga em vez de destacar. O botão flutuante segue verde: ele fica sobre a
 * página, não sobre a faixa.
 */
const NAV = [
  { href: '/calcados/', rotulo: 'Calçados' },
  { href: '/protecao/', rotulo: 'Proteção' },
  { href: '/para-seu-trabalho/', rotulo: 'Por profissão' },
  { href: '/empresas/', rotulo: 'Para equipes' },
  { href: '/conhecimento/', rotulo: 'Conhecimento' },
  { href: '/epi-por-cidade/', rotulo: 'Onde atendemos' },
  { href: '/a-tower/', rotulo: 'A Tower' },
]

export function Header() {
  const [aberto, setAberto] = useState(false)
  const [rolou, setRolou] = useState(false)

  // Trocou de página com o menu aberto (pelo logo, pelo Avançar): o menu
  // ficava aberto na página nova (QA de 16/12).
  const caminho = usePathname()
  useEffect(() => {
    setAberto(false)
  }, [caminho])

  useEffect(() => {
    // Histerese: compacta depois de 56 px e só volta a crescer abaixo de 8.
    // Com um limite único (era 24), o cabeçalho encolhia ~36 px, o navegador
    // compensava a rolagem na mesma medida, a página voltava para baixo do
    // limite, o cabeçalho crescia, e o ciclo não parava — a página tremia
    // sozinha sempre que a rolagem parava perto do topo. A folga entre os
    // dois limites (48 px) é maior que a variação de altura, e o ciclo
    // deixa de ter como fechar.
    // Só compacta quando está preso no topo (mesma media query do sticky):
    // em tela baixa ele rola com a página, e encolher só tirava 64 px do
    // fluxo no meio da rolagem do foco — o link "Início" ia para fora da tela
    // com o banner aberto (QA de 13/12).
    const preso = window.matchMedia('(min-height: 40rem)')
    const aoRolar = () =>
      // A partir de 640 px o cabeçalho encolhe 56 px (122→66), mais que a folga
      // de 48 px entre 56 e 8: a página tremia sem parar parada em y≈57
      // (QA de 16/12). A folga agora é de 72 px.
      setRolou((antes) => preso.matches && (antes ? window.scrollY > 8 : window.scrollY > 80))
    aoRolar()
    window.addEventListener('scroll', aoRolar, { passive: true })
    preso.addEventListener('change', aoRolar)
    return () => {
      window.removeEventListener('scroll', aoRolar)
      preso.removeEventListener('change', aoRolar)
    }
  }, [])

  // Ao voltar a crescer perto do topo, o cabeçalho preso empurra a página e o
  // navegador compensa a rolagem: com CPU lenta, o Shift+Tab até a trilha
  // deixava o link sob o cabeçalho (WCAG 2.4.11, 3 de 5 no Pixel 7 com CPU 6×,
  // QA de 28/12). Depois do crescimento, o foco coberto desce para baixo dele.
  const jaRolou = useRef(false)
  useEffect(() => {
    if (rolou) {
      jaRolou.current = true
      return
    }
    if (!jaRolou.current) return
    // Espera a transição da fita (200 ms) terminar de mudar a altura. Só o
    // foco do teclado (:focus-visible): quem rolou com o dedo não é puxado.
    const relogio = window.setTimeout(() => {
      const ativo = document.activeElement
      const cab = document.querySelector('header')
      if (!(ativo instanceof HTMLElement) || !cab || cab.contains(ativo) || ativo === document.body || !ativo.matches(':focus-visible')) return
      const base = cab.getBoundingClientRect().bottom
      if (base <= 0) return
      const topo = ativo.getBoundingClientRect().top
      if (topo < base + 4) window.scrollBy({ top: topo - base - 8, behavior: 'instant' })
    }, 260)
    return () => window.clearTimeout(relogio)
  }, [rolou])

  // Menu aberto: Esc fecha e devolve o foco ao botão; o foco que sai do
  // cabeçalho também fecha, senão seguia pela página escondido atrás do
  // menu (WCAG 2.4.11, QA de 05/12).
  useEffect(() => {
    if (!aberto) return
    const botao = () => document.querySelector<HTMLElement>('[aria-controls="menu-mobile"]')
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setAberto(false)
      botao()?.focus()
    }
    const aoFocar = (e: FocusEvent) => {
      const alvo = e.target as Node | null
      if (alvo && !document.querySelector('header')?.contains(alvo)) setAberto(false)
    }
    document.addEventListener('keydown', aoTeclar)
    document.addEventListener('focusin', aoFocar)
    return () => {
      document.removeEventListener('keydown', aoTeclar)
      document.removeEventListener('focusin', aoFocar)
    }
  }, [aberto])

  // Marca e lista de navegação compartilham a altura; a linha fica na régua.
  const alturaMarca = rolou ? 'h-9 sm:h-10' : 'h-11 sm:h-14'
  const linha = { top: `${REGUA_DA_MARCA * 100}%` }

  // Fixo só em tela alta (40rem, que cresce com a fonte): com texto a 200%
  // ou zoom de 400% o cabeçalho fixo tomava um terço da tela e, com o
  // banner, escondia o foco (WCAG 2.4.11, QA de 07/12).
  return (
    <header className={`degrade-marca relative top-0 [@media(min-height:40rem)]:sticky ${aberto ? 'z-[60]' : 'z-30'} border-b-2 border-ink text-paper`}>
      {/* Menu aberto fica acima da barra contextual (z-40) e do banner de
          consentimento (z-50, QA de 07/12): no celular baixo a barra
          cobria "Pedir orçamento" e "Falar no WhatsApp" do fim do menu (QA de 28/11). */}
      {/* FITA */}
      {/* Recolhida, a fita abre quando o link dela recebe foco: ele recebia foco
          invisível (opacidade 0). Tirar do Tab com inert levava o foco para o
          <body> ao rolar (QA de 07/12). */}
      <div
        className={`overflow-hidden bg-black/25 transition-[max-height,opacity] duration-200 ${
          rolou ? 'max-h-0 opacity-0 focus-within:max-h-24 focus-within:opacity-100' : 'max-h-24 opacity-100'
        }`}
      >
        {/* Com texto a 200% a 320 px, "Desde 1995" ficava com 7 px e virava
            um traço (QA de 16/12): a linha quebra em vez de cortar. */}
        <div className="wrap flex min-h-8 flex-wrap items-center justify-between gap-x-4 py-1 font-display text-[0.66rem] font-bold uppercase tracking-[0.16em] text-paper">
          <p className="m-0">
            <span className="hidden sm:inline">Fortaleza — CE · </span>Desde {empresa.fundacao}
          </p>
          <a
            href={linkWhatsApp('header')}
            data-whats-secao="cabecalho"
            data-whats-contexto="header"
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 transition-colors hover:text-white"
          >
            <span className="hidden sm:inline">WhatsApp </span>
            {/* No celular a palavra some da tela e o link parecia ligação (QA de 04/12). */}
            <span className="sr-only sm:hidden">WhatsApp </span>
            {empresa.whatsapp.exibicao}
            <span className="sr-only"> (abre em nova aba)</span>
          </a>
        </div>
      </div>

      {/* MASTHEAD */}
      <div
        className={`wrap flex items-center justify-between gap-3 sm:gap-6 transition-[height] duration-200 ${
          rolou ? 'h-14 sm:h-16' : 'h-[4.5rem] sm:h-[5.5rem]'
        }`}
      >
        {/* O logo podia encolher: com texto a 200% ele não cedia espaço e o
            botão do menu saía da tela a 320px (QA de 04/12). */}
        <Link href="/" className="min-w-0 shrink" aria-label="Tower EPI's, página inicial">
          <Logo prefixo="cabecalho" tom="vermelho" className={`w-auto max-w-full transition-[height] duration-200 ${alturaMarca}`} />
        </Link>

        <nav aria-label="Principal" className="hidden flex-1 lg:block">
          <ul className={`relative flex items-start gap-8 ${alturaMarca}`}>
            {/* a régua do logo, continuada */}
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 h-px bg-paper/35" style={linha} />
            {NAV.map((item) => (
              <li key={item.href} className="group relative h-full">
                <Link
                  href={item.href}
                  className="flex h-full items-start pt-[0.35rem] font-display text-[0.8125rem] font-semibold text-paper transition-colors"
                >
                  {item.rotulo}
                </Link>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 h-[3px] -translate-y-px scale-x-0 bg-paper transition-transform duration-200 group-hover:scale-x-100"
                  style={linha}
                />
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <Link href="/orcamento/" className="btn btn-papel hidden sm:inline-flex">
            Pedir orçamento
          </Link>
          <button
            type="button"
            onClick={() => setAberto((v) => !v)}
            aria-expanded={aberto}
            aria-controls="menu-mobile"
            className="flex h-11 w-11 items-center justify-center border border-paper/45 lg:hidden"
          >
            <span className="sr-only">{aberto ? 'Fechar menu' : 'Abrir menu'}</span>
            <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true">
              {aberto ? (
                <path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="1.8" />
              ) : (
                <path d="M2 5h16M2 10h16M2 15h16" stroke="currentColor" strokeWidth="1.8" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Menu mais alto que a tela (celular baixo, deitado, zoom): o cabeçalho
          é sticky e o fim do menu só aparecia no fim da página (QA de 04/12).
          Agora o menu rola por dentro. */}
      {aberto && (
        <nav id="menu-mobile" aria-label="Principal, celular" className="max-h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain border-t border-paper/25 lg:hidden">
          <ul className="wrap divide-y divide-paper/15 py-1">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} onClick={() => setAberto(false)} className="block py-4 font-display text-base font-semibold">
                  {item.rotulo}
                </Link>
              </li>
            ))}
            <li className="space-y-3 py-4">
              <Link href="/orcamento/" onClick={() => setAberto(false)} className="btn btn-papel btn-block">
                Pedir orçamento
              </Link>
              <WhatsAppCta contexto="header" secao="menu-mobile" variante="linha" bloco>
                Falar no WhatsApp
              </WhatsAppCta>
            </li>
          </ul>
        </nav>
      )}
    </header>
  )
}
