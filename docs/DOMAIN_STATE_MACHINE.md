# Pediu — Máquinas de estado

## Pedido
`Pendente -> Aceito -> Preparando -> Pronto -> A caminho -> Entregue`

Cancelamento permitido antes de `Entregue`, sujeito às regras do estabelecimento/pagamento.

Nenhuma transição deve ser aceita apenas porque o app enviou o próximo status. O backend deve validar estado atual, ator autorizado e transição permitida.

## Pagamento
`pending -> authorized -> paid`

Falhas/cancelamentos/refundos são estados próprios e devem ser reconciliados por webhook quando o provedor suportar.

## Rastreamento
Um pedido em `A caminho` pode possuir:
- entregador atribuído;
- último ponto GPS;
- timestamp da posição;
- eventos de saída, chegada e conclusão.

A ausência temporária de GPS não deve apagar o último estado conhecido.

## Motoboy (atribuição da entrega)
`assigned` (aceitou a oferta) `-> arrived` ("Cheguei na loja") `-> in_transit` ("Pedido retirado", o pedido vira `A caminho`) `-> delivered`

- "Cheguei na loja" grava o evento `Motoboy na loja` em `pediu_delivery_events`; a hora desse evento é a chegada que a loja e o cliente veem.
- Repetir "Cheguei na loja" ou "Pedido retirado" (toque duplo, rede ruim) devolve o que já está gravado em vez de erro.
- A lista de pedidos da loja e o acompanhamento do cliente recebem `courierStage` (`server/domain/courier-stage.ts`): `waiting` (ninguém chamado), `searching` (oferta no ar), `to_store`, `at_store`, `to_customer`, `delivered`. Com motoboy atribuído, a loja não vê mais "Chamar motoboy".

## Idempotência
Criação de pedido, criação de pagamento e processamento de webhook devem aceitar uma chave idempotente. Repetições não podem criar cobrança ou pedido duplicado.
