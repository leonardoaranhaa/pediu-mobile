# Relatório QA — 07-cliente-tablet-desktop

**Persona:** Família Souza, pede pelo tablet e pelo computador · **Dispositivo:** tablet 820×1180 e desktop 1280×800 · **Tema:** light/sunset
**Cobertura:**
- **No computador:** apresentação, cadastro de conta pela tela (`souza07r4@example.test`), dicas da home, endereço pelo topo com troca de CEP, folha do prato com Esc, produto aberto por link e Perfil.
- **No tablet:** login, folha do prato com sacola de outra loja (troca e desfazer), loja, produto com opções (errei de propósito sem escolher o ponto), sacola, fechamento em dinheiro com troco de R$ 150, pedido #8 (R$ 129,80) confirmado, Meus pedidos, Acompanhar pedido, Acompanhar entrega com mapa e sem mapa, e voltar.
- **Ambiente:** `qa-stack.sh` estourou o tempo; subi API e web à mão com o comando de contorno.
- **Simulações:** CEP e geocodificação simulados no navegador do teste (`.qa/07-cliente-tablet-desktop/mock.cjs`). Os tiles do mapa carregaram de verdade.
- **Rotas diretas:** `/product/2` e `/product/1`, simulando um link.
- **Não fiz:**
  - a jornada de compra completa no computador (fiz só as telas acima);
  - o tour no tablet, que não reapareceu;
  - o R4-08 e o R4-09, porque só valem abaixo de 300 px e não se aplicam a tablet/computador.

## Achados

### [P3] No computador, a seta das dicas da home aponta para o lugar errado
- **Onde:** Início, tour "Dica N de 6", desktop 1280×800
- **Passos:** 1. Abrir o app no computador pela segunda vez. 2. Ir tocando em Próximo nas dicas.
- **Esperado:** o balão (ou ao menos a seta) junto do alvo destacado.
- **Aconteceu:** o balão fica sempre colado na borda esquerda da janela (x=16–436), fora da coluna, e a seta fica sempre em x≈405.
  - Na dica 4 o mascote em destaque está em x≈893, mas a seta aponta para a busca.
  - Na dica 6, "Pedidos" está em destaque, mas a seta aponta para "Início".
- **Evidência:** `.qa/shots/souza07r4-desk/12-dica-4.png` (seta embaixo da busca, mascote destacado à direita) e `.qa/shots/souza07r4-desk/14-dica-6.png` (seta sobre Início, Pedidos destacado)
- **Frequência:** sempre (6 de 6 dicas, 1 tour)

### [P3] "1 item de Loja Simulada 5 saíram da sacola"
- **Onde:** Sacola, cartão "Você trocou a sacola"
- **Passos:** 1. Ter 1 item da Loja 5 na sacola. 2. Adicionar, pela folha da home, um prato da Loja 2 e aceitar "Trocar a sacola?". 3. Abrir a sacola.
- **Esperado:** "1 item de Loja Simulada 5 saiu da sacola."
- **Aconteceu:** o verbo fica no plural com 1 item.
- **Evidência:** `.qa/shots/souza07r4-tab/08-loja-tablet.png`
- **Frequência:** sempre (2 de 2)

### [P3] Mapa da entrega sem tiles: o aviso cobre o ponto da loja e fala de endereços que não estão na tela
- **Onde:** Pedidos → Acompanhar pedido → Acompanhar entrega (`/order/8/tracking-map`), tablet
- **Passos:** 1. Abrir o mapa da entrega sem conseguir carregar o mapa (simulei bloqueando os tiles).
- **Esperado:** o aviso não esconde os pontos e o texto bate com a tela.
- **Aconteceu:**
  - O aviso "Não conseguimos carregar o mapa agora. Confira a internet. Os endereços continuam escritos na tela." fica por cima do rótulo e do ponto "Loja Simulada 2".
  - Esta tela não mostra endereço escrito; ele só aparece em "Acompanhar pedido".
  - O "salvar" do R3-64 sumiu.
- **Evidência:** `.qa/shots/souza07r4-tab/28-mapa-sem-tiles.png`
- **Frequência:** sempre (com o mapa falhando)

**Incerto, uma vez:** no tablet, depois de trocar a sacola e tocar em "Manter a sacola nova", a sacola voltou a ter só o refrigerante da Loja 5, e "Continuar escolhendo" abriu a Loja 5. Na repetição, com o mesmo gesto, "Manter" funcionou certo e a sacola ficou com a Loja 2 (`.qa/shots/souza07r4-tab/12-apos-manter.png`). Posso ter tocado em "Desfazer" sem querer, então não conto como achado.

## Reverificação de correções
- **R3-74:** confirmado. No computador a apresentação usa a coluna de 600 px (x=340–940), com as fotos visíveis e os balões junto do mascote · `.qa/shots/souza07r4-desk/01-abertura-1.png`, `.qa/shots/souza07r4-desk/03-abertura-3.png`
- **R3-75:** confirmado. O aviso "2 × X-Burguer… foram para a sacola" fica centralizado na coluna (x=150–670) no tablet · `.qa/shots/souza07r4-tab/18-toast-loja.png`
- **R3-76:** confirmado. "Seu endereço" e "Loja Simulada 2" aparecem inteiros no mapa · `.qa/shots/souza07r4-tab/27-mapa-entrega.png`
- **R3-77:** confirmado. Os círculos do fundo ficam nos cantos da janela, sem corte reto · `.qa/shots/souza07r4-desk/07-cadastro-enter-email.png`
- **R3-78:** confirmado. Enter no Nome leva ao E-mail, e Enter no E-mail leva ao Telefone · `.qa/shots/souza07r4-desk/07-cadastro-enter-email.png`
- **R3-79:** parcial.
  - Corrigido: a folha do prato tem 38 px entre o preço e o botão.
  - Voltou: ao adicionar um produto aberto por link, o app vai ao Início com `/?id=2` e `/?id=1` sobrando (2 de 2).
  - Fora da correção registrada: "R$ 0" na gorjeta continua.
  - `.qa/shots/souza07r4-desk/25-depois-add-link.png`, `.qa/shots/souza07r4-tab/21-checkout-meio.png`
