# Relatório QA — 07-cliente-tablet-desktop

**Persona:** Família Souza, pede pelo tablet e pelo computador · **Dispositivo:** tablet 820×1180 (e deitado, 1180×820) e desktop 1280×800 · **Tema:** light/sunset
**Cobertura:** jornada completa nos dois aparelhos: abertura, home, folha do prato, loja, produto com opções, sacola, fechamento (cupom inválido, dinheiro com troco, crédito na entrega com gorjeta), pedido confirmado, Meus pedidos, acompanhar pedido, acompanhar entrega (mapa), Perfil, login com Enter, cadastro com Enter, troca de endereço pelo topo e novo endereço com CEP. Pedidos #15 (tablet, dinheiro, R$ 109,80) e #16 (desktop, crédito, R$ 35,00) criados e deixados como "Pedido recebido". Ambiente já no ar (não reiniciado). Conta própria `souza07r3@example.test` e o primeiro endereço criados pela API local (`.qa/07-cliente-tablet-desktop/setup.cjs`); o segundo endereço foi feito pela tela, com CEP e geocodificação simulados no navegador do teste (`.qa/09-cliente-conta-privacidade/mock.cjs`), porque o sandbox bloqueia BrasilAPI, ViaCEP, Nominatim e os tiles do OSM. No desktop os cliques foram de mouse (o `lib.cjs` só toca em contexto com toque). Rotas diretas usadas só para reabrir a loja/produto (`/store/2`, `/product/1`, como link) e `/forgot-password`.

## Achados

### [P2] Apresentação no computador esticada, com fotos apagadas e balão longe do mascote
- **Onde:** abertura (primeira tela, antes do login), desktop 1280×800
- **Passos:** 1. Abrir o app no computador pela primeira vez. 2. Olhar o primeiro slide. 3. Tocar em Continuar até o terceiro slide.
- **Esperado:** a apresentação na mesma coluna centralizada do resto do app, como no tablet, com as quatro fotos de comida visíveis.
- **Aconteceu:** a abertura ocupa a tela toda (fora da coluna de 600 px das outras telas). No 1º slide, as fotos da pizza e do açaí ficam quase invisíveis atrás do círculo claro do fundo, e o balão "Snif, snif…" fica no meio da tela, longe do mascote. No 3º slide o cartão "Novo pedido!" tem cerca de 1.130 px de largura e o balão "Obaaa!" aponta para o vazio, a 350 px do mascote. O botão Continuar vai de ponta a ponta (1.232 px) e sobra um vão em branco entre o texto e o botão. No tablet a mesma tela está certa.
- **Evidência:** `.qa/shots/souza07-desk/02-abertura-desktop.png` (pizza e açaí desbotados à esquerda; balão no centro), `.qa/shots/souza07-desk-intro/02-abertura-desktop-3.png` (cartão "Novo pedido!" esticado e balão solto), comparar com `.qa/shots/souza07-tab/01-abertura-tablet.png`
- **Frequência:** sempre (2 de 2 aberturas novas)

### [P3] Aviso "foi para a sacola" fica no canto esquerdo, fora da coluna, por cima do cabeçalho da loja
- **Onde:** loja, depois de Adicionar no produto (tablet e desktop)
- **Passos:** 1. Abrir uma loja. 2. Abrir um produto e tocar em Adicionar. 3. Ver o aviso ao voltar para a loja.
- **Esperado:** o aviso alinhado com a coluna do conteúdo.
- **Aconteceu:** o aviso começa em x=17 e vai até x=535: fica fora da coluna à esquerda e cobre a faixa rosa e o logo "L" da loja. Ele já não cobre o voltar (parte do R2-83 confirmada).
- **Evidência:** `.qa/shots/souza07-tab/31-toast-loja-tablet.png`, `.qa/shots/souza07-desk/13-depois-adicionar-desktop.png`
- **Frequência:** sempre (3 de 3)

### [P3] Aviso de mapa no acompanhamento da cliente fala em "salvar", e os nomes dos pontos ficam cortados
- **Onde:** Acompanhar entrega (`/order/16/tracking-map`), desktop
- **Passos:** 1. Pedidos → Acompanhar pedido → Acompanhar entrega.
- **Esperado:** aviso de falha que faça sentido para quem acompanha a entrega, e os rótulos "Loja Simulada 4" e "Seu endereço" inteiros.
- **Aconteceu:** "Não conseguimos carregar o mapa agora. Confira a internet. O ponto continua marcado e você pode salvar.", mas não há nada a salvar ali. "Loja Simulada 4" sai cortado à esquerda ("oja Simulada 4") e "Seu endereço" encosta na borda direita. É o mesmo texto do R3-64 (mapa do motoboy), agora na tela da cliente. Os tiles não carregam por causa do sandbox; isso é do ambiente, não um defeito.
- **Evidência:** `.qa/shots/souza07-desk/20-mapa-entrega-desktop.png`
- **Frequência:** sempre

