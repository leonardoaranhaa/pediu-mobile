# Relatório QA — 15-ponta-a-ponta

**Persona:** Ensaio geral: cliente, lojista e motoboy ao mesmo tempo · **Dispositivo:** phone (390×844) · **Tema:** dark/ocean
**Cobertura:** Missão completa. Três janelas ficaram abertas ao mesmo tempo: a cliente Rita (conta nova, `rita15r3b@example.test`), a lojista da Loja Simulada 4 (`sim-536713-m3`) e o Motoboy 3 (`sim-536713-c2`). Em cada etapa medi, sem recarregar, quanto as outras duas telas demoravam para atualizar. Pedidos:
- **#9, com cupom do Clube:** X-Burguer (Ao ponto, Bacon) + refrigerante, dinheiro com troco para R$ 50. Foi do carrinho à avaliação.
- **#13, sem cupom:** pizza, débito na entrega, gorjeta R$ 2. Foi do carrinho à avaliação.
- **#10 e #11:** a cliente cancelou em Meus pedidos.
- **#12:** a loja recusou, motivo "Cozinha cheia agora".

Na primeira tentativa (pedido #18, base anterior), fiz o fluxo até o motoboy chegar na loja. Aí o contêiner reiniciou e o banco foi semeado de novo. Refiz tudo na base nova; os prints da primeira tentativa (`.qa/shots/rita15r3/`, `loja-m3-15r3/`, `moto-c2-15r3/`) continuam valendo como evidência.

**Preparação fora da interface** (o mesmo que a persona 04 fez):
- conta da cliente e endereço criados pela API (`auth.signup`, `addresses.create`);
- 120 pontos do Clube gravados direto no banco, com lançamento `qa_seed`. O cupom em si foi resgatado na tela do Clube.

**Rede:** o sandbox bloqueia CEP, geocodificação e as imagens do mapa. Isso foi simulado no navegador do teste com `.qa/09-cliente-conta-privacidade/mock.cjs`, e as imagens do mapa voltam vazias. Por isso o mapa do motoboy mostra o aviso de falha.

**Rota direta:** usei só uma, `/order/track?orderId=13`, simulando o toque em "Abrir" da notificação.

**Não verifiquei:** excluir conta e política de privacidade (outras personas cobrem), R1-03, R1-50, R2-84 e R3-09 a R3-12.

## Achados

### [P1] O motoboy não sabe quanto cobrar na entrega (dinheiro ou cartão)
- **Onde:** central do motoboy, oferta e Corrida ("NA PORTA DO CLIENTE")
- **Passos:** 1. A cliente faz um pedido em dinheiro com troco para R$ 50 (#9, total R$ 34,90) ou no débito na entrega (#13, total R$ 58,00). 2. A loja prepara e chama o motoboy. 3. O motoboy aceita, retira e chega na porta.
- **Esperado:** o valor a cobrar aparece na oferta e na porta do cliente. Exemplos: "Cobrar R$ 34,90 · troco de R$ 15,10" e "Passe R$ 58,00 na maquininha".
- **Aconteceu:**
  - A oferta diz só "Dinheiro na entrega" ou "Débito na entrega · maquininha".
  - Na porta: "2. Receba o dinheiro (troco para R$ 50,00) e marque abaixo" ou "2. Passe o cartão na maquininha".
  - Em nenhum lugar aparece o total do pedido nem o troco a devolver. Só a cliente e a loja veem o valor, então os três não têm os mesmos números. O contorno é perguntar à cliente.
- **Evidência:** `.qa/shots/moto-c2-15r3b/03-apos-retirada.png` (dinheiro: "troco para R$ 50,00", sem o total), `.qa/shots/moto-c2-15r3b/09-porta-C.png` (cartão sem valor), `.qa/shots/moto-c2-15r3b/02-oferta.png`
- **Frequência:** sempre (2 de 2 pedidos com pagamento na entrega)

### [P2] Na aba Pedidos do lojista, o cartão mostra um total que não fecha com os itens: falta a linha do cupom, da entrega e da gorjeta (R2-65 parcial)
- **Onde:** lojista › aba Pedidos (cartão do pedido em andamento e encerrado)
- **Passos:** 1. A cliente compra com o cupom CLUBE-… (−R$ 5). 2. A lojista abre a aba Pedidos.
- **Esperado:** como no acompanhamento da cliente: itens, entrega, gorjeta, "Cupom CLUBE-…: − R$ 5,00" e total.
- **Aconteceu:**
  - **#9:** itens R$ 26,90 + R$ 6,00 = R$ 32,90, mas o total é R$ 34,90, sem dizer de onde vem a diferença (+R$ 7 de entrega e −R$ 5 de cupom).
  - **#13:** item de R$ 49,00 e total de R$ 58,00 (entrega e gorjeta não aparecem).
  - A linha do cupom só existe em `/seller/orders`. O cartão de `app/(tabs)/index.tsx` (perto da linha 2955) não usa `orderDiscountLine` nem mostra a gorjeta.
  - **Incerto:** em Vendas, o pedido #9 aparece como "R$ 27,90 da loja", ou seja, o desconto do cupom do **Clube** sai da parte da loja. Se não for de propósito, é dinheiro.
- **Evidência:** `.qa/shots/loja-m3-15r3/04-pedido-chegou.png`, `.qa/shots/loja-m3-15r3b/12-pedido-C.png`, `.qa/shots/loja-m3-15r3b/14-vendas.png`
- **Frequência:** sempre

### [P2] O acompanhamento diz "Método: Dinheiro" para quem paga no cartão na entrega
- **Onde:** /order/track, bloco de pagamento
- **Passos:** 1. Pedir com "Débito na entrega" (ou "Crédito na entrega"). 2. Abrir Acompanhar pedido e rolar até o fim.
- **Esperado:** "Método: Cartão de débito".
- **Aconteceu:**
  - Em cima aparece "Pagamento: Débito na entrega". Embaixo, "Pagamento: confirmado" e "Método: Dinheiro".
  - O servidor manda `card_debit`/`card_credit`, mas `app/order/track.tsx:324` só reconhece `"card"` e trata o resto como dinheiro.
  - Há também dois rótulos "Pagamento:" com sentidos diferentes.
- **Evidência:** `.qa/shots/rita15r3b/19-acompanhar-13-metodo-dinheiro.png`
- **Frequência:** sempre

### [P2] A cliente não recebe aviso quando o pedido sai para entrega
- **Onde:** Notificações da cliente
- **Passos:** 1. Levar um pedido até "A caminho" (o motoboy toca em "Pedido retirado"). 2. Abrir o sino.
- **Esperado:** um aviso "Seu pedido saiu para entrega", que é o mais esperado.
- **Aconteceu:** nos pedidos #9 e #13 chegaram avisos de Aceito, Preparando, Pronto e Entregue (e o da recusa do #12, com o motivo). O de "A caminho" não chegou. A tela de acompanhamento aberta atualiza na hora, mas quem está fora dela não fica sabendo.
- **Evidência:** `.qa/shots/rita15r3b/16-notificacoes.png`. Na tabela `pediu_notifications` da cliente (user 17) não há nenhuma linha de "A caminho".
- **Frequência:** sempre (2 de 2)

### [P3] "Cheguei na loja" fica escondido atrás da barra de abas (R3-14 parcial)
- **Onde:** motoboy › Corrida, logo depois de aceitar
- **Passos:** 1. Aceitar a oferta. 2. Sem rolar, tocar em "Cheguei na loja".
- **Esperado:** o botão principal da etapa aparece inteiro acima da barra.
- **Aconteceu:** o botão fica debaixo da barra de abas. O toque caiu na aba "Corrida" e nada aconteceu: a loja e a cliente continuaram em "a caminho da loja". Rolando a tela, funciona. O "Aceitar" da oferta já não tem esse problema.
- **Evidência:** `.qa/shots/moto-c2-15r3/06-na-loja.png` (botão sob a barra), `.qa/shots/moto-c2-15r3/07-corrida-rolada.png` (depois de rolar)
- **Frequência:** sempre que a corrida acaba de ser aceita

### [P3] "Avaliar pedido" continua aparecendo depois de avaliar
- **Onde:** Meus pedidos e Acompanhar pedido
- **Passos:** 1. Avaliar o #9 ("Avaliação enviada"). 2. Voltar a Meus pedidos.
- **Esperado:** "Avaliado ★5" ou o botão some.
- **Aconteceu:** o #9 e o #13 seguem com "Avaliar pedido", na lista e no fim do acompanhamento. Não conferi o que acontece se tocar de novo.
- **Evidência:** `.qa/shots/rita15r3b/15-meus-pedidos-final.png`, `.qa/shots/rita15r3b/19-acompanhar-13-metodo-dinheiro.png`
- **Frequência:** sempre

### [P3] Mapa do motoboy: aviso de falha fala em "salvar" e o botão "Mover o mapa" tem 44 dp
- **Onde:** motoboy › Corrida (mapa)
- **Aconteceu:**
  - Sem as imagens do mapa (bloqueadas pelo sandbox), aparece "Não conseguimos carregar o mapa agora. Confira a internet. O ponto continua marcado e você pode salvar." O texto vem da tela de endereço: o motoboy não tem nada para salvar.
  - O playAudit marcou "Mover o mapa" com 137×44.
- **Evidência:** `.qa/shots/moto-c2-15r3/07-corrida-rolada.png`, `.qa/play-audit/moto-c2-15r3.jsonl`
- **Frequência:** sempre (o aviso depende da rede simulada)

**Pendente já registrado:** R3-41. Na conferência do checkout, o X-Burguer aparece sem "(Ao ponto, Bacon)", que estão na sacola, no lojista e no acompanhamento. Visto de novo em `.qa/shots/rita15r3/12-cupom-ok.png`.

## Tempo real (sem recarregar)

| Ação | Quem atualizou | Tempo |
|---|---|---|
| Cliente confirma o pedido | Lojista (aba Pedidos) | 0–1 s |
| Loja aceita, começa o preparo e marca pronto | Acompanhamento da cliente | ≤ 2 s em cada etapa |
| Loja marca pronto | Oferta ao motoboy (automática, sem precisar de "Chamar motoboy") | 0–4 s |
| Motoboy aceita | Loja: "Motoboy 3 a caminho da loja" / Cliente: "Um motoboy aceitou…" | 3 s / 0 s |
| Motoboy chega na loja | Loja: "chegou às 17:26" / Cliente: "O motoboy chegou na loja" | 4–6 s / 0 s |
| Motoboy retira | Cliente: "A caminho" / Loja: "A CAMINHO, Saiu para entrega" | 0–1 s / 5 s |
| Motoboy confirma a entrega | Loja passa para Encerrados / Cliente: "Pedido entregue" + Avaliar | 0 s / ≤ 30 s |
| Cliente cancela | Loja tira o pedido de Em andamento, com "O cliente cancelou o pedido." | 4 s |
| Loja recusa | Cliente: "A loja recusou o pedido. Motivo: Cozinha cheia agora." | 1 s |

Na primeira medida do #9, a loja ainda mostrava PRONTO uns 2 a 3 s depois da retirada. No #13, medindo até o fim, mudou sozinha em 5 s. Não conta como achado.

**Valores:** a cliente viu R$ 34,90 e R$ 58,00 no checkout, na confirmação e no acompanhamento, e a loja os mesmos totais. O motoboy recebeu R$ 7,00 (#9: a entrega) e R$ 9,00 (#13: entrega + gorjeta de R$ 2), e os ganhos somaram certo. As divergências estão nos achados acima: o motoboy não vê o total, e a loja não vê a linha do cupom, da entrega e da gorjeta.

## Reverificação de correções
- R1-02: confirmado. ` clube-x5slm6r3 ` (minúsculas e espaços) foi aceito com −R$ 5,00 · `.qa/shots/rita15r3/12-cupom-ok.png`, `.qa/shots/rita15r3b/03-checkout-final.png`
- R1-09: confirmado. Nome da loja, status, "Você recebe R$ 7,00" e status do acompanhamento estão legíveis no escuro/oceano · `.qa/shots/moto-c2-15r3b/02-oferta.png`, `.qa/shots/rita15r3b/06-acompanhar-codigo.png`
- R1-10: confirmado. Com o motoboy em rota, a loja mostra "Motoboy 3 a caminho da loja" e depois "Motoboy 3 chegou às 13:41", sem "Chamar motoboy" · `.qa/shots/loja-m3-15r3/09-pedidos-motoboy-indo.png`, `.qa/shots/loja-m3-15r3/11-motoboy-chegou-2.png`
- R1-34: confirmado. Cancelar pede confirmação: "Cancelar o pedido #10 da Loja Simulada 4? Dá para cancelar enquanto a loja ainda não começou a preparar." · `.qa/shots/rita15r3b/12-pergunta-cancelar.png` (depois de confirmar)
- R1-35: confirmado. Produto, sacola, checkout, ganhos e código estão legíveis no escuro · `.qa/shots/rita15r3/12-cupom-ok.png`, `.qa/shots/moto-c2-15r3b/07-ganhos.png`
- R1-36: confirmado. O tema Oceano escolhido antes de entrar continua depois do login · `.qa/shots/rita15r3/02-cli-apos-login.png`
- R1-37: confirmado. As estrelas são radio de 48×48, com "Estabelecimento: nota 5 de 5" e aria-checked na escolhida. Enviar sem nota fica bloqueado com aviso · `.qa/shots/rita15r3b/09-avaliar.png`, `10-avaliar-preenchido.png`
- R1-49: confirmado. Com código errado, aparece "Cupom inválido, inativo ou expirado." junto ao campo e o botão continua "Aplicar". No Clube, "Copiar código" responde "Código copiado" · `.qa/shots/rita15r3/11-cupom-errado.png`
- R1-51: confirmado. A oferta mostra "Retirada: endereço da loja" e "Entrega: endereço do cliente" · `.qa/shots/moto-c2-15r3b/02-oferta.png`
- R1-52: confirmado. O acompanhamento atualiza em 0–2 s. "Confirmar entrega" responde com "Entrega concluída · +R$ 7,00", e código errado responde "O código não confere com o que o cliente mostrou." · `.qa/shots/moto-c2-15r3b/04-codigo-errado.png`, `06-entregue.png`
- R2-05: confirmado. "Recusar" abre a folha com o motivo e "Não dá para desfazer". A cliente recebe o motivo no acompanhamento e no aviso · `.qa/shots/loja-m3-15r3b/11-folha-recusar.png`, `.qa/shots/rita15r3b/13-pedido-recusado.png`
- R2-19: confirmado. Saí do checkout e voltei: o cupom continuava aplicado · passo-11 da primeira tentativa (texto "checkout-volta")
- R2-35: confirmado. A pergunta diz o número e a loja, e a lista mantém a ordem · `.qa/shots/rita15r3b/15-meus-pedidos-final.png`
- R2-47: confirmado. A loja vê "O cliente cancelou o pedido." nos dois cancelados · `.qa/shots/loja-m3-15r3b/10-encerrados-cancelados.png`
- R2-65: **parcial**. O acompanhamento mostra o cupom, mas o cartão da aba Pedidos do lojista não (ver achado P2) · `.qa/shots/loja-m3-15r3/04-pedido-chegou.png`
- R3-04: confirmado. A Conta do motoboy não tem Endereços nem Pediu Pay · `.qa/shots/moto-c2-15r3b/11-configuracoes.png`
- R3-05: confirmado (na parte de Ganhos). Não há "0" solto e "R$ 7,00" não quebra · `.qa/shots/moto-c2-15r3b/07-ganhos.png`
- R3-06: confirmado. Delivery, Retirada na loja e Loja aberta são switches com nome e aria-checked (322×80), e o playAudit dos Ajustes não apontou nada · `.qa/play-audit/loja-m3-15r3b.jsonl`
- R3-07: confirmado. Os motivos da recusa são radios e o escolhido fica aria-checked=true ("Cozinha cheia agora=true") · `.qa/shots/loja-m3-15r3b/11-folha-recusar.png`
- R3-08: confirmado. Vendas mostra "R$ 49,00 da loja · Pedido #13 · Total R$ 58,00, inclui entrega e gorjeta de R$ 9,00" e "Fora desse valor: R$ 16,00 de taxa de entrega e gorjeta" · `.qa/shots/loja-m3-15r3b/14-vendas.png`
- R3-14: **parcial**. "Recusar" desativado diz "Escolha um motivo" e o "Aceitar" da oferta aparece inteiro, mas "Cheguei na loja" fica sob a barra de abas (achado P3) · `.qa/shots/moto-c2-15r3/06-na-loja.png`

Total: 21 reverificados, 19 confirmados, 2 parciais, 0 voltaram.

## Prontidão Google Play
- **Pré-lançamento:** 13 telas auditadas · alvos < 48 dp: 1 ("Mover o mapa", 137×44) · sem rótulo: 0 · contraste: 1, falso positivo (emoji 🥤 da sacola) · crashes: 0 · 5xx: 0. Os únicos erros de console foram o 400 esperado do código de entrega errado e o `navigator.vibrate` bloqueado do navegador.
- **Core app quality:**
  - voltar: ok (Clube → Início; acompanhamento → lista);
  - girar: ok (acompanhamento em paisagem sem perder nada, `.qa/shots/rita15r3b/14-acompanhar-paisagem.png`);
  - segundo plano/reabrir: ok (4 s em segundo plano; na volta, o "Pedido aceito" já estava lá);
  - permissões: ok, a localização do motoboy só é pedida em "Compartilhar minha posição", com explicação.
- **Políticas:**
  - excluir conta e privacidade: não verificados nesta persona;
  - dados pedidos: nome, e-mail, telefone, endereço com ponto no mapa, troco, foto da entrega (motoboy, opcional), localização do motoboy, código de entrega;
  - bens digitais: nenhum no caminho (o resgate do Clube é com pontos ganhos, sem pagamento);
  - denúncia de conteúdo: não vi denúncia na tela de avaliação da cliente (avaliação é conteúdo de usuário; outras personas cobrem a denúncia pelo lojista).

## O que funcionou bem
- O tempo real é muito bom: as três telas andam juntas em 0–6 s, sem recarregar, inclusive cancelamento e recusa.
- Marcar "pronto" já chama os motoboys sozinho, e a oferta tem contagem regressiva, ganho, distâncias e forma de pagamento.
- O código de entrega funciona bem: errado avisa claramente, certo fecha a corrida e lança o ganho na hora.
- O cupom do Clube funciona de ponta a ponta: resgate, copiar, aplicar em minúsculas, desconto no total, no acompanhamento e em Vendas.
- Notificações relevantes, com o motivo da recusa e "toque para avaliar".
- Vendas do lojista separa a parte da loja da entrega e da gorjeta.

[[FEEDBACK]] {"persona":"15-ponta-a-ponta","kind":"positivo","screen":"clube","text":"Abri o Clube direto do banner do Início, fácil de achar"}
[[FEEDBACK]] {"persona":"15-ponta-a-ponta","kind":"positivo","screen":"acompanhar pedido","text":"A loja aceitou e meu celular mudou na hora, nem precisei atualizar"}
[[FEEDBACK]] {"persona":"15-ponta-a-ponta","kind":"negativo","screen":"corrida","text":"Cheguei na porta e não sei quanto cobrar da cliente, só diz troco para 50","severity":"P1"}
[[FEEDBACK]] {"persona":"15-ponta-a-ponta","kind":"negativo","screen":"pedidos (loja)","text":"O total do pedido não bate com os itens e não diz que tem cupom","severity":"P2"}
[[FEEDBACK]] {"persona":"15-ponta-a-ponta","kind":"negativo","screen":"acompanhar pedido","text":"Paguei no débito e o acompanhamento diz Método: Dinheiro","severity":"P2"}
[[FEEDBACK]] {"persona":"15-ponta-a-ponta","kind":"negativo","screen":"notificações","text":"Não avisou quando o motoboy saiu com meu pedido","severity":"P2"}
[[FEEDBACK]] {"persona":"15-ponta-a-ponta","kind":"duvida","screen":"corrida","text":"Toquei em Cheguei na loja e nada aconteceu, o botão estava atrás da barra"}
[[FEEDBACK]] {"persona":"15-ponta-a-ponta","kind":"positivo","screen":"avaliar","text":"Dei 5 estrelas pra loja e pro motoboy, foi rápido"}

```json
{"persona":"15-ponta-a-ponta","completed":true,"rechecks":[{"id":"R1-02","result":"confirmado"},{"id":"R1-09","result":"confirmado"},{"id":"R1-10","result":"confirmado"},{"id":"R1-34","result":"confirmado"},{"id":"R1-35","result":"confirmado"},{"id":"R1-36","result":"confirmado"},{"id":"R1-37","result":"confirmado"},{"id":"R1-49","result":"confirmado"},{"id":"R1-51","result":"confirmado"},{"id":"R1-52","result":"confirmado"},{"id":"R2-05","result":"confirmado"},{"id":"R2-19","result":"confirmado"},{"id":"R2-35","result":"confirmado"},{"id":"R2-47","result":"confirmado"},{"id":"R2-65","result":"parcial"},{"id":"R3-04","result":"confirmado"},{"id":"R3-05","result":"confirmado"},{"id":"R3-06","result":"confirmado"},{"id":"R3-07","result":"confirmado"},{"id":"R3-08","result":"confirmado"},{"id":"R3-14","result":"parcial"}],"findings":[{"severity":"P1","title":"Motoboy não vê o valor a cobrar nem o troco na entrega (dinheiro/cartão)","screen":"motoboy corrida/oferta","area":"dados"},{"severity":"P2","title":"Cartão da aba Pedidos do lojista sem linha de cupom, entrega e gorjeta; total não fecha com os itens","screen":"lojista pedidos","area":"dados"},{"severity":"P2","title":"Acompanhamento mostra 'Método: Dinheiro' para débito/crédito na entrega","screen":"acompanhar pedido","area":"dados"},{"severity":"P2","title":"Sem notificação quando o pedido sai para entrega","screen":"notificações","area":"fluxo"},{"severity":"P3","title":"'Cheguei na loja' sob a barra de abas (R3-14 parcial)","screen":"motoboy corrida","area":"layout"},{"severity":"P3","title":"'Avaliar pedido' continua depois de avaliar","screen":"meus pedidos","area":"fluxo"},{"severity":"P3","title":"Aviso do mapa do motoboy fala em salvar; 'Mover o mapa' 44dp","screen":"motoboy corrida","area":"texto"}],"play":{"screens":13,"touchTarget":1,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":null,"privacyPolicy":null,"digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","telefone","endereço","ponto no mapa","troco","foto da entrega (motoboy)","localização do motoboy","código de entrega"]}}
```
