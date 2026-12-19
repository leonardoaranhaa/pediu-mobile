# Relatório QA — 04-cliente-cupons

**Persona:** Diego, 28, só compra com desconto · **Dispositivo:** phone (lojista em tablet; uma passada com letra 1,4×) · **Tema:** light/classic
**Cobertura:** Fiz a missão até o fim. Visitei o Pediu Vantagens e o Clube, resgatei 100 pts num cupom do Clube e copiei o código. Apliquei um código com erro de digitação, depois um cupom abaixo do mínimo. Aumentei a sacola até o mínimo (o cupom entrou sozinho) e diminuí de novo (o cupom caiu e o total acompanhou). Também testei o cupom do Clube em minúsculas e com espaços, troquei entre as 4 formas de pagamento, girei a tela, mandei para segundo plano e recarreguei. Finalizei o pedido #7 (Dinheiro, troco para R$ 50, gorjeta R$ 2, cupom do Clube −R$ 5, total R$ 39,90); a lojista da Loja Simulada 2 aceitou, e conferi o acompanhamento. Por fim, tentei reusar o cupom já usado em outra loja.

Ambiente e desvios (importante):
- **A web em :8081 caiu durante a rodada.** O Metro saiu com `exit code 7` ao resolver `@/lib/address-draft`, que `app/account/addresses.tsx` importa. O arquivo foi criado às 15:38:42 por um merge (b3c8170/23f583b), e o Metro não o enxergou (`.qa/logs/metro.log`). Não reiniciei nada. Usei o Metro que já estava rodando em **:8082** (mesmo repositório, `EXPO_PUBLIC_API_BASE_URL=http://localhost:3000`). Como a API não libera CORS para :8082, o navegador de teste repassa as chamadas da API acrescentando o cabeçalho CORS (`.qa/04-cliente-cupons/cors.cjs`). O app não foi alterado.
- Depois que o coordenador reiniciou o :8081 (código 23f583b), refiz no :8081, sem o desvio de CORS, o passo do cupom abaixo do mínimo: o resultado foi igual ("Valor mínimo não atingido." + "Confira o código…") · `.qa/shots/diego04r3-8081/01-8081-cupom-abaixo-minimo.png`. O :8082 roda sobre a mesma árvore de código, então considero válidos os demais passos.
- CEP/geocodificação/tiles simulados no navegador do teste (`.qa/04-cliente-cupons/mock.cjs`, cópia do da persona 09): CEP 01310100 → Av. Paulista.
- **Dados de teste que eu criei** (o ambiente não tem nenhum cupom semeado e não há tela de admin para criar um): uma conta nova, `diego04r3@example.test` (user 16), criada pela API `auth.signup`, para não disputar os clientes semeados com outros agentes; 140 pts no Clube dessa conta (direto no banco, com lançamento `qa_seed`); e 2 cupons **pessoais** dessa conta (`ownerUserId=16`, `isPublic=0`, não aparecem para ninguém mais): `QA04MIN60` (R$ 10, mínimo R$ 60) e `QA04DEZ` (10%, teto R$ 8).
- Não testei o "mínimo da loja": todas as lojas têm `minOrder = 0` e não mudei loja compartilhada.
- O pedido #7 ficou em "Aceito" (não fiz o lado do motoboy). Na sacola ficou 1 refrigerante da Loja Simulada 5 com `QA04DEZ`.

## Achados

### [P2] Checkout sem endereço diz "Este endereço ainda não tem um ponto no mapa", em vermelho, para quem não tem endereço nenhum
- **Onde:** /checkout, cartão "Conferência do pedido" (conta nova, sem endereço salvo)
- **Passos:** 1. Conta nova, sem endereço. 2. Adicionar um X-Burguer. 3. Ver sacola → Continuar o pedido.
- **Esperado:** algo como "Cadastre um endereço para ver a taxa e o total", com um botão que leve ao cadastro.
- **Aconteceu:** aparece um erro vermelho, "Este endereço ainda não tem um ponto no mapa. Abra Meus endereços, salve de novo ou use o GPS.", com o botão "Tentar de novo", que não resolve nada. Não existe endereço nenhum. A dica certa ("Cadastrar endereço") fica lá embaixo, no fim da página. O servidor devolve `address_location_missing` também quando não há endereço (`server/domain/serviceability.ts:159`).
- **Evidência:** `.qa/shots/diego04r3/14-checkout-sem-endereco.png`: o erro vermelho e "Tentar de novo" no topo do checkout de uma conta sem endereço.
- **Frequência:** sempre (primeiro pedido de toda conta nova)

