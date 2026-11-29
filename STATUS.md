# Pediu · Status do projeto

Atualizado em 28/11/2026.

## Desafio 90 dias

- Início: 02/11/2026. Fim: 31/01/2027.
- Cada semana tem uma entrega fechada. Fechada quer dizer que funciona e tem print ou vídeo curto.
- Se uma semana terminar sem entrega, é sinal de alerta, não fracasso. A semana seguinte fica com metade do escopo.
- Este arquivo é atualizado a cada entrega.
- Fase atual: polimento e validação, não construção. O Pediu é um app próprio e independente. Apps de delivery consolidados (como o 99Food) servem só como referência visual e de estrutura para polir as telas que já existem.

## Feito (até a versão 12 do app)

- App Android, versão 12 (APK de 01/11/2026). Servidor no ar em https://pediu-mobile.onrender.com.
- Cadastro e login com e-mail e senha. Cada conta escolhe um papel: cliente, lojista ou motoboy. Existe também a conta master (administração).
- Cliente: vê lojas sem login, abre o cardápio, monta o carrinho, faz o checkout e acompanha o pedido.
- Pagamento: PIX pelo Mercado Pago (conta de produção), dinheiro com troco e cartão na entrega.
- Lojista: painel com pedidos, aceite com contagem, cardápio, arquivar produto, horário, pausa, venda e fiado.
- Motoboy: cadastro com documentos, ficar online, oferta de entrega, código de entrega e ganhos.
- Conta master: painel com usuários, lojas, pedidos, pagamentos, suporte e auditoria.
- Assistente com IA (OpenAI) para os quatro perfis. Ações com dinheiro pedem confirmação.
- Auditoria da beta com 48 correções (ver docs/beta-audit.md).
- Testes automáticos cobrem mercado, fast food, estoque, tamanho, PIX pendente escondido da loja e o código de entrega. Isso não é um PIX pago de verdade em produção. Na base de produção havia 4 pedidos: 2 entregues em dinheiro, 1 PIX real cancelado e nenhum PIX pago.
- O item Entregadores está no código do painel (ainda não está no APK v12 instalado). O motoboy em análise vê a situação e pode atualizar. A aprovação continua manual.

## Em andamento

- Semana 2, reduzida para deixar uma loja real pronta. A loja "Cê decide" já existe, com o produto Lasanha, mas o ponto no mapa está errado (caiu no meio do Brasil). O lote 1 corrige o mapa, o aviso de loja em análise, a saída da conta, a foto do produto, a lentidão de entrar e a página da loja (cabeçalho e lista de produtos). Isso já está no preview 16.

## Preview 16: no ar desde 28/11/2026

O PR #14 entrou no `main`. Ele traz a primeira impressão nova e as correções do diagnóstico de QA:

- Abertura: splash vermelho, onboarding ilustrado com passo de localização, mascote mais vivo e tour guiado na home.
- Cupons com limite de uso e por cliente. O cupom do Clube só vale para quem o resgatou.
- Adicionais com mínimo e máximo, sem nada pré-marcado.
- A busca da home filtra o que foi digitado.
- Os erros chegam com mensagem clara.
- Editar um produto não quebra mais a sacola de quem já tinha o item.

**O que foi publicado em 28/11:**

1. A migration `0011` foi aplicada no Supabase de produção (veja "Migration nova em produção" em `docs/HOSPEDAGEM.md`).
2. O PR #14 entrou no `main`. A Render passou a publicar o `main`; antes publicava uma branch antiga. O servidor novo está no ar.
3. O APK de preview foi gerado pelo EAS no projeto `@leonardoaranhaas-organization/pediu-mobile`. O número do build é 16: o projeto EAS é novo e a contagem recomeçou nele.

**Push no Android:** a chave de conta de serviço do Firebase (FCM V1) foi enviada às credenciais do EAS em 29/11. Um push de teste para o aparelho da conta de administrador voltou com recibo `ok` do FCM. Não precisou gerar outro APK. O passo a passo está em `docs/HOSPEDAGEM.md`.

**Roteiro de teste no celular (cerca de 10 minutos):**

