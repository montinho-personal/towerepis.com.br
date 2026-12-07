import type { Metadata } from 'next'
import Link from 'next/link'
import { Trilha, CabecalhoPagina, SumarioLegal, Secao } from '@/components/Blocos'
import { empresa } from '@/config/empresa'
import { AvisoMedicaoInativa } from '@/components/AvisoMedicao'

/**
 * Política de privacidade.
 *
 * ESCRITA A PARTIR DE MEDIÇÃO, NÃO DE MODELO. Uma versão antiga afirmava que
 * o site usava "ferramenta de análise de audiência" quando não usava. Depois
 * veio uma versão que afirmava não usar nenhuma — correta na época. Hoje o
 * site usa Google Analytics 4, condicionado a aceite, e esta página foi
 * atualizada ANTES de a ferramenta ir ao ar, como as duas versões anteriores
 * prometiam que aconteceria.
 *
 * REGRA DE MANUTENÇÃO: qualquer ferramenta nova — GTM, pixel, mapa, chat,
 * reCAPTCHA — entra nesta página, na tabela de /politica-de-cookies/ e na
 * versão do consentimento em lib/consentimento.ts ANTES de ir ao ar. A
 * verificação que sustenta os números está em
 * docs/ferramentas/qa-privacidade.mjs e roda as duas trilhas, com e sem
 * aceite.
 */
export const metadata: Metadata = {
  title: 'Política de privacidade',
  description:
    'O site só grava cookie de análise depois que você aceita, não tem cadastro e não guarda o que você escreve. Veja o que é tratado e seus direitos.',
  alternates: { canonical: '/politica-de-privacidade/' },
}

const SECOES = [
  { id: 'resumo', rotulo: 'O resumo honesto' },
  { id: 'quem', rotulo: 'Quem é o responsável' },
  { id: 'dados', rotulo: 'Que dados são tratados' },
  { id: 'finalidades', rotulo: 'Para que servem' },
  { id: 'bases', rotulo: 'Bases legais' },
  { id: 'cookies', rotulo: 'Cookies' },
  { id: 'terceiros', rotulo: 'Quem mais recebe dados' },
  { id: 'internacional', rotulo: 'Fora do Brasil' },
  { id: 'retencao', rotulo: 'Por quanto tempo' },
  { id: 'seguranca', rotulo: 'Segurança' },
  { id: 'direitos', rotulo: 'Seus direitos' },
  { id: 'exercer', rotulo: 'Como exercer' },
  { id: 'menores', rotulo: 'Crianças e adolescentes' },
  { id: 'alteracoes', rotulo: 'Alterações' },
]