### [P2] Cupom abaixo do mínimo: não diz qual é o mínimo nem quanto falta, e manda "conferir o código"
- **Onde:** /checkout, campo "Cupom de desconto"; também /club, "Seus cupons"
- **Passos:** 1. Sacola com R$ 36,90. 2. Aplicar `qa04min60` (mínimo R$ 60). 3. Ler a mensagem. 4. Abrir Clube → Seus cupons.
- **Esperado:** "Este cupom vale a partir de R$ 60,00. Faltam R$ 23,10 em produtos." E o cartão do cupom avisa o mínimo antes de eu tentar.
- **Aconteceu:** "QA04MIN60: Valor mínimo não atingido." e, logo abaixo, "Confira o código e toque em Aplicar, ou siga sem cupom". O código está certo, então a dica confunde. Quando a sacola cai abaixo do mínimo depois de aplicar, aparece a mesma frase. No Clube, "Seus cupons" mostra "R$ 10,00 de desconto · Vale no seu próximo pedido." sem o mínimo, e "10% de desconto" sem o teto (`app/club.tsx:205`; o Pediu Vantagens já mostra mínimo e teto em `app/coupons.tsx`). O cupom reusado também cai na dica genérica: "Este cupom já atingiu o limite de usos. Confira o código…".
- **Evidência:** `.qa/shots/diego04r3/32-cupom-abaixo-minimo.png` (mensagem sem valor), `.qa/shots/diego04r3/43-checkout-diminuiu-com-cupom.png` (cupom caiu ao diminuir a sacola), `.qa/shots/diego04r3/09-clube-seus-cupons.png` (cartões sem mínimo/teto), `.qa/shots/diego04r3/60-cupom-reuso.png`.
- **Frequência:** sempre

### [P3] Pediu Vantagens vazio diz "Os cupons abaixo valem…" sem nenhum cupom abaixo, e os cupons pessoais não aparecem ali
- **Onde:** Perfil → Cupons e vantagens
- **Passos:** 1. Ter cupons do Clube/pessoais. 2. Abrir Cupons e vantagens.
- **Esperado:** a frase do topo combinar com a lista vazia, e um atalho para "Seus cupons" do Clube, já que eu tinha 3 cupons.
- **Aconteceu:** o topo diz "Os cupons abaixo valem no fechamento do pedido" e logo embaixo vem "Nenhuma vantagem ativa agora". Meus cupons só aparecem no Clube.
- **Evidência:** `.qa/shots/diego04r3/06-cupons-vantagens.png`
- **Frequência:** sempre

### [P3] A sacola não considera o cupom salvo; a conferência do checkout perde as opções do item
- **Onde:** /cart e /checkout
- **Passos:** 1. Aplicar `QA04MIN60` com 2 lanches (checkout: R$ 69,80). 2. Voltar à sacola.
- **Aconteceu:** a sacola mostra "Total estimado R$ 79,80", sem o cupom que continua salvo para a loja. Diz que o valor final é confirmado depois, então é coerente, mas assusta quem compra pelo desconto. Na conferência do checkout, com endereço, o item aparece só como "X-Burguer da Loja Simulada 2", sem "(Ao ponto, Bacon)", que aparecem na sacola, no lojista e no acompanhamento.
- **Evidência:** `.qa/shots/diego04r3/35-sacola-2-itens.png`, `.qa/shots/diego04r3/36-checkout-2-itens-cupom-pendente.png`, `.qa/shots/diego04r3/29-checkout-com-endereco.png`
- **Frequência:** sempre

