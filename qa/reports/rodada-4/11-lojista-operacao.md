# Relatório QA — 11-lojista-operacao

**Persona:** Seu Jorge, 55, dono de lanchonete movimentada · **Dispositivo:** tablet · **Tema:** escuro/ocean
**Commit testado:** `a8b67e0`
**Cobertura:** Missão completa.
- **Pedidos:** 5 pedidos feitos pela tela do cliente, com 4 contas de cliente. Um deles foi PIX e, como esperado, não chegou à loja.
- **Lojista:** aceitei pedidos e recusei um com motivo, trocando de ideia no meio. Passei por preparo, pronto e chamar motoboy. O motoboy do world entregou com o código e dinheiro. Também testei:
  - pedido novo chegando sem recarregar;
  - ação sem internet;
  - Vendas, pausar produto e editar preço (errei e corrigi);
  - rascunho de Novo produto ao voltar e Registrar venda;
  - fechar e reabrir a loja, Excluir conta com pedido em andamento;
  - Anúncios sem chave de IA, Clientes, girar a tela e segundo plano.
- **Reinício do contêiner:** o worker reiniciou no meio da missão. O `qa-stack.sh` recriou os dados com novo prefixo (`sim-fab01e`, Loja Simulada 1) e segui do Cardápio em diante.
- **Metro:** na primeira subida, o Metro falhou no cache do NativeWind duas vezes. Reiniciei com o comando do runbook e funcionou.
- **Rotas diretas:** usei `/store/1` e `/order/track?orderId=7` para simular a abertura de um link ou notificação do lado do cliente.

## Achados

### [P3] Ao voltar dos Ajustes para o Início, o painel abre rolado e esconde o aviso "Loja fechada"
- **Onde:** abas do lojista, de Ajustes para Início.
- **Passos:**
  1. Feche a loja em Ajustes.
  2. Role Ajustes até o fim.
  3. Toque na aba Início.
- **Esperado:** o Início abre no topo, mostrando o selo e o cartão "Loja fechada · Abrir a loja agora".
- **Aconteceu:** o Início abre rolado (scrollTop 272), a partir de "0 pedidos pendentes". O cartão de loja fechada fica fora da tela. Parece que a rolagem é compartilhada entre as abas no web; não verifiquei no celular.
- **Evidência:** `.qa/shots/jorge/24-painel-fechada.png` mostra o painel começando nos números, sem o cartão; `.qa/shots/jorge/25-painel-fechada-topo.png` mostra o mesmo painel aberto do zero, com o cartão.
- **Frequência:** sempre (2 de 2).

### [P3] Títulos dos campos colados nas caixas nas folhas Novo produto e Registrar venda
- **Onde:** Cardápio, botão "+", e Início, Registrar venda.
- **Passos:**
  1. Abra a folha Novo produto.
  2. Abra a folha Registrar venda.
- **Esperado:** um respiro entre o título e o campo.
- **Aconteceu:** os títulos encostam nas caixas, sem respiro:
  - "DESCRIÇÃO (OPCIONAL)" quase toca a caixa;
  - "VALOR DA VENDA" e a dica ficam espremidos;
  - "FORMA DE PAGAMENTO" encosta nos chips.
- **Evidência:** `.qa/shots/jorge/20-novo-produto.png` e `.qa/shots/jorge/21-registrar-venda.png`.
- **Frequência:** sempre.

### [P3] Preço no cartão do pedido não diz se é de cada item (incerto)
- **Onde:** Pedidos do lojista.
- **Passos:** 1. Receba um pedido com 2 unidades do mesmo item.
- **Esperado:** "2× Batata frita · R$ 17,00 cada", como a sacola do cliente já mostra.
- **Aconteceu:** aparece "2× Batata frita (Loja Simulada 2) · R$ 17,00", sem "cada". Dá para achar que as duas custam 17 no total.
- **Evidência:** `.qa/shots/jorge/03-pedidos.png`, pedido #7.
- **Frequência:** sempre.