### [P3] Círculos decorativos do fundo cortados em linha reta na borda da coluna
- **Onde:** login, produto, sacola, fechamento, pedido confirmado, acompanhar, meus endereços (tablet e desktop)
- **Passos:** 1. Abrir qualquer tela com cabeçalho "eyebrow" no tablet ou no computador.
- **Esperado:** desenhos do fundo inteiros, ou fora da área visível.
- **Aconteceu:** o círculo rosa do canto superior direito termina em linha reta vertical em x=710 (tablet) e x=940 (desktop), e o do canto inferior esquerdo começa em linha reta em x=110 e x=340. É sutil, porque o rosa é muito claro.
- **Evidência:** `.qa/shots/souza07-tab/04-login-tablet.png` (canto superior direito e inferior esquerdo), `.qa/shots/souza07-desk/12-produto-desktop.png`
- **Frequência:** sempre

### [P3] Enter no campo Nome do cadastro tira o foco do formulário
- **Onde:** Criar conta → Cliente (desktop)
- **Passos:** 1. Digitar o nome. 2. Apertar Enter.
- **Esperado:** ir para o E-mail, ou enviar e mostrar o que falta.
- **Aconteceu:** o foco sai de todos os campos (vai para o corpo da página) e nada aparece. Enter no campo Senha envia e mostra o aviso dos Termos, como prometido no R2-80.
- **Evidência:** `.qa/shots/souza07-desk-visit/02-cadastro-enter-desktop.png` (nome preenchido, nenhum campo em foco, nenhum aviso)
- **Frequência:** sempre (2 de 2)

### [P3] Pequenos polimentos de tela larga
- **Onde:** folha do prato e fechamento (tablet e desktop)
- **Aconteceu:** na folha do prato, o valor ("R$ 49,00", "R$ 5,49") fica a uns 4 px do botão "Adicionar ao pedido", quase encostado. Na gorjeta, a primeira opção é "R$ 0" e as outras "R$ 2,00", "R$ 5,00" e "R$ 8,00" (formato diferente; "Sem gorjeta" seria mais claro). Uma vez, ao adicionar um produto aberto por link (`/product/1`, sem histórico), o app foi para o Início com `/?id=1` sobrando no endereço.
- **Evidência:** `.qa/shots/souza07-desk/10-folha-prato-desktop.png`, `.qa/shots/souza07-tab/17-checkout-tablet-meio.png`
- **Frequência:** sempre (o `?id=1`, uma vez)

Já registrados como Pendente, vistos de novo no tablet/desktop: **R3-41** (o fechamento mostra "2 × X-Burguer" sem "Ao ponto · Bacon"; o acompanhamento mostra as opções), **R3-44** (selo "Pedido recebido" e barra "Pendente" em Meus pedidos), **R3-64** (mesmo texto de "salvar" no mapa, agora também na tela da cliente; achado acima).

## Reverificação de correções
- R2-31: confirmado. No tablet e no computador a folha do prato é uma janela centralizada de 600 px, opaca, com "Voltar" de 48 dp e sem "·" sobrando; o Esc fecha a folha no computador · `.qa/shots/souza07-tab/08-folha-prato-tablet.png`, `.qa/shots/souza07-desk/10-folha-prato-desktop.png`
- R2-32: confirmado. No computador, "Entregar em" abre "Onde entregar?" com o endereço salvo, "Digitar um endereço" e o aviso neutro "Pelo navegador não usamos o GPS…"; o Esc fecha; "Digitar um endereço" leva a Meus endereços com o CEP primeiro · `.qa/shots/souza07-desk/05-entregar-em-desktop.png`, `.qa/shots/souza07-desk/07-digitar-endereco-desktop.png`
- R2-79: confirmado. Abas, loja, produto, sacola, fechamento, login, cadastro, pedidos, acompanhar e endereços usam a mesma coluna de 600 px; −/+ do produto alinhados nas pontas; os quatro pagamentos têm a mesma largura. A abertura fica fora da coluna, mas não estava no escopo listado da correção (achado P2 novo acima) · `.qa/shots/souza07-tab/11-produto-tablet.png`, `.qa/shots/souza07-desk/16-checkout-desktop-fim.png`
- R2-80: confirmado. Enter entra no login (tablet e desktop, também depois de errar a senha: "E-mail ou senha não conferem."); Enter na senha do cadastro envia e mostra o aviso dos Termos; no Esqueci a senha, o código mostra Enter no campo Nova senha (no ambiente o envio por e-mail está desligado). Ressalva no Nome, acima · `.qa/shots/souza07-desk/03-login-desktop-erro.png`, `.qa/shots/souza07-desk-visit/03-cadastro-enter-senha-desktop.png`
- R2-81: confirmado. As setas anterior/próximo rolam a fileira (cartão foi de x=126 para x=−352), e arrastar o cartão com o mouse não abre o prato · `.qa/shots/souza07-tab/07-carrossel-depois-seta.png`, `.qa/shots/souza07-desk/08-carrossel-arrasto-desktop.png`
- R2-82: confirmado. Cupom "SOUZA10" mostra "Cupom inválido, inativo ou expirado" com "Seguir sem cupom", e logo acima do Confirmar aparece "O cupom SOUZA10 não foi aceito. Se confirmar agora, o pedido sai sem desconto." · `.qa/shots/souza07-tab/20-cupom-invalido-confirmar.png`
- R2-83: confirmado. Desenho grande na abertura do tablet; aviso da sacola abaixo do voltar; nenhum alvo menor que 48 dp em 32 telas; "VENDA OU ENTREGUE" sem alerta de contraste; o Dinheiro pergunta "Precisa de troco? Para quanto?", e o troco (R$ 150) chegou ao pedido. Ressalva sobre a posição do aviso em tela larga, acima · `.qa/shots/souza07-tab/22-troco-preenchido.png`, `.qa/shots/souza07-tab/27-acompanhar-tablet.png`
- R1-38 (frente H): confirmado. O topo abre a escolha de endereço, o CEP vem primeiro, os exemplos começam com "Ex.:", o CEP preencheu rua, bairro e cidade, e ao salvar aparece "Endereço salvo. Ele já aparece em Endereços salvos."; o rascunho (número 3477) voltou ao reabrir a tela (CEP e mapa simulados) · `.qa/shots/souza07-desk/22-endereco-preenchido-desktop.png`, `.qa/shots/souza07-desk/26-endereco-salvo-desktop.png`
- R1-50 (frente H): confirmado. O voltar em Pedidos leva ao Início; "Continuar escolhendo" na sacola volta para a loja (`/store/1`); voltar do mapa e do acompanhamento chega a Pedidos; a barra da sacola não cobre os itens · `.qa/shots/souza07-tab/14-sacola-tablet.png`