### Ambiente (não é do app, mas bloqueou a rodada): web :8081 caiu
- O Metro de :8081 parou (`exit code 7`, `Unable to resolve module @/lib/address-draft` a partir de `app/account/addresses.tsx`) logo depois do merge que criou o arquivo às 15:38. O coordenador o reiniciou durante a rodada.

## Reverificação de correções
- R1-02: confirmado. ` clube-qg53kukn ` (minúsculas e espaços) foi aceito, com −R$ 5,00. · `.qa/shots/diego04r3/44-checkout-cupom-clube-minusculo.png`
- R1-15: confirmado. Com letra 1,4×, o Aplicar desce para baixo do campo e nada fica espremido. · `.qa/shots/diego04r3/61-letra-grande-checkout-cupom.png`
- R1-49: confirmado. O código do Clube tem botão Copiar e, depois do erro, o botão continua "Aplicar", com o motivo junto ao campo. · `.qa/shots/diego04r3/30-cupom-digitado-errado.png`, `10-clube-copiado.png`
- R2-19: confirmado. Cupom, pagamento e gorjeta voltam ao sair do checkout e voltar, e também ao recarregar. Cupom recusado mostra o motivo. · `.qa/shots/diego04r3/31-checkout-volta-com-typo.png`, `41-checkout-2-apos-recarregar.png`
- R2-20: confirmado. A conferência continua na tela, o motivo fica sob o campo, o botão segue "Aplicar" e não existe mais "Atualizar cotação". · `.qa/shots/diego04r3/30-cupom-digitado-errado.png`
- R2-34: confirmado. Recarregar mantém Dinheiro, gorjeta R$ 2 e cupom. · `.qa/shots/diego04r3/39-checkout-apos-recarregar-baixo.png`
- R2-65: confirmado. O acompanhamento lista itens, entrega, gorjeta, cupom e total, e o cartão da lojista mostra "Cupom CLUBE-…: − R$ 5,00". · `.qa/shots/diego04r3/56-acompanhar-7.png`, `.qa/shots/loja-m1-04r3/01-lojista-pedidos.png`
- R2-66: confirmado. Aparece "Faltam 60 pts para o resgate". · `.qa/shots/diego04r3/08-clube-resgatado.png`
- R2-67: confirmado. O Perfil tem "Clube Pediu" e "Cupons e vantagens". · `.qa/shots/diego04r3/05-perfil.png`
- R2-68: confirmado. Com 1,4×, os valores ("R$ 6,00", "− R$ 0,60", "R$ 9,40") não quebram. · `.qa/shots/diego04r3/61-letra-grande-checkout-cupom.png`
- R2-69: confirmado. A auditoria do produto deu 0 alvos menores que 48 dp. · `.qa/shots/diego04r3/11-produto-xburguer.png`
- R2-70: confirmado. Copiar código pôs `CLUBE-QG53KUKN` na área de transferência e mostrou "Código copiado" (navegador de teste com permissão de área de transferência). · `.qa/shots/diego04r3/10-clube-copiado.png`
- R2-82: confirmado. Acima do Confirmar aparece "O cupom QA04MIN60 não foi aceito. Se confirmar agora, o pedido sai sem desconto." · `.qa/shots/diego04r3/39-checkout-apos-recarregar-baixo.png`

## Prontidão Google Play
- **Pré-lançamento:** 9 telas auditadas (10 registros) · alvos <48dp: 0 · sem rótulo: 0 · contraste: 0 · crashes: 0. Os erros de console foram só o 401 esperado de `getMe` antes do login e o `navigator.vibrate` bloqueado no lojista.
- **Core app quality:** voltar ok (Clube → Perfil → Início) · girar ok (checkout em paisagem, cupom e total mantidos) · segundo plano/reabrir ok (total R$ 39,90 mantido) · recarregar ok · permissões: não pediu localização no fluxo de CEP
- **Políticas:** excluir conta: não verificado (área da 09) · privacidade: não verificada (área da 09) · dados pedidos: nome, e-mail, telefone, senha, endereço (CEP, rua, número, complemento, bairro, cidade, UF, destinatário, ponto no mapa), troco · bens digitais: nenhum (pontos do Clube são ganhos, não comprados) · denúncia de conteúdo: não se aplica nesta jornada

