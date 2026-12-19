# Relatório QA — 11-lojista-operacao

**Persona:** Seu Jorge, 55, dono de lanchonete movimentada · **Dispositivo:** tablet · **Tema:** dark/ocean
**Commit testado:** `623e25d`
**Cobertura:** foi uma reconferência curta, com gestos reais, só de R4-11, R4-13, R4-16 e R4-03. Não fiz a missão completa, como pedido.
- **Ambiente:** o `qa-stack.sh` falhou com "Failed to get the SHA-1". Subi a web com o comando alternativo do runbook e funcionou.
- **Pedido de teste:** fiz o pedido #8 como Cliente 5 (2× Batata frita, Dinheiro, entrega) na Loja Simulada 1. Para abrir a loja do lado do cliente usei a rota direta `/store/4`, simulando um link.
- **Lado da loja:** aceitei, comecei o preparo e marquei pronto.

## Achados

### [P3] O cartão do pedido ainda não diz se o preço é de cada item (R4-16 voltou)
- **Onde:** Lojista › aba Pedidos, que também abre pelo atalho "Pedidos" do Início.
- **Passos:**
  1. O cliente pede 2× Batata frita a R$ 18,00 cada.
  2. A lojista abre a aba Pedidos.
- **Esperado:** "2× Batata frita · R$ 36,00 (R$ 18,00 cada)".
- **Aconteceu:** aparece "2× Batata frita (Loja Simulada 1) · R$ 18,00", sem "cada". Parece o total das duas.
- **Causa provável:** a correção (a9e1b3b) entrou em `app/seller/index.tsx`, mas esta aba é desenhada por `app/(tabs)/index.tsx:3096-3098`, que ainda mostra só `unitPrice`.
- **Evidência:** `.qa/shots/jorge5/06-06-pedido-novo.png` mostra o cartão do pedido #8 com "2× Batata frita · R$ 18,00" e total R$ 44,00.
- **Frequência:** sempre (2 de 2: nas etapas pendente e pronto).

### [P3] "Procurando motoboy…" e o botão "Chamar motoboy" continuam juntos (R4-03 voltou)
- **Onde:** Lojista › aba Pedidos, pedido pronto com entrega.
- **Passos:**
  1. Aceite o pedido.
  2. Toque em "Começar preparo".
  3. Toque em "Marcar como pronto".
- **Esperado:** com a oferta no ar, o cartão explica que os motoboys por perto já receberam a oferta, e o botão não aparece.
- **Aconteceu:** observei o cartão em 0, 1, 3 e 6 s. Em todos aparece "Procurando motoboy…" junto com o botão "Chamar motoboy", sem o texto explicativo.
- **Causa provável:** a correção (4ceff17) entrou em `app/seller/orders.tsx` e `app/seller/index.tsx`. Esta aba usa `app/(tabs)/index.tsx:3145-3159`, que mostra o botão sempre que o pedido está pronto e não há motoboy atribuído.
- **Evidência:** `.qa/shots/jorge5/07-07-pronto-procurando.png` mostra o selo PRONTO, "Procurando motoboy…" e o botão "Chamar motoboy". `.qa/shots/jorge5/08-08-atalho-pedidos.png` mostra o mesmo cartão aberto pelo atalho do Início.
- **Frequência:** sempre.

## Reverificação de correções
- **R4-11: confirmado.**
  - Fechei a loja em Ajustes e rolei até o fim (scrollTop 1299). Ao tocar em Início, o painel abriu em 0.
  - O cartão "Loja fechada · Abrir a loja agora" fica no topo.
  - `.qa/shots/jorge5/03-03-inicio-apos-ajustes.png`
- **R4-13: confirmado.** O espaço entre título e caixa é de 8 px nos dois lugares:
  - Novo produto: NOME, CATEGORIA, PREÇO e DESCRIÇÃO.
  - Registrar venda: FORMA DE PAGAMENTO. Em VALOR DA VENDA há 12 px, porque a dica fica no meio.
  - `.qa/shots/jorge5/05-05-novo-produto.png`, `.qa/shots/jorge5/04-04-registrar-venda.png`
- **R4-16: voltou.** A correção ficou em outra tela; veja o achado acima. `.qa/shots/jorge5/06-06-pedido-novo.png`
- **R4-03: voltou.** Mesmo caso; veja o achado acima. `.qa/shots/jorge5/07-07-pronto-procurando.png`

## Prontidão Google Play
- **Pré-lançamento:** 6 telas auditadas · alvos <48dp: 0 · sem rótulo: 0 · contraste: 4 em Novo produto · crashes: 0.
  - Os 4 de contraste não são reais: são os emojis 🍔🥤🍽️🍰 do catálogo, escurecidos atrás da folha aberta.
- **Core app quality:** voltar ok (fecha a folha Registrar venda) · girar não testado · segundo plano/reabrir não testado · permissões não testado. Ficaram fora do escopo da reconferência.
- **Políticas:** não reconferidas nesta rodada (excluir conta, privacidade, dados pedidos, bens digitais, denúncia de conteúdo).

## O que funcionou bem
- O Início do lojista abre sempre no topo, com o aviso de loja fechada e o botão para abrir à vista.
- Nas folhas Novo produto e Registrar venda, os títulos têm respiro e ficaram fáceis de ler no escuro.
- O pedido chegou à loja sem recarregar. Aceitar, preparo e pronto trocam o selo na hora.

```json
{"persona":"11-lojista-operacao","completed":true,"rechecks":[{"id":"R4-11","result":"confirmado"},{"id":"R4-13","result":"confirmado"},{"id":"R4-16","result":"voltou"},{"id":"R4-03","result":"voltou"}],"findings":[{"severity":"P3","title":"Cartão do pedido mostra preço unitário sem 'cada' (R4-16 voltou: correção não chegou em app/(tabs)/index.tsx)","screen":"pedidos do lojista","area":"texto"},{"severity":"P3","title":"'Procurando motoboy…' e 'Chamar motoboy' juntos no pedido pronto (R4-03 voltou: correção não chegou em app/(tabs)/index.tsx)","screen":"pedidos do lojista","area":"fluxo"}],"play":{"screens":6,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":null,"resumeOk":null,"deleteAccount":null,"privacyPolicy":null,"digitalPurchases":[],"ugcReport":null,"dataCollected":[]}}
```