Total: 9 reconferidos, 9 confirmados, 0 parciais, 0 voltaram. Não reconferido: R2-96 (painel do lojista no tablet, área do lojista).

## Prontidão Google Play
- **Pré-lançamento:** 32 telas auditadas · alvos <48dp: 0 · sem rótulo: 0 · contraste: 3, todos falsos positivos ("Pular" branco sobre a ilustração rosa da abertura) · crashes: 0 · 5xx: 0. No console só aparece o 401 de `getMe` para visitante, que é esperado.
- **Core app quality:** voltar ok · girar ok (a sacola deitada no tablet manteve itens e layout) · segundo plano/reabrir ok (o troco digitado ficou; o rascunho de endereço voltou ao reabrir) · permissões ok (no navegador o GPS não é pedido, e o app explica isso).
- **Políticas:** excluir conta em Perfil → "Excluir minha conta" · privacidade em Perfil → "Termos e privacidade" e caixa no cadastro com "Ler a Política de privacidade" · dados pedidos: nome, e-mail, telefone (opcional), senha, endereço com ponto no mapa, troco · bens digitais: nenhum na jornada · denúncia de conteúdo: "Denunciar" em cada avaliação da loja.

## O que funcionou bem
- Coluna única centralizada em todas as telas do cliente: no tablet e no computador nada fica esticado ou fora da tela, e a sacola girada continua boa.
- A folha do prato virou uma janela no meio da tela, e o Esc fecha a folha e a escolha de endereço no computador.
- Trocar o endereço pelo topo no computador, com CEP preenchendo a rua e o aviso "Endereço salvo".
- O fechamento explica o cupom recusado bem ao lado do Confirmar; o troco aparece no acompanhamento.
- O acompanhamento do pedido mostra itens com opções, entrega, total, troco e código para o motoboy, tudo legível no tablet.

```json
{"persona":"07-cliente-tablet-desktop","completed":true,"rechecks":[{"id":"R2-31","result":"confirmado"},{"id":"R2-32","result":"confirmado"},{"id":"R2-79","result":"confirmado"},{"id":"R2-80","result":"confirmado"},{"id":"R2-81","result":"confirmado"},{"id":"R2-82","result":"confirmado"},{"id":"R2-83","result":"confirmado"},{"id":"R1-38","result":"confirmado"},{"id":"R1-50","result":"confirmado"}],"findings":[{"severity":"P2","title":"Apresentação no computador esticada, com fotos apagadas e balão longe do mascote","screen":"abertura (desktop)","area":"layout"},{"severity":"P3","title":"Aviso 'foi para a sacola' no canto esquerdo, fora da coluna, sobre o cabeçalho da loja","screen":"loja","area":"layout"},{"severity":"P3","title":"Mapa do acompanhamento da cliente fala em 'salvar' e corta os nomes dos pontos","screen":"acompanhar entrega","area":"texto"},{"severity":"P3","title":"Círculos decorativos cortados em linha reta na borda da coluna","screen":"várias","area":"layout"},{"severity":"P3","title":"Enter no Nome do cadastro tira o foco do formulário","screen":"criar conta","area":"fluxo"},{"severity":"P3","title":"Polimentos: preço colado no botão da folha, 'R$ 0' na gorjeta, '?id=1' sobrando","screen":"folha do prato / checkout","area":"layout"}],"play":{"screens":32,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil → Excluir minha conta","privacyPolicy":"Perfil → Termos e privacidade; cadastro","digitalPurchases":[],"ugcReport":"Loja → Avaliações → Denunciar","dataCollected":["nome","e-mail","telefone (opcional)","senha","endereço com ponto no mapa"]}}
```