## O que funcionou bem
- O resgate do Clube é imediato e claro: código grande em maiúsculas, validade, Copiar com "Código copiado", e o cupom some do Clube depois de usado.
- Quando o cupom com mínimo é aplicado abaixo do mínimo e a sacola sobe, ele entra sozinho (R$ 73,80 + 6 − 10 = R$ 69,80). Quando a sacola desce, ele cai e o total volta certo. Nunca vi desconto duplicado nem total errado.
- Trocar entre PIX, Dinheiro, Crédito e Débito não mexe no desconto. Pedido, banco (`discount 5.00`, `total 39.90`, `changeFor 50.00`), lojista e acompanhamento batem.
- O cupom já usado é recusado em outra loja, e a conta do Clube debitou certo (140 → 40).

## Feedback registrado
```
[[FEEDBACK]] {"persona":"04-cliente-cupons","kind":"duvida","screen":"cupons","text":"Abri Cupons e vantagens e quero ver quais cupons eu tenho"}
[[FEEDBACK]] {"persona":"04-cliente-cupons","kind":"positivo","screen":"produto","text":"Escolhi o ponto e o bacon e o preço já veio somado no botão"}
[[FEEDBACK]] {"persona":"04-cliente-cupons","kind":"negativo","screen":"checkout","text":"Errei uma letra do código; quero ver se ele me diz o que houve"}
[[FEEDBACK]] {"persona":"04-cliente-cupons","kind":"duvida","screen":"checkout","text":"O cupom de R$ 10 não entrou e não diz quanto falta para o mínimo"}
[[FEEDBACK]] {"persona":"04-cliente-cupons","kind":"duvida","screen":"checkout","text":"Tirei um lanche e o cupom de R$ 10 caiu; quero ver se o total acompanhou"}
[[FEEDBACK]] {"persona":"04-cliente-cupons","kind":"positivo","screen":"checkout","text":"Troquei PIX, crédito, débito e dinheiro e o desconto do Clube ficou firme"}
[[FEEDBACK]] {"persona":"04-cliente-cupons","kind":"negativo","screen":"checkout","text":"Sem endereço nenhum, o app diz em vermelho que 'este endereço' não tem ponto no mapa","severity":"P2"}
[[FEEDBACK]] {"persona":"04-cliente-cupons","kind":"negativo","screen":"clube","text":"Meu cupom de R$ 10 não diz que só vale acima de R$ 60","severity":"P2"}
```

```json
{"persona":"04-cliente-cupons","completed":true,"rechecks":[{"id":"R1-02","result":"confirmado"},{"id":"R1-15","result":"confirmado"},{"id":"R1-49","result":"confirmado"},{"id":"R2-19","result":"confirmado"},{"id":"R2-20","result":"confirmado"},{"id":"R2-34","result":"confirmado"},{"id":"R2-65","result":"confirmado"},{"id":"R2-66","result":"confirmado"},{"id":"R2-67","result":"confirmado"},{"id":"R2-68","result":"confirmado"},{"id":"R2-69","result":"confirmado"},{"id":"R2-70","result":"confirmado"},{"id":"R2-82","result":"confirmado"}],"findings":[{"severity":"P2","title":"Checkout sem endereço diz que 'este endereço' não tem ponto no mapa","screen":"checkout","area":"texto"},{"severity":"P2","title":"Cupom abaixo do mínimo não diz o mínimo nem quanto falta; Clube não mostra mínimo/teto","screen":"checkout/clube","area":"texto"},{"severity":"P3","title":"Vantagens vazio diz 'cupons abaixo' e não aponta para os cupons do Clube","screen":"cupons","area":"texto"},{"severity":"P3","title":"Sacola ignora cupom salvo; conferência perde opções do item","screen":"sacola/checkout","area":"fluxo"}],"play":{"screens":9,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":null,"privacyPolicy":null,"digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","telefone","endereço","destinatário","ponto no mapa","troco"]}}
```