- **R3-41:** confirmado. A conferência do fechamento mostra "2 × X-Burguer da Loja Simulada 2 (Ao ponto, Bacon)" · `.qa/shots/souza07r4-tab/20-checkout-topo.png`
- **R3-44:** confirmado. Selo "Pedido recebido" e primeira etapa "Recebido" · `.qa/shots/souza07r4-tab/25-meus-pedidos.png`
- **R3-64:** confirmado. O aviso de mapa da cliente não fala mais em "salvar" (ressalva no achado acima) · `.qa/shots/souza07r4-tab/28-mapa-sem-tiles.png`
- **R4-01:** confirmado. A folha da home pergunta "Trocar a sacola?" com a explicação; aceitar troca a sacola e oferece "Desfazer" · `.qa/shots/souza07r4-tab/08-loja-tablet.png`
- **R4-04:** confirmado. "Código para o motoboy: 6996" no topo do mapa da entrega · `.qa/shots/souza07r4-tab/27-mapa-entrega.png`
- **R4-10:** confirmado. Em Dinheiro, a barra diz "Recebido" e o leitor lê "Etapa 1 de 6: Pedido recebido" · `.qa/shots/souza07r4-tab/25-meus-pedidos.png`
- **R4-17:** confirmado. Trocar o CEP de 01310100 para 01302000 trocou Av. Paulista/Bela Vista por Rua Augusta/Consolação · `.qa/shots/souza07r4-desk/17-troca-cep.png`

Não se aplicam a tablet/computador: R4-08 e R4-09 (largura abaixo de 300 px).

## Prontidão Google Play
- **Pré-lançamento:**
  - 16 telas auditadas (6 no computador, 10 no tablet).
  - Problemas encontrados: 0 alvos menores que 48 dp, 0 sem rótulo, 0 de contraste, 0 crashes, 0 respostas 5xx.
  - No console, só o 401 de `getMe` para visitante, que é esperado.
  - O `slow-open` de 20 s foi só na primeira abertura, com o bundle frio.
- **Core app quality:**
  - Voltar: ok (mapa → acompanhar → pedidos → início).
  - Girar: não testado nesta rodada.
  - Segundo plano/reabrir: ok (o rascunho do endereço com CEP voltou, e a sacola sobreviveu à reabertura).
  - Permissões: ok (nenhuma foi pedida).
- **Políticas:**
  - Excluir conta e privacidade: no Perfil, como na rodada 3 (não reaberto).
  - Termos e Política de privacidade: no cadastro.
  - Dados pedidos: nome, e-mail, telefone (opcional), senha, endereço com destinatário e ponto no mapa, troco.
  - Bens digitais: nenhum.
  - Denúncia de conteúdo: não revisitada.

## O que funcionou bem
- A apresentação e as telas do cliente ficam bem no computador, na coluna central.
- O Enter no cadastro avança de campo em campo.
- A troca de sacola explica o motivo antes e deixa desfazer depois.
- As opções do lanche aparecem na sacola, no fechamento e no acompanhamento, e o troco também.
- O código para o motoboy fica no topo do mapa, e os nomes dos pontos aparecem inteiros.
- O mapa carregou de verdade nesta rodada.

```json
{"persona":"07-cliente-tablet-desktop","completed":true,"rechecks":[{"id":"R3-74","result":"confirmado"},{"id":"R3-75","result":"confirmado"},{"id":"R3-76","result":"confirmado"},{"id":"R3-77","result":"confirmado"},{"id":"R3-78","result":"confirmado"},{"id":"R3-79","result":"parcial"},{"id":"R3-41","result":"confirmado"},{"id":"R3-44","result":"confirmado"},{"id":"R3-64","result":"confirmado"},{"id":"R4-01","result":"confirmado"},{"id":"R4-04","result":"confirmado"},{"id":"R4-10","result":"confirmado"},{"id":"R4-17","result":"confirmado"}],"findings":[{"severity":"P3","title":"Seta das dicas da home aponta para o lugar errado no computador","screen":"início (tour)","area":"layout"},{"severity":"P3","title":"'1 item ... saíram da sacola' (concordância)","screen":"sacola","area":"texto"},{"severity":"P3","title":"Aviso de mapa sem tiles cobre o ponto da loja e cita endereços que não estão na tela","screen":"acompanhar entrega","area":"texto"},{"severity":"P3","title":"'?id=' sobrando no endereço ao adicionar produto aberto por link (R3-79)","screen":"produto (link)","area":"fluxo"}],"play":{"screens":16,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":null,"resumeOk":true,"deleteAccount":"Perfil → Excluir minha conta (rodada 3)","privacyPolicy":"Cadastro → Ler a Política de privacidade; Perfil → Termos","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","telefone (opcional)","senha","endereço com destinatário e ponto no mapa","troco"]}}
```

`git rev-parse --short HEAD`: 64f60a8