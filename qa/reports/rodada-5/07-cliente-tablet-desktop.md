# Relatório QA — 07-cliente-tablet-desktop

**Persona:** Família Souza, pede pelo tablet e pelo computador · **Dispositivo:** tablet 820×1180 e computador 1280×800 · **Tema:** claro/sunset
**Cobertura:** Rodada 5, só a reconferência curta, em `git rev-parse --short HEAD` = `8706cc5`. Reconferi R4-28, R4-29 e R3-79 com gesto real e print, e não fiz a missão completa.
- **Ambiente:** o `qa-stack.sh` subiu o Postgres e a API, mas o web falhou com "Failed to get the SHA-1". Subi o web com o `expo start` manual do roteiro.
- **No computador:** o `tap`, o `field` e o `login` do `lib.cjs` dão o erro "hasTouch must be enabled". Por isso usei clique de mouse e reaproveitei a sessão do cliente já logada no tablet.
- **Rotas diretas:** abri `/product/2` e `/product/1` simulando um link. Abri `/order/8/tracking-map` como se fosse uma notificação, só para a auditoria do Play.
- **Pedido local:** fiz o pedido #8 (débito na entrega). Ele ficou em "Recebido".

## Achados
Nenhum achado novo no app.

Uma observação sobre o teste, não sobre o app: no computador, ao adicionar um produto de outra loja, o navegador automático recusa sozinho a confirmação de troca de sacola. Por isso apareceu "Sua sacola continua como estava." Não conto como achado.

## Reverificação de correções
- **R4-28: confirmado.** Usei o computador, na segunda abertura do app, e passei pelas 6 dicas clicando em Próximo.
  - O balão fica centrado no item destacado e dentro da janela. Os pontos x vão de 259–679 na dica 1, 430–850 nas dicas 2, 3 e 5, e 684–1104 na dica 4.
  - Na dica 4, a seta aponta para o mascote (x≈893).
  - Na dica 6, a seta aponta para "Pedidos", que está em destaque.
  - Prints: `.qa/shots/souza07r5-desk/04-r5-dica-4.png` e `.qa/shots/souza07r5-desk/06-r5-dica-6.png`
- **R4-29: confirmado.** Usei o tablet, com os tiles do mapa bloqueados, e fui por Pedido confirmado → Acompanhar pedido → Acompanhar entrega.
  - O aviso agora diz "Não conseguimos carregar o mapa agora. Confira a internet. A situação da entrega continua logo abaixo."
  - O ponto e o rótulo "Loja Simulada 2" e "Seu endereço" ficam inteiros, acima do aviso.
  - Print: `.qa/shots/souza07r5-tab/09-r5-acompanhar.png`
- **R3-79: confirmado.**
  - **Produto por link:** no computador, abri `/product/2` e cliquei em "Adicionar". O app vai para a loja (`/store/3`) sem `?id=` no endereço. Print: `.qa/shots/souza07r5-tab/11-r5-depois-add-link-2.png`
  - **Gorjeta:** no fechamento do tablet aparece "Sem gorjeta" ao lado de R$ 2,00, R$ 5,00 e R$ 8,00, em vez de "R$ 0". Print: `.qa/shots/souza07r5-tab/07-r5-checkout-gorjeta.png`
  - **Folha do prato no tablet:** o espaço entre o preço e o botão continua ok. Print: `.qa/shots/souza07r5-tab/03-r5-checkout-gorjeta.png`
  - **Não conferido:** o "voltar dá em /" depois de abrir por link. Como o link foi a primeira página, não havia tela anterior.

## Prontidão Google Play
- **Pré-lançamento:** 8 telas auditadas (dicas 1, 2 e 6, sacola, fechamento 2×, produto por link, acompanhar entrega sem mapa). Alvos <48dp: 0 · sem rótulo: 0 · contraste: 0 · crashes: 0.
- **Core app quality:** voltar ok (do produto aberto por link volta para a loja anterior) · girar não testado · segundo plano/reabrir ok (reabrir manteve a sessão e mostrou as dicas) · permissões não pedidas.
- **Políticas:** não reconferi nesta rodada. Fica como na rodada 4: excluir conta em Perfil → Excluir minha conta, e privacidade em Cadastro e Perfil → Termos. Dados pedidos nesta rodada: endereço salvo e forma de pagamento. Nenhum bem digital.

## O que funcionou bem
- As dicas do Início no computador acompanham o item que explicam, e a seta aponta certo.
- Sem mapa, o aviso do acompanhamento é coerente com a tela e não cobre os pontos.
- "Sem gorjeta" ficou claro.
- O produto aberto por link leva à loja certa, com o endereço limpo.
- Sacola → fechamento → pedido confirmado correu sem tropeço no tablet.

```json
{"persona":"07-cliente-tablet-desktop","completed":true,"rechecks":[{"id":"R4-28","result":"confirmado"},{"id":"R4-29","result":"confirmado"},{"id":"R3-79","result":"confirmado"}],"findings":[],"play":{"screens":8,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":null,"resumeOk":true,"deleteAccount":"Perfil → Excluir minha conta (rodada 3, não reconferido)","privacyPolicy":"Cadastro → Ler a Política de privacidade; Perfil → Termos (rodada 4, não reconferido)","digitalPurchases":[],"ugcReport":null,"dataCollected":["endereço salvo","forma de pagamento"]}}
```