## Reverificação de correções
- **R3-06:** confirmado.
  - Em Ajustes, Delivery, Retirada e Loja aberta são switches da linha inteira (692×66), com o estado ligado/desligado anunciado.
  - No cardápio, cada "disponível" é um switch de 56×48 com estado (vira false ao pausar).
  - Não sobrou switch interno sem rótulo.
  - `.qa/shots/jorge/22-ajustes.png`, `.qa/shots/jorge/17-produto-pausado.png`
- **R2-39** (parte do lojista): confirmado junto com o R3-06.
- **R3-07:** confirmado.
  - Os motivos da recusa formam o grupo "Motivo da recusa", e só o escolhido fica marcado.
  - Em Anúncios, os grupos "Produto do anúncio" e "Clima do anúncio" marcam a escolha (a batata ficou marcada).
  - `.qa/shots/jorge/05-recusar-escolhido.png`, `.qa/shots/jorge/31-anuncio-sem-ia.png`
- **R3-08:** confirmado. Vendas mostra "R$ 34,00 da loja", com "Total R$ 40,00, inclui entrega de R$ 6,00", e o topo diz "Fora desse valor: R$ 6,00". O painel também mostra R$ 34,00. `.qa/shots/jorge/15-vendas.png`
- **R3-09:** confirmado.
  - O texto explica que a loja fecha e sai do Pediu com o cardápio e que os pedidos antigos ficam no histórico.
  - Com 1 pedido em andamento, o botão fica desativado e aparece o aviso "Entregue ou recuse antes de excluir…".
  - `.qa/shots/jorge/29-excluir-tela.png`
- **R3-10:** confirmado.
  - Sem internet, "Começar preparo" mostra o alerta "Sem conexão… O pedido não mudou. Confira sua rede e toque de novo."
  - A conexão voltou, esperei 8 s, e o pedido continuou "Aceito".
  - `.qa/shots/jorge/10-offline-toast.png`, `.qa/shots/jorge/08-online-de-novo.png`
- **R3-11:** confirmado. Nenhum controle abaixo de 48 dp no formulário de edição, na folha Novo produto nem em Registrar venda. `.qa/shots/jorge/18-editar-produto.png`, `.qa/shots/jorge/20-novo-produto.png`, `.qa/shots/jorge/21-registrar-venda.png`
- **R3-12:** confirmado. Depois de "Salvar alterações", volta para a aba Cardápio com o preço novo (R$ 32,50). `.qa/shots/jorge/19-depois-salvar.png`
- **R3-13:** continua Pendente, como já registrado. Só existe Disponível/Esgotado; o estoque não baixa com a venda.
- **R3-14:** confirmado na parte do lojista.
  - O emoji segue a categoria (🍰 só em Doces, 🍽️ em Porções).
  - A categoria do produto novo já vem preenchida com "Lanches".
  - O botão de recusar desativado diz "Escolha um motivo"; com "Outro motivo", diz "Escreva o motivo".
  - As partes do motoboy (oferta expirada, botão Aceitar escondido pelas abas) não foram checadas a fundo; o Aceitar funcionou normal no celular.
  - `.qa/shots/jorge/16-cardapio.png`, `.qa/shots/jorge/04-recusar-folha.png`
- **Reconfirmados de passagem:**
  - R2-05: recusa com folha e motivo. `.qa/shots/jorge/05-recusar-escolhido.png`
  - R2-06: loja fecha no toque, sem salvar. `.qa/shots/jorge/23-loja-fechada-ajustes.png`
  - R2-44: o rascunho "Misto quente" sobreviveu ao voltar.
  - R2-45: faixa de sem conexão. `.qa/shots/jorge/07-offline-preparo.png`
  - R2-46: selo e cartão de loja fechada. `.qa/shots/jorge/25-painel-fechada-topo.png`
  - R2-47: motivo do cancelamento nos encerrados. `.qa/shots/jorge/06-encerrados.png`
  - R2-41: Estúdio de anúncios legível no escuro.