- [ ] Instalar o APK. Se o celular tiver o v12 ou outro APK anterior ao build 14, desinstale antes: a assinatura mudou com o projeto EAS novo. Por cima dos builds 14 ou 15, instala normal. Ver o splash vermelho, as 4 histórias do onboarding e o passo "Onde você quer receber?".
- [ ] Permitir a localização e conferir se o endereço aparece na home.
- [ ] Fazer o tour da home até "Vamos pedir!". O escurecimento deve cobrir até a barra de navegação do Android.
- [ ] Com o TalkBack ligado, o onboarding deve ler só o título e o texto de cada tela.
- [ ] Num produto com adicionais: a escolha obrigatória começa vazia e os adicionais param no máximo.
- [ ] Usar um cupom de uso único: a segunda vez é recusada, e cancelar o pedido devolve o uso.
- [ ] Como lojista, editar um produto que já está numa sacola. O pedido dessa sacola deve fechar normalmente.
- [ ] Em Ajuda, tocar em "Ver o tour do app de novo".

## Plano de monetização (adotado em 29/11/2026)

Documento completo: `docs/MONETIZACAO.md`. Em resumo:

- **Lojista:** grátis até 31/01/2027 (ou 90 dias da ativação). Depois, 7% sobre os produtos a partir do 31º pedido do mês, com teto de R$ 199/mês. Vale para PIX, cartão e dinheiro.
- **Cliente:** paga só a entrega. Sem taxa de serviço no lançamento.
- **Motoboy:** fica com 100% da entrega e da gorjeta. Piso de R$ 8 até 4 km nas cidades pequenas.
- **Anúncios com IA:** planos de R$ 19,90 e R$ 39,90, vendidos fora do app Android.

**Onde o código está hoje (29/11/2026):**

| Item do plano | Situação no código | Prazo |
|---|---|---|
| Trocar o `gpt-5-mini` pelo `gpt-6.1-terra` | Código pronto e testado contra a API (padrão novo; o assistente usa `reasoning_effort: none`). Falta publicar e trocar a configuração de produção, que ainda diz `gpt-5-mini` | **Até 10/12/2026** |
| Assistente com no máximo 600 tokens de saída | Feito para o `gpt-6.1-terra`. Modelos com raciocínio (como o `gpt-5-mini`) mantêm 2.000, senão respondem vazio | Semana 1 |
| Gravar o uso de IA (`ai_usage`), limites diários e alerta de custo | Gravação feita: tabela `pediu_ai_usage` (migration 0012) com tokens e custo de cada chamada. Faltam os limites diários e o alerta | Semana 1–2 |
| Imagem em `gpt-image-2.6`; conferir voz (`whisper-1` desliga em 26/02/2027) | Produção usa `gpt-image-2` e `whisper-1` | Semana 2–3 |
| Split do Mercado Pago (OAuth por loja, `marketplace_fee`) | Não existe: o PIX cai na conta do Pediu | Dezembro |
| Comissão de 7%, franquia de 30, teto de R$ 199, cobrança semanal e pausa | Há um motor genérico de regras de comissão, hoje sem regra cadastrada (0%). Faltam franquia, teto, cobrança de pedidos pagos na entrega e pausa | Janeiro |
| Tirar do app Android a compra de créditos de IA | O app ainda vende créditos por PIX em `app/seller/ads.tsx` (0 compras em produção até hoje) | Antes da Play Store |
| Piso de entrega por cidade e fator 1,3 sobre a linha reta | Não existe: a loja define a taxa | Fevereiro |
| Abrir ME (não MEI) | Fora do código | Janeiro de 2027 |

## Bloqueios

1. O APK instalado ainda é o v12 até alguém instalar o preview 16. O atalho Entregadores, o mapa com CEP e o restante do lote 1 já estão no preview 16.
2. A loja real "Cê decide" precisa ser marcada de novo em Ajustes, com CEP, número e o pino na porta. Este passe não altera o banco de produção.
3. A Semana 1 (02 a 08/11) fechou sem o pedido real pago no PIX. Nenhum PIX de produção foi pago.
4. O dinheiro do PIX cai na conta Mercado Pago do Pediu. O repasse para a loja ainda não é automático. Na beta, ele vai ser feito à mão. Este passe não cria repasse automático.
5. Faltam testes em celular de verdade: navegação por gestos e letra grande.
6. Pequenos: frases em inglês nas telas de administração.