export default function Privacidade() {
  return (
    <>
      <Trilha itens={[{ nome: 'Política de privacidade', url: '/politica-de-privacidade/' }]} />
      <CabecalhoPagina
        rotulo="Privacidade"
        titulo="Política de privacidade"
        resumo="O site não tem cadastro, não guarda o que você escreve no formulário e só grava cookie de medição se você aceitar. Abaixo está o que realmente acontece com os seus dados."
      />

      <Secao className="wrap pt-0">
        <div className="prose-tower min-w-0 max-w-2xl">
          <SumarioLegal itens={SECOES} />

          <AvisoMedicaoInativa />

          <h2 id="resumo">O resumo honesto</h2>
          <p>
            A maior parte das políticas de privacidade descreve coisas que o site não faz.
            Esta descreve o que ele faz, e o que ele deixa de fazer é curto de listar:
          </p>
          <ul>
            <li>
              <strong>Só usa cookie se você aceitar.</strong> São dois, os do Google
              Analytics, e servem para medir audiência. Enquanto você não responder ao
              banner, e para sempre se você recusar, não há cookie nenhum. Nem de
              marketing, nem de preferência.
            </li>
            <li>
              <strong>Não carrega nada de terceiros antes do seu aceite.</strong> Não há
              contêiner do Google Tag Manager, pixel de rede social, mapa incorporado, chat,
              reCAPTCHA nem fonte externa em momento nenhum. As fontes são servidas pelo
              próprio site. O único terceiro é o Google Analytics (o script dele vem do
              endereço googletagmanager.com), e ele só é baixado depois do
              &ldquo;Aceitar&rdquo;.
            </li>
            <li>
              <strong>Não tem cadastro, login nem newsletter.</strong>
            </li>
            <li>
              <strong>Não guarda o que você escreve.</strong> O construtor de orçamento
              monta a mensagem no seu próprio navegador. Nada é enviado para servidor
              nosso. Nem quando você preenche, nem quando desiste.
            </li>
          </ul>
          <p>
            Isso foi verificado em navegador, em todas as páginas do site, nas três situações
            possíveis: sem responder ao banner, depois de recusar e depois de aceitar. Não
            é promessa. Se um dia mudar, esta página muda junto, e a data lá embaixo
            também.
          </p>

          <h2 id="quem">Quem é o responsável</h2>
          <p>
            O controlador dos dados é <strong>{empresa.razaoSocial}</strong>, inscrita no
            CNPJ sob o nº {empresa.cnpj}, que atua sob o nome fantasia{' '}
            {empresa.nome}. É uma distribuidora de equipamentos de proteção individual em
            Fortaleza, Ceará, em atividade desde {empresa.fundacao}. O site é{' '}
            {empresa.site}.
          </p>
          <p>
            A empresa tem duas pessoas, Helano e Cristina, e qualquer pedido sobre dados
            chega direto a uma delas. Não há departamento nem intermediário. É bom para
            quem pergunta, e é a razão de o canal abaixo ser o e-mail dos dois.
          </p>

          <h2 id="dados">Que dados são tratados</h2>
          <h3>O que você digita</h3>
          <p>
            No construtor de orçamento você pode informar o que precisa, quantidades,
            numeração, cidade, prazo e, se quiser, nome e empresa. <strong>Esses campos
            não são enviados a nenhum servidor da Tower.</strong> Eles servem só para
            montar, no seu navegador, a mensagem que abre no WhatsApp. Se você fechar a
            página sem enviar, nada resta.
          </p>
          <p>
            Nome e empresa são opcionais. Se preferir não identificar a empresa, o
            orçamento sai do mesmo jeito.
          </p>

          <h3>O que você escolhe na ferramenta de orientação</h3>
          <p>
            As respostas das três perguntas de{' '}
            <Link href="/encontrar-epi/">Encontrar EPI</Link> ficam apenas na memória da
            página enquanto ela está aberta. Não são gravadas. Se você aceitou a medição de
            audiência, a opção escolhida em cada pergunta vai junto com ela, sem nada que
            identifique você; se recusou, nada sai do navegador.
          </p>

          <h3>O que o servidor registra sozinho</h3>
          <p>
            Como qualquer site, este é servido por uma infraestrutura de hospedagem que
            registra dados técnicos das requisições: endereço IP, data e hora, página
            solicitada, tipo de navegador. Esse registro é do provedor de hospedagem e
            serve para operação e segurança. A Tower não o usa para identificar visitantes
            nem para montar perfil.
          </p>

          <h3>O que a conversa no WhatsApp cria</h3>
          <p>
            Quando você clica em um botão de WhatsApp, passa a existir uma conversa: o seu
            número de telefone, o nome do seu perfil e o conteúdo do que vocês trocarem. É
            aí que os seus dados de contato realmente chegam à Tower, e é o único ponto do
            site em que isso acontece.
          </p>

          <h2 id="finalidades">Para que servem</h2>
          <ul>
            <li>
              <strong>Responder o seu contato e montar orçamento.</strong> É a finalidade
              principal, e praticamente a única.
            </li>
            <li>
              <strong>Continuar o atendimento comercial:</strong> acompanhar um pedido,
              tirar dúvida sobre item entregue, fazer reposição.
            </li>
            <li>
              <strong>Operar e proteger o site</strong>, no que depende dos registros
              técnicos do provedor de hospedagem.
            </li>
            <li>
              <strong>Cumprir obrigação legal</strong>, quando a lei mandar guardar
              documento fiscal ou informação de uma venda.
            </li>
          </ul>
          <p>
            Não fazemos publicidade comportamental, não vendemos base de contatos e não
            enviamos e-mail marketing. Nem temos lista de e-mail.
          </p>

          <h2 id="bases">Bases legais</h2>
          <p>
            A LGPD exige que todo tratamento tenha uma base legal. As que se aplicam aqui,
            na nossa leitura:
          </p>
          <ul>
            <li>
              <strong>Procedimentos preliminares relacionados a contrato.</strong> Quando
              você pede um orçamento, tratar os dados daquela conversa serve para atender
              ao seu próprio pedido.
            </li>
            <li>
              <strong>Execução de contrato.</strong> Quando a conversa vira uma compra.
            </li>
            <li>
              <strong>Cumprimento de obrigação legal ou regulatória.</strong> Guarda de
              documentos fiscais e afins.
            </li>
            <li>
              <strong>Legítimo interesse.</strong> Os registros técnicos de segurança e
              operação do site. São os menos invasivos possíveis e não servem para
              perfilar ninguém.
            </li>
            <li>
              <strong>Consentimento.</strong> A medição de audiência, e só ela.
            </li>
          </ul>
          <p>
            A medição é o único tratamento deste site que depende de você autorizar. O
            pedido é destacado e específico, não vem embutido em nenhum outro aceite, e
            pode ser retirado a qualquer momento na{' '}
            <Link href="/politica-de-cookies/">política de cookies</Link>, que fica no
            rodapé de todas as páginas (link “Cookies”); lá, retirar é um clique, o mesmo
            que custou dar. Retirar não afeta o que foi tratado
            licitamente antes.
          </p>
          <p>
            A Tower <strong>não</strong> apoia a medição em legítimo interesse, que seria
            o caminho para não precisar perguntar. O Guia Orientativo sobre Cookies da
            ANPD trata cookie não essencial como dependente de consentimento. Entre a
            leitura mais confortável e a mais protetiva, a escolha aqui é a segunda.
          </p>
          <p className="text-sm">
            A classificação definitiva das bases legais é matéria jurídica e deve ser
            validada por profissional da área antes de ser tratada como definitiva.
          </p>

          <h2 id="cookies">Cookies e medição de audiência</h2>
          <AvisoMedicaoInativa />
          <p>
            O site usa <strong>Google Analytics 4</strong> para medir audiência,{' '}
            <strong>e só depois de você aceitar</strong>. Enquanto você não responder ao
            banner, e para sempre se você recusar, nenhum cookie é gravado e o script do
            Google não chega a ser baixado.
          </p>
          <p>
            A finalidade é uma só: saber quais conteúdos deste site levam a uma conversa
            útil, para escrever mais dos que ajudam. Não há publicidade, remarketing,
            pixel de rede social nem venda de dados, e o armazenamento de publicidade
            permanece negado mesmo para quem aceita.
          </p>
          <p>
            O que o Google recebe é comportamento no site: páginas vistas, origem da
            visita, cliques nos botões de WhatsApp, tipo de dispositivo e localização
            aproximada derivada do IP. Nas ferramentas e no orçamento, os eventos registram
            também as <strong>opções de lista</strong> que você escolheu: as respostas de
            múltipla escolha, a numeração estimada, a faixa de tamanho da equipe, a
            categoria e o prazo do orçamento, e a frase da barra de atendimento.{' '}
            Dos campos de número vão só contagens que não identificam ninguém: o total de
            pares, os pares por pessoa, o percentual de reserva, o número de itens do
            orçamento e quantas linhas de uma lista colada foram aceitas. <strong>Nada do que
            identifica você vai junto</strong>: nome, empresa, telefone, observação, medida do
            pé e nomes da equipe ficam fora, e o endereço da página é enviado sem os
            parâmetros do link (onde a calculadora guarda a medida).
          </p>
          <p>
            A tabela completa, com nome, duração e finalidade de cada cookie, está na{' '}
            <Link href="/politica-de-cookies/">política de cookies</Link>, junto com o
            controle para mudar a sua escolha a qualquer momento.
          </p>

          <h2 id="terceiros">Quem mais recebe dados</h2>
          <table>
            <thead>
              <tr>
                <th>Quem</th>
                <th>O que recebe</th>
                <th>Por quê</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Provedor de hospedagem (Vercel)</td>
                <td>Dados técnicos da requisição, incluindo IP</td>
                <td>Servir as páginas e manter o site no ar</td>
              </tr>
              <tr>
                <td>WhatsApp (Meta)</td>
                <td>Seu número, seu perfil e o conteúdo da conversa</td>
                <td>É o aplicativo onde o atendimento acontece</td>
              </tr>
              <tr>
                <td>Google (Analytics 4)</td>
                <td>
                  Comportamento no site e IP, <strong>apenas se você aceitar</strong>
                </td>
                <td>Medir quais conteúdos geram conversa</td>
              </tr>
            </tbody>
          </table>
          <p>
            É a lista inteira. Não há CRM, não há plataforma de automação e não há
            gateway de pagamento, porque o site não vende online. A única ferramenta de
            análise é a da linha do Google, condicionada ao seu aceite.
          </p>
          <p>
            Ao abrir o WhatsApp você entra em um serviço de terceiro, com política de
            privacidade própria, sobre a qual a Tower não tem controle.
          </p>

          <h2 id="internacional">Fora do Brasil</h2>
          <p>
            A hospedagem do site, o WhatsApp e o Google Analytics são serviços de empresas
            estrangeiras, e o tratamento pode ocorrer em servidores fora do Brasil,
            inclusive nos Estados Unidos. A LGPD admite transferência internacional em
            hipóteses específicas. A adequação de cada uma depende dos termos do
            fornecedor.
          </p>
          <p>
            No caso do Google Analytics, essa transferência só acontece se você aceitar a
            medição. E para no momento em que você recusar.
          </p>
          <p className="text-sm">
            <strong>[VALIDAÇÃO JURÍDICA]</strong> A hipótese legal aplicável a essas
            transferências e a redação desta seção devem ser conferidas por profissional
            da área.
          </p>

          <h2 id="retencao">Por quanto tempo</h2>
          <ul>
            <li>
              <strong>Formulário do site:</strong> nada é guardado. O dado deixa de existir
              quando você fecha a página.
            </li>
            <li>
              <strong>Grade da equipe:</strong> se você usar a calculadora de grade, a grade
              em montagem (números, quantidades e setores, nunca nomes) fica no seu
              navegador até você clicar em <em>Limpar grade</em>.
            </li>
            <li>
              <strong>Sua resposta ao banner de medição:</strong> fica só no seu navegador,
              até você apagá-la na política de cookies ou limpando os dados do navegador.
            </li>
            <li>
              <strong>Conversa de WhatsApp:</strong> permanece no aparelho e na conta de
              quem atende, pelo tempo em que for útil ao relacionamento comercial. Você
              pode pedir a exclusão.
            </li>
            <li>
              <strong>Documentos de uma venda:</strong> pelo prazo que a legislação fiscal
              e comercial exigir.
            </li>
            <li>
              <strong>Registros técnicos do provedor:</strong> pelo prazo que ele define.
              A Tower não controla esse prazo.
            </li>
          </ul>

          <h2 id="seguranca">Segurança</h2>
          <p>
            O site é servido apenas por conexão criptografada (HTTPS). Não tem área
            administrativa exposta nem banco de dados de visitantes, e envia cabeçalhos de
            segurança que reduzem tipos comuns de abuso. A superfície de risco é pequena
            porque a quantidade de dado tratado é pequena.
          </p>
          <p>
            Nenhum sistema é imune a incidentes, e nós não prometemos segurança absoluta.
            Se ocorrer um incidente com risco relevante aos titulares, a LGPD prevê
            comunicação à autoridade e às pessoas afetadas.
          </p>

          <h2 id="direitos">Seus direitos</h2>
          <p>A LGPD garante a você, sobre os seus dados pessoais:</p>
          <ul>
            <li>confirmação de que existe tratamento;</li>
            <li>acesso aos dados;</li>
            <li>correção de dado incompleto, inexato ou desatualizado;</li>
            <li>anonimização, bloqueio ou eliminação de dado desnecessário ou excessivo;</li>
            <li>portabilidade, nos termos da regulamentação;</li>
            <li>eliminação de dado tratado com base em consentimento;</li>
            <li>informação sobre com quem os dados foram compartilhados;</li>
            <li>informação sobre a possibilidade de não consentir, e o que isso implica;</li>
            <li>revogação do consentimento, quando ele for a base do tratamento;</li>
            <li>oposição a tratamento feito com dispensa de consentimento;</li>
            <li>revisão de decisões automatizadas — que este site não toma.</li>
          </ul>

          <h2 id="exercer">Como exercer</h2>
          <p>Por qualquer um destes canais, dizendo o que você quer:</p>
          <ul>
            <li>
              <strong>E-mail</strong> —{' '}
              <a href={`mailto:${empresa.email.helano}`}>{empresa.email.helano}</a> ou{' '}
              <a href={`mailto:${empresa.email.cristina}`}>{empresa.email.cristina}</a>. É o
              caminho recomendado quando o assunto é dado pessoal, porque fica registrado
              dos dois lados.
            </li>
            <li>
              <strong>WhatsApp</strong> — {empresa.whatsapp.exibicao}, que é onde a Tower
              atende todos os dias.
            </li>
          </ul>
          <p>
            O pedido é recebido por um dos dois sócios — a empresa tem duas pessoas, e não
            há intermediário.
          </p>
          <p>
            O que acontece depois: confirmamos o recebimento, verificamos se conseguimos
            identificar você com segurança e respondemos. Quando o pedido for de exclusão,
            apagamos o que estiver sob nosso controle e explicamos o que precisar ser
            mantido por obrigação legal.
          </p>
          <p className="text-sm">
            <strong>[VALIDAÇÃO JURÍDICA]</strong> — a LGPD trata da indicação de um
            encarregado pelo tratamento de dados, e há regra específica da ANPD para
            agentes de tratamento de pequeno porte. Se essa indicação formal se aplica à
            Tower, e em que termos, é questão a conferir com profissional da área. O canal
            de comunicação acima existe e funciona independentemente disso.
          </p>

          <h2 id="menores">Crianças e adolescentes</h2>
          <p>
            Este site é dirigido a empresas e a profissionais, e não coleta dados de
            crianças ou adolescentes de forma intencional.
          </p>

          <h2 id="alteracoes">Alterações</h2>
          <p>
            Esta política pode mudar — principalmente se o site passar a usar outra
            ferramenta de medição ou outra finalidade. Quando isso acontecer, a mudança
            aparece aqui antes de a ferramenta entrar no ar, e a data abaixo é atualizada.
          </p>

          <p className="text-sm text-ink-3">
            Última atualização: dezembro de 2026. Veja também a{' '}
            <Link href="/politica-de-cookies/">política de cookies</Link> e os{' '}
            <Link href="/termos-de-uso/">termos de uso</Link>.
          </p>
        </div>
      </Secao>
    </>
  )
}