## Prontidão Google Play
- **Pré-lançamento:**
  - 14 telas auditadas.
  - Alvos menores que 48 dp: 0. Sem rótulo: 0. Crashes: 0. Erros 5xx: 0.
  - Contraste: 9 apontamentos, todos falso positivo: são os emojis dos produtos no Cardápio e na folha Novo produto, que não são texto.
  - O console mostrou um 400 ao gerar anúncio sem chave de IA. É esperado, e o app avisa com educação.
- **Core app quality:**
  - Voltar: ok. Fecha só a folha aberta; de Vendas e da aba Pedidos, volta ao painel.
  - Girar: ok.
  - Segundo plano e reabrir: ok. O pedido pendente e a lista continuaram iguais.
  - Permissões: o lojista não pediu nenhuma. A localização só é pedida ao motoboy durante a entrega, com explicação.
- **Políticas:**
  - Excluir conta: Ajustes → Minha conta → Excluir minha conta.
  - Privacidade: Minha conta → Termos e privacidade (LGPD).
  - Dados pedidos ao lojista: nome da loja, WhatsApp, CEP e endereço com pino no mapa, chave PIX (CPF, celular ou e-mail), foto de produto (câmera ou galeria) e senha.
  - Bens digitais: "créditos" do Estúdio de anúncios (3 créditos, "cada imagem usa 1 crédito"). Não vi como comprar créditos no app; se for vendido dentro do app, precisa do faturamento do Google Play.
  - Denúncia de conteúdo: não está na minha área (vi só o atalho "Avaliações" no painel, sem abrir).

## O que funcionou bem
- **Tempo real:** os cartões trocaram de status na tela sem recarregar em todos os passos. Um pedido novo levou cerca de 10 a 15 s para aparecer. O cliente viu "Um motoboy aceitou" na hora.
- **Recusa:** a folha de recusa é clara, avisa "Não dá para desfazer" e o motivo aparece para o cliente e nos encerrados.
- **Vendas:** a parte da loja e a da entrega estão separadas e explicadas.
- **Cardápio:** editar, pausar e voltar ficou fluido, e o produto pausado some do Estúdio de anúncios.
- **Modo escuro:** todas as telas do lojista estão legíveis no escuro com o tema ocean.

```json
{"persona":"11-lojista-operacao","completed":true,"rechecks":[{"id":"R3-06","result":"confirmado"},{"id":"R2-39","result":"confirmado"},{"id":"R3-07","result":"confirmado"},{"id":"R3-08","result":"confirmado"},{"id":"R3-09","result":"confirmado"},{"id":"R3-10","result":"confirmado"},{"id":"R3-11","result":"confirmado"},{"id":"R3-12","result":"confirmado"},{"id":"R3-13","result":"pendente (não corrigido, como registrado)"},{"id":"R3-14","result":"confirmado (parte do lojista)"},{"id":"R2-05","result":"confirmado"},{"id":"R2-06","result":"confirmado"},{"id":"R2-44","result":"confirmado"},{"id":"R2-45","result":"confirmado"},{"id":"R2-46","result":"confirmado"},{"id":"R2-47","result":"confirmado"}],"findings":[{"severity":"P3","title":"Início abre rolado ao voltar dos Ajustes e esconde o cartão Loja fechada","screen":"início do lojista","area":"layout"},{"severity":"P3","title":"Títulos colados nos campos nas folhas Novo produto e Registrar venda","screen":"cardápio / registrar venda","area":"layout"},{"severity":"P3","title":"Preço do item no cartão do pedido sem 'cada' (incerto)","screen":"pedidos do lojista","area":"texto"}],"play":{"screens":14,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":"Ajustes → Minha conta → Excluir minha conta","privacyPolicy":"Minha conta → Termos e privacidade","digitalPurchases":["créditos do Estúdio de anúncios (não vi como comprar)"],"ugcReport":null,"dataCollected":["nome da loja","WhatsApp","CEP e endereço com pino no mapa","chave PIX (CPF/celular/e-mail)","foto de produto (câmera/galeria)","senha"]}}
```