## Próxima entrega: Semana 1 (02/11 a 08/11/2026)

**Configuração real e primeiro pedido real.** Os testes automáticos cobrem o caminho. O PIX pago de produção ainda não aconteceu.

Escopo fechado (escopo aprovado pelo Leonardo em 03/11/2026):

1. Configurar 1 loja REAL: endereço, horário, chave PIX e pelo menos 3 produtos com foto e preço.
2. Aprovar 1 entregador REAL pelo app. O item "Entregadores" já está no código do painel. Falta a versão nova do app no celular.
3. Fazer 1 pedido real com PIX pago, de ponta a ponta, usando a loja e o entregador reais:
   cliente pede → paga PIX → loja aceita → loja marca pronto → entregador aceita → entrega com o código → pedido "Entregue".

Critérios de pronto (todos precisam estar ok):

- [ ] Loja real aberta no app, com endereço, horário, chave PIX e 3 produtos ou mais com foto e preço.
- [ ] Entregador real aprovado pelo Painel do Pediu.
- [ ] O pedido real aparece como "Entregue" e o pagamento como "pago" no Painel do Pediu.
- [ ] Prints das telas principais: loja, carrinho, PIX pago, pedido na loja, entrega no entregador, "Entregue".
- [ ] Vídeo curto (até 1 minuto) mostrando o pedido sendo feito.
- [ ] Lista dos bugs vistos no caminho, anotada aqui.

Fora do escopo desta semana: painel no computador, repasse automático, novas telas.

## Plano semanal (semanas 2 a 12)

O núcleo (login, lista de lojas, cardápio, carrinho, checkout com PIX, painel do lojista e do entregador) já existe e foi testado. Por isso as semanas 2 a 4 não refazem esse trabalho. Elas corrigem o que o pedido real da Semana 1 mostrar e preparam a primeira loja de verdade.

| Semana | Datas | Entrega fechada |
| --- | --- | --- |
| 1 | 02/11 a 08/11 | Fechou sem o pedido real pago no PIX. |
| 2 | 09/11 a 15/11 | Reduzida para uma loja real pronta. A "Cê decide" existe, com Lasanha, mas o mapa está errado. |
| 3 | 16/11 a 22/11 | Primeira loja real de Bauru cadastrada, com cardápio completo e aberta no app. |
| 4 | 23/11 a 29/11 | Repasse da loja: relatório semanal no Painel do Pediu com quanto cada loja vendeu, a comissão e quanto repassar. Primeiro repasse feito à mão. |
| 5 | 30/11 a 06/12 | Termos de uso, política de privacidade e tela de ajuda revisados. Textos em inglês removidos do admin. Splash nova. |
| 6 | 07/12 a 13/12 | Polimento visual das telas existentes com base nas referências do Leonardo (cores, tom, cards) e link do cardápio da loja para mandar no WhatsApp. |
| 7 | 14/12 a 20/12 | Segunda e terceira lojas reais cadastradas. 2 motoboys aprovados. |
| 8 | 21/12 a 27/12 | Primeiro cliente real (não da família) faz um pedido pago. |
| 9 | 28/12 a 03/01 | Beta aberta para amigos e família: 5 pessoas com o app instalado. Formulário de opinião. |
| 10 | 04/01 a 10/01 | Divulgação local em Bauru (Instagram e grupos). Meta: 5 usuários ativos (pelo menos 1 pedido cada). |
| 11 | 11/01 a 17/01 | Correções das opiniões da beta. Nova versão. |
| 12 | 18/01 a 31/01 | Fechamento: números da beta (pedidos, lojas, usuários), lista do que falta e decisão do próximo passo. |

## Extras opcionais (fora do núcleo)

- Ver no painel do lojista os pedidos que a loja recebe por outros apps (por exemplo, pela API 99Food Open Platform). É periférico e só entra se sobrar tempo depois da beta.

## Histórico de entregas

| Semana | Resultado | Observação |
| --- | --- | --- |
| 1 | Fechada sem o pedido | Não houve PIX pago de verdade. |
| 2 | Em andamento | Escopo pela metade: uma loja real pronta. A "Cê decide" ainda precisa do pino certo. |
