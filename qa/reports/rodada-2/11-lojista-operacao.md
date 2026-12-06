# Relatório QA — 11-lojista-operacao

**Persona:** Seu Jorge, 55, dono de lanchonete movimentada · **Dispositivo:** tablet · **Tema:** dark/ocean
**Cobertura:** Fiz a missão quase toda, de ponta a ponta, com a loja "Loja Simulada 4". Três clientes fizeram pedidos (#9–#13) e o motoboy do world entregou um deles. Testei: pedido novo chegando sem recarregar, aceitar, começar preparo, marcar pronto, chamar motoboy, ver o motoboy a caminho e na loja, a saída para entrega e a entrega. Também testei recusar, pausar produto, editar preço, fechar e reabrir a loja, pausar por um tempo, vendas, clientes, anúncios e assistente sem chave de IA, Minha conta, girar a tela, segundo plano e ficar sem internet. Não testei estoque por quantidade: o app não tem essa tela, como já diz o R1-21. Também não testei fonte grande. Imprevistos: o Metro precisou ser reiniciado (cache do css-interop), e o processo deste agente foi reiniciado no meio do teste. Subi Postgres, API e web de novo à mão, sem refazer os dados. Os pedidos #9–#11 foram cancelados sozinhos nesse intervalo, porque passaram os 5 min para a loja aceitar. Esse comportamento está correto. Usei `go("/")` só para abrir o app. A tela `/seller/catalog` foi alcançada tocando em Ajustes → Minha conta → Produtos e preços.

## Achados

### [P1] Recusar cancela o pedido na hora, sem confirmação, motivo ou desfazer
- **Onde:** Pedidos (lojista)
- **Passos:** 1. Um cliente faz um pedido em dinheiro (#13). 2. Abrir Pedidos. 3. Tocar em "Recusar" uma vez.
- **Esperado:** Uma pergunta ("Recusar pedido? Motivo…") ou um "Desfazer" por alguns segundos, como já existe para a oferta do motoboy (R1-46).
- **Aconteceu:** O pedido passou direto para CANCELADO ("Pedido encerrado."). O cliente vê só "Este pedido foi cancelado.", sem motivo. Um toque sem querer, num balcão cheio, perde a venda.
- **Evidência:** `.qa/shots/jorge/14-12-recusar-dialogo.png`: o #13 já aparece como CANCELADO logo após o toque.
- **Frequência:** sempre

### [P1] "Loja aberta/fechada" não vale até tocar em "Salvar configurações" no fim da página
- **Onde:** Ajustes
- **Passos:** 1. Ajustes. 2. Tocar em "Loja aberta"; o rótulo muda para "Loja fechada". 3. Ir para outra aba.
- **Esperado:** A loja fecha na hora, ou pelo menos um aviso de que há alterações sem salvar.
- **Aconteceu:** No banco, `isOpen` continuou 1. O cliente ainda via a loja e o X-Burguer "disponível agora" ("5 abertas agora"). Ao voltar para Ajustes, o interruptor estava de novo em "Loja aberta". Só funciona depois de rolar e tocar em "Salvar configurações"; aí a loja some para o cliente na hora.
- **Evidência:** `.qa/shots/jorge/24-20-loja-fechada.png` (UI diz fechada) + `.qa/shots/cli1/09-loja-fechada.png` (cliente ainda pode pedir).
- **Frequência:** sempre

### [P2] Folhas "Novo produto" e "Registrar venda" claras no modo escuro, com título e rótulos ilegíveis
- **Onde:** Cardápio → "+" · Início → Registrar venda
- **Passos:** 1. Modo escuro, tema Oceano. 2. Abrir uma das folhas.
- **Esperado:** A folha usa a superfície escura do tema (a tela de editar em `/seller/catalog` já faz isso).
- **Aconteceu:** Fundo quase branco. Os títulos "Novo produto" e "Registrar venda" têm contraste 1,04, e os rótulos (NOME DO PRODUTO, PREÇO, VALOR DA VENDA…) 1,8.
- **Evidência:** `.qa/shots/jorge/19-16-novo-produto.png`: título ciano quase invisível sobre o branco.
- **Frequência:** sempre

### [P2] Estúdio de anúncios no escuro: cartões de produto brancos com o nome ilegível
- **Onde:** Anúncios
- **Passos:** 1. Modo escuro. 2. Abrir Anúncios.
- **Esperado:** Os cartões seguem o tema escuro.
- **Aconteceu:** Os cartões de produto e os chips Caseiro/Premium/Divertido são brancos. O nome do produto tem contraste 1,02, e o texto "Voltar ao painel da loja" também some.
- **Evidência:** `.qa/shots/jorge/31-26-anuncios.png`.
- **Frequência:** sempre

### [P2] Meus clientes: total do fiado em branco sobre cartão creme
- **Onde:** Início → Clientes
- **Aconteceu:** "R$ 0,00" tem contraste 1,08 e "em vendas fiadas" 1,6. O botão de adicionar cliente (44×44) não tem rótulo. Os clientes que pedem pelo app não aparecem nessa lista (só os do fiado).
- **Evidência:** `.qa/shots/jorge/30-25-clientes.png`.
- **Frequência:** sempre

### [P2] Dois catálogos diferentes: na aba Cardápio não dá para editar o preço
- **Onde:** aba Cardápio × Ajustes → Minha conta → "Produtos e preços" (`/seller/catalog`)
- **Passos:** 1. Aba Cardápio. 2. Tocar ou segurar um produto.
- **Esperado:** Abrir a edição do produto.
- **Aconteceu:** Nada acontece; a aba só liga/desliga e arquiva. A edição ("toque para editar") só existe na outra tela, três toques escondida. Lá ela funciona bem: mudei o Açaí de 21,00 para 22,50, apareceu "Produto salvo." e o banco gravou 22,50. A aba também tem interruptores de 42×25 e "Arquivar" de 52×27, enquanto a outra tela tem alvos de 48 dp.
- **Evidência:** `.qa/shots/jorge/15-13-cardapio.png` vs `.qa/shots/jorge/40-36-editar-preco.png`
- **Frequência:** sempre

### [P2] Voltar com "Novo produto" aberto perde o que foi digitado e sai do Cardápio
- **Onde:** Cardápio → "+"
- **Passos:** 1. Tocar em "+". 2. Digitar o nome "X-Salda". 3. Botão voltar do Android.
- **Esperado:** Fechar só a folha, mantendo o rascunho, ou perguntar antes de descartar.
- **Aconteceu:** Fechou a folha, voltou para o Início da loja e o texto digitado se perdeu.
- **Evidência:** `.qa/shots/jorge/21-17-voltar-folha.png` (painel, em vez do Cardápio).
- **Frequência:** sempre

### [P2] Sem internet, a tela de Pedidos não avisa nada
- **Onde:** Pedidos
- **Passos:** 1. Pedidos aberto. 2. Perder a conexão por 8 s.
- **Esperado:** Uma faixa "Sem conexão: pedidos novos podem não chegar", como o checkout do cliente já faz (R1-16).
- **Aconteceu:** A lista continua igual, sem nenhum sinal.
- **Evidência:** `.qa/shots/jorge/39-35-offline-pedidos.png`
- **Frequência:** uma vez

### [P2] Painel não mostra que a loja está fechada
- **Onde:** Início (painel)
- **Aconteceu:** Com a loja fechada e salva, o painel fica idêntico, sem nenhum selo "Loja fechada". É fácil esquecer de reabrir.
- **Evidência:** `.qa/shots/jorge/28-23-painel-loja-fechada.png`
- **Frequência:** sempre

### [P2] Cancelamento automático não explica o motivo para o lojista
- **Onde:** Pedidos
- **Aconteceu:** Os pedidos #9 e #11 foram cancelados por passar dos 5 min sem aceite. O cliente lê "A loja não aceitou o pedido a tempo", mas o lojista vê só "Pedido encerrado.". Já o #10, um PIX que nunca foi pago nem chegou à loja, aparece para o lojista como CANCELADO no meio dos pedidos.
- **Evidência:** `.qa/shots/jorge/07-05-aceito.png`
- **Frequência:** sempre

### [P2] Aba ativa do menu inferior ilegível (branco sobre ciano)
- **Onde:** menu inferior do lojista, em todas as telas
- **Aconteceu:** O rótulo da aba marcada (Início/Pedidos/Cardápio/Ajustes) tem contraste 1,8. O contador "N HOJE" de Pedidos tem 2,09.
- **Evidência:** `.qa/shots/jorge/02-02-painel.png`
- **Frequência:** sempre

### [P3] "Vendas registradas" demora a incluir o pedido entregue e não abre relatório
- **Onde:** Início
- **Aconteceu:** Logo após a entrega do #12 (R$ 38,90), o painel continuava em R$ 108,00, mesmo voltando ao Início. Algum tempo depois mostrou R$ 146,90, que é o valor correto (2 vendas manuais de R$ 108 + o pedido). Tocar no valor não abre nenhuma lista nem relatório de vendas.
- **Frequência:** uma vez (o atraso)

### [P3] Polimento no tablet e alvos pequenos
- No tablet tudo fica numa coluna de cerca de 400 px no centro. As formas decorativas passam por cima do texto do Catálogo ("para os clientes").
- Aceitar pedido (129×40), Recusar (75×40), Chamar motoboy (147×40), chips de pagamento (37 px de altura) e os interruptores de Delivery/Retirada (40×20) ficam abaixo de 48 dp. O "+" do Cardápio não tem rótulo.
- Não há filtro entre pedidos ativos e encerrados; os cancelados ficam no meio dos ativos.
- **Evidência:** `.qa/shots/jorge/03-03-pedidos.png`

## Reverificação de correções
- R1-03: confirmado. Anúncios mostram "3 créditos" e não há opção de comprar créditos ou pagar por PIX no app · `.qa/shots/jorge/32-27-anuncio-sem-ia.png`
- R1-08: confirmado. O motoboy recebe "Falta o pagamento: receba o dinheiro e toque em 'Recebi o dinheiro'" e depois conclui a entrega · passo-21/22
- R1-10: confirmado. A loja mostra "Motoboy 3 a caminho da loja" e depois "Motoboy 3 chegou às 18:04", sem "Chamar motoboy" · `.qa/shots/jorge/12-10-loja-motoboy-a-caminho.png`, `13-11-loja-motoboy-chegou.png`
- R1-26: confirmado. Após o aceite do motoboy, a loja não fica mais em "Procurando motoboy" · `.qa/shots/jorge/12-10-loja-motoboy-a-caminho.png`
- R1-21: confirmado como descrito (não há tela de estoque; só disponível/esgotado) · `.qa/shots/jorge/15-13-cardapio.png`
- R1-25: confirmado. Os campos de produto têm rótulo (o campo "Preço (R$)" foi achado pelo rótulo) · `.qa/shots/jorge/40-36-editar-preco.png`
- R1-31: confirmado. O voltar fechou só o assistente e ficou no painel · `.qa/shots/jorge/35-30-assistente.png`
- R1-52: confirmado. O cliente viu "Pedido aceito" e "A caminho" logo após cada ação da loja · `.qa/shots/cli1/07-lista-apos-aceite.png`
- R1-20: não verificável. Os produtos dos dados de exemplo não têm foto.
- R1-22: não se aplica. A loja já está aprovada.

## Prontidão Google Play
- **Pré-lançamento:** 15 telas auditadas · alvos <48dp: 91 registros (≈12 controles distintos reais, listados no P3) · sem rótulo: 2 ("+" do Cardápio e "+" de Clientes) · contraste: 61 registros, reais nas folhas Novo produto/Registrar venda, Anúncios, Clientes e aba ativa · crashes: 0 · 5xx: 0 (um 400 esperado ao gerar anúncio sem IA). A primeira abertura levou 16 s, a carga de desenvolvimento já conhecida no R1-40.
- **Core app quality:** voltar: problema (com a folha Novo produto aberta, perde o rascunho e sai do Cardápio; nas abas leva ao Início, ok) · girar: ok (o pedido em preparo se manteve) · segundo plano/reabrir: ok · permissões: nenhuma pedida no fluxo do lojista ("Tirar foto" não foi tocado) · sem internet: sem aviso na tela de Pedidos.
- **Políticas:** excluir conta em Ajustes → Minha conta → "Excluir minha conta" · privacidade em Minha conta → "Termos e privacidade" (LGPD) · dados pedidos: nome, e-mail, telefone/WhatsApp, CEP/endereço e ponto no mapa da loja, chave PIX, CNPJ e responsável (do cadastro), fotos de produto · bens digitais: créditos de anúncio são exibidos, mas não há compra no app · denúncia de conteúdo: não vi conteúdo de usuários na área do lojista, e não há como responder ou denunciar avaliação nessa área.

## O que funcionou bem
- Pedido novo apareceu sozinho em menos de 8 s, sem recarregar, e mudou para Entregue sem ação do lojista.
- Fluxo Aceitar → Começar preparo → Marcar como pronto → Procurando motoboy é claro, com um botão por vez; o cliente acompanha cada etapa.
- O cartão do pedido traz itens, ponto da carne, endereço, forma de pagamento e "Aceite em até 5 min".
- Pausar um produto faz o cliente ver "Esgotado" na hora; "Pausar por um tempo" (15/30/60 min) é útil.
- Os textos de Ajustes explicam cada campo em português simples.
- Assistente e anúncio sem IA falham com educação, oferecem atalhos e não gastam crédito.
- A tela de editar produto (`/seller/catalog`) está correta no escuro e com alvos de 48 dp.

```json
{"persona":"11-lojista-operacao","completed":true,"rechecks":[{"id":"R1-03","result":"confirmado"},{"id":"R1-08","result":"confirmado"},{"id":"R1-10","result":"confirmado"},{"id":"R1-26","result":"confirmado"},{"id":"R1-21","result":"confirmado"},{"id":"R1-25","result":"confirmado"},{"id":"R1-31","result":"confirmado"},{"id":"R1-52","result":"confirmado"}],"findings":[{"severity":"P1","title":"Recusar cancela o pedido na hora, sem confirmação nem desfazer","screen":"pedidos","area":"fluxo"},{"severity":"P1","title":"Loja aberta/fechada só vale após Salvar configurações no fim da página","screen":"ajustes","area":"fluxo"},{"severity":"P2","title":"Folhas Novo produto e Registrar venda claras e ilegíveis no modo escuro","screen":"cardápio / registrar venda","area":"tema"},{"severity":"P2","title":"Estúdio de anúncios com cartões brancos e nome ilegível no escuro","screen":"anúncios","area":"tema"},{"severity":"P2","title":"Total do fiado ilegível em Meus clientes","screen":"clientes","area":"tema"},{"severity":"P2","title":"Aba Cardápio não edita preço; edição escondida em Minha conta","screen":"cardápio","area":"fluxo"},{"severity":"P2","title":"Voltar com Novo produto aberto perde o rascunho e sai do Cardápio","screen":"cardápio","area":"fluxo"},{"severity":"P2","title":"Pedidos sem aviso de sem internet","screen":"pedidos","area":"erro"},{"severity":"P2","title":"Painel não indica loja fechada","screen":"painel","area":"fluxo"},{"severity":"P2","title":"Cancelamento automático sem motivo para o lojista; PIX não pago aparece como cancelado","screen":"pedidos","area":"texto"},{"severity":"P2","title":"Rótulo da aba ativa com contraste 1,8","screen":"menu inferior","area":"acessibilidade"},{"severity":"P3","title":"Vendas do painel demoram a incluir pedido entregue e não abrem relatório","screen":"painel","area":"dados"},{"severity":"P3","title":"Tablet em coluna estreita, alvos <48dp e sem filtro de pedidos ativos","screen":"pedidos / cardápio","area":"layout"}],"play":{"screens":15,"touchTarget":12,"contentLabel":2,"contrast":6,"crash":0,"backOk":false,"rotateOk":true,"resumeOk":true,"deleteAccount":"Ajustes → Minha conta → Excluir minha conta","privacyPolicy":"Ajustes → Minha conta → Termos e privacidade","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","telefone/WhatsApp","CEP e endereço da loja","localização da loja no mapa","chave PIX","CNPJ","dados do responsável","fotos de produto"]}}
```