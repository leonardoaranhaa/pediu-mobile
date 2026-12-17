# Relatório QA — 05-cliente-mercado-busca

**Persona:** Lúcia, 45, faz mercado pelo app · **Dispositivo:** phone · **Tema:** light/ocean
**Cobertura:** Reconferência curta da rodada 6 na versão `41c1bd5`, só R5-04 e R4-02, com gestos reais e prints. A missão completa não foi feita, como pedido. O build web deu "Failed to get the SHA-1" na primeira vez; reiniciei o Metro com o comando alternativo e funcionou.

## Achados

Nenhum achado novo.

Uma dúvida, sem severidade: adicionei 1 kg de Banana prata com 2 kg já na sacola. A sacola somou para 3 kg sem dizer que a banana já estava lá. Pode ser de propósito, e não vi o aviso desse segundo toque.

## Reverificação de correções
- **R5-04: confirmado.** Fiz Busca › "banan" (apaguei e corrigi para "banana") › Banana prata › + até 2 kg › Adicionar. O aviso diz "2 kg de Banana prata foram para a sacola." e tem o botão "Ver sacola". · `.qa/shots/lucia05r6/03-03-apos-adicionar-2kg.png`
- **R4-02: confirmado.**
  - Como testei: sacola com 3 kg de banana › Continuar o pedido › Dinheiro › Confirmar pedido. O pedido chegou à API, a resposta se perdeu e a internet caiu na hora.
  - Sem internet: o aviso em vermelho "Sem internet para conferir se o pedido chegou à loja. Não confirme de novo: quando a conexão voltar, a gente confere sozinho. Você também pode ver em Pedidos." já estava na tela aos 1,5 s e continuou aos 4; 7,5 e 15 s. O botão fica em "Conferindo pedido...".
  - Com a internet de volta: em até 3 s abriu sozinho "Pedido confirmado", pedido #7, R$ 24,70 (`/order/success?orderId=7`).
  - No banco local só entrou 1 pedido novo (#7), sem duplicado.
  - Prints: `.qa/shots/lucia05r6/06-06-offline-1500ms.png`, `.qa/shots/lucia05r6/09-06-offline-15000ms.png`, `.qa/shots/lucia05r6/10-07-internet-voltou.png`
  - O filtro de texto do meu script não pegou o aviso; ele foi conferido nos prints.

## Prontidão Google Play
- **Pré-lançamento:** 6 telas auditadas (início, busca, produto, sacola, checkout, pedido confirmado) · alvos menores que 48 dp: 0 · sem rótulo: 0 · contraste: 0 · crashes: 0.
  - Avisos no console: um 401 de `getMe` antes do login (esperado), um `slow-open` de 14 s na primeira abertura com o Metro ainda compilando, e `ERR_INTERNET_DISCONNECTED` durante o teste sem internet (esperado).
- **Core app quality:** voltar, girar e segundo plano não foram testados nesta reconferência. A sacola continuou guardada depois de fechar e reabrir o app.
- **Políticas:** fora do escopo desta reconferência.

## O que funcionou bem
- O aviso de item por quilo agora fala em kg, igual à página do produto, à sacola e ao fechamento.
- Quando a conexão cai depois de confirmar, o aviso aparece logo, diz para não confirmar de novo, e o pedido abre sozinho quando a internet volta, sem duplicar.

```json
{"persona":"05-cliente-mercado-busca","completed":true,"rechecks":[{"id":"R5-04","result":"confirmado"},{"id":"R4-02","result":"confirmado"}],"findings":[],"play":{"screens":6,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":null,"rotateOk":null,"resumeOk":true,"deleteAccount":null,"privacyPolicy":null,"digitalPurchases":[],"ugcReport":null,"dataCollected":[]}}
```

`git rev-parse --short HEAD` → `41c1bd5`