# Relatório QA — 06-cliente-acessibilidade

**Persona:** Marcos, 39, baixa visão, fonte grande e leitor de tela · **Dispositivo:** phone (fonte 1,5×) · **Tema:** dark/classic
**Cobertura:** Fiz a missão inteira: apresentação, localização, dicas da home, cadastro de cliente com erro e correção, perfil, endereço, loja, produto, sacola e checkout até o pedido confirmado e o acompanhamento. No meio da missão o ambiente local caiu e o banco foi recriado, então a conta que eu tinha criado sumiu. Continuei logado como o cliente de exemplo `u1`. Usei rota direta só para reabrir o app na tela em que eu estava depois de cada script. Não testei o PIX (escolhi Dinheiro) nem o voltar do navegador na aba Perfil (R1-50).

## Achados

### [P2] Opções escolhidas não são anunciadas como selecionadas
- **Onde:** /product/1 (Ponto da carne, Adicionais), /checkout (Entregar, Padrão/Flash, gorjeta, forma de pagamento), /register (caixa de aceite dos termos)
- **Passos:** 1. Abrir um produto. 2. Marcar "Ao ponto" e "Bacon". 3. Ler `aria-checked` / `aria-selected` dos controles.
- **Esperado:** o leitor diz "marcado" ou "selecionado" na opção escolhida.
- **Aconteceu:** os radios e checkboxes têm o papel certo, mas `aria-checked` fica vazio mesmo marcados. No checkout, os botões de escolha não têm estado nenhum. Pela tela dá para ver (a soma inclui o Bacon), pelo leitor não. Pelo código, os radios usam só `selected` (`components/option-group-picker.tsx:51`). Não testei com TalkBack em aparelho.
- **Evidência:** `.qa/shots/marcos/36-22-opcoes.png` + Ao ponto e Bacon aparecem marcados, mas o DOM mostra `radio:null` e `checkbox:null`.
- **Frequência:** sempre

### [P2] Apresentação com fonte grande esconde o texto de cada página
- **Onde:** /onboarding, páginas 1 a 4
- **Passos:** 1. Abrir o app novo com fonte 1,5×. 2. Ler cada página. 3. Tentar rolar.
- **Esperado:** a frase explicativa aparece inteira ou dá para rolar até ela.
- **Aconteceu:** o botão Continuar cobre a frase e a tela não rola. Além disso, o título pequeno "ACOMPANHE" tem contraste 1,54 e "PEÇA"/"SEU PEDIU" têm 3,58.
- **Evidência:** `.qa/shots/marcos/03-02-onb2.png` + a frase corta em "Atualizações em tempo real e"; `05-02-onb4.png` mostra o mesmo.
- **Frequência:** sempre

### [P2] "Entregar em" no topo da home não faz nada no web (R1-38 segue parcial)
- **Onde:** /, cabeçalho
- **Passos:** 1. Estar logado e sem endereço. 2. Tocar em "Escolher onde entregar".
- **Esperado:** abre a escolha de endereço ou mostra um aviso.
- **Aconteceu:** nada acontece e nenhum aviso aparece.
- **Evidência:** `.qa/shots/marcos/17-10-endereco-1.png` + a tela fica igual depois do toque.
- **Frequência:** sempre

### [P2] "Adicionar endereço" fica apagado sem dizer o que falta
- **Onde:** /account/addresses
- **Passos:** 1. Preencher CEP, destinatário e número. 2. Tocar em Adicionar endereço.
- **Esperado:** o app diz que falta marcar o ponto no mapa.
- **Aconteceu:** o botão fica desativado (`aria-disabled=true`) e só libera depois de "Ver no mapa". Esse é o mesmo padrão que o R1-12 corrigiu no cadastro.
- **Evidência:** `.qa/shots/marcos/24-14-endereco-salvo.png` + botão apagado com todos os campos preenchidos.
- **Frequência:** sempre

### [P2] Textos cortados ou quebrados no meio com fonte grande
- **Onde:** home ("Pratos perto de você"), /account/payment-methods, endereço (Rua/Cidade)
- **Passos:** abrir essas telas com fonte 1,5×.
- **Esperado:** o texto quebra entre palavras.
- **Aconteceu:**
  - Na home, os cartões mostram só "X-Bur…" e "Loja Sim…".
  - Em Pagamentos, as palavras quebram no meio: "Disponí / vel", "Preferê / ncia", "pagame / nto".
  - No endereço, os campos mostram "Avenid" e "São Pau".
- **Evidência:** `.qa/shots/marcos/10-06-home-rolada.png`, `20-12-pagamentos.png`, `22-13-endereco-preenchido.png`
- **Frequência:** sempre

### [P2] Botões de gorjeta estreitos
- **Onde:** /checkout
- **Passos:** rolar até "Gorjeta para a entrega".
- **Esperado:** alvos de pelo menos 48 dp, com texto legível.
- **Aconteceu:** os botões têm 40×46 e o "R$ 2,00" quebra em duas linhas.
- **Evidência:** `.qa/shots/marcos/44-24-checkout-3.png`
- **Frequência:** sempre

### [P2] Dica da home: "Pular" sobre as bolinhas e "Próximo" com contraste baixo
- **Onde:** / (DICA 1 DE 6)
- **Passos:** pular a apresentação e chegar na primeira dica.
- **Esperado:** controles legíveis, sem nada sobreposto.
- **Aconteceu:** o "Pular" fica em cima das bolinhas de progresso e o "Próximo" tem contraste 2,88. Os dois botões têm 44 de altura.
- **Evidência:** `.qa/shots/marcos/08-05-depois-local.png`
- **Frequência:** sempre

### [P3] Texto de mercado num pedido de lanche
- **Onde:** /checkout, "Como receber?"
- **Passos:** pedir um X-Burguer e ler o bloco.
- **Esperado:** texto sobre entrega de restaurante.
- **Aconteceu:** diz "Compras de mercado entram na rota Pediu Entregas: o mercado separa…".
- **Evidência:** `.qa/shots/marcos/42-24-checkout-1.png`
- **Frequência:** sempre

### [P3] Polimento de layout com fonte grande
- **Onde:** várias telas
- **Aconteceu:**
  - Os botões de papel no cadastro ficam apertados (`12-07-cadastro-1.png`).
  - O link "Ler a Política de privacidade" passa da borda do cartão (`14-08-cadastro-erro.png`).
  - O aviso "foi para a sacola" fica com uma palavra por linha (`37-22-apos-adicionar.png`).
  - Na sacola, o nome do item quebra em "X- / Burguer" (`38-23-sacola.png`).
  - Os botões do "Pedido confirmado" encostam nas bordas da tela (`50-27-sucesso.png`).
  - O Perfil abre já rolado, com o título cortado (`11-06-perfil-visitante.png`).
- **Frequência:** sempre

### [P3] Alvos de 44 a 45 dp
- **Onde:** vários
- **Aconteceu:** ficam abaixo de 48: o Voltar da tela de localização, "Quero vender no Pediu", "Ler os Termos de uso", "Ler a Política de privacidade", "Ver sacola" no aviso e "Excluir minha conta" (45).
- **Frequência:** sempre

### [P3] Itens do Perfil com nome falado sem pausa
- **Onde:** /?tab=profile
- **Aconteceu:** o rótulo acessível junta título e explicação sem espaço, como "Meus pedidosAcompanhe o que você pediu". Visto no web; no aparelho com TalkBack não conferi.
- **Frequência:** sempre

### [P3] Prazo diferente entre home e loja (R1-39 segue parcial)
- **Onde:** home e /store
- **Aconteceu:** a home mostra "10–20 min" e a loja mostra "10 min". Depois da recriação dos dados, a loja mostrou "27 min".
- **Evidência:** `.qa/shots/marcos/30-17-loja.png`
- **Frequência:** sempre

### [P3] Reabrir o app no meio da apresentação volta para a página 1
- **Onde:** /onboarding
- **Aconteceu:** fechei o app na tela de localização e, ao reabrir, voltei para a primeira página.
- **Frequência:** uma vez

## Reverificação de correções
- R1-01: confirmado · Termos e privacidade aparecem no Perfil e no cadastro, com aceite obrigatório · `.qa/shots/marcos/15-08-cadastro-corrigido.png`
- R1-04: confirmado · Cancelar pedido pede confirmação (diálogo do navegador) · `.qa/shots/marcos/54-28-cancelar-confirma.png`
- R1-12: confirmado · "Falta o @ no e-mail (ex.: nome@gmail.com)." · `.qa/shots/marcos/14-08-cadastro-erro.png`
- R1-13: confirmado · o grupo fica contornado em vermelho e aparece um aviso lido pelo leitor (`aria-live`) · `.qa/shots/marcos/34-19-adicionar-sem-escolha.png`
- R1-14: confirmado · voltar de Pagamentos cai no Perfil · `.qa/shots/marcos/20-12-pagamentos.png`
- R1-15: confirmado · a barra de baixo cabe inteira com fonte 1,5× · `.qa/shots/marcos/09-06-home.png`
- R1-17: confirmado · −/+ com 48×48 e Remover com 70×48 · `.qa/shots/marcos/38-23-sacola.png`
- R1-18: parcial, voltou em parte · papéis e rótulos estão certos, mas radios, checkboxes e botões de escolha não anunciam o estado · `.qa/shots/marcos/36-22-opcoes.png`
- R1-25: confirmado · todos os campos do cadastro e do endereço têm rótulo · `.qa/shots/marcos/13-07-cadastro-form.png`
- R1-34: confirmado · igual ao R1-04
- R1-38: segue parcial · o topo da home no web não faz nada; o aviso "Endereço salvo" não apareceu para mim · `.qa/shots/marcos/17-10-endereco-1.png`
- R1-39: segue parcial · prazo diferente entre home e loja · `.qa/shots/marcos/30-17-loja.png`
- R1-44: confirmado · os exemplos em cinza são claramente diferentes dos valores digitados · `.qa/shots/marcos/21-12-enderecos.png`

## Prontidão Google Play
- **Pré-lançamento:** 40 telas auditadas · alvos <48dp: 29 marcações (cerca de 10 reais: gorjeta 40×46, botões de 44 e "Excluir minha conta" com 45; as abas de baixo com 46–47 de largura e 76 de altura são limítrofes) · sem rótulo: 0 · contraste: 15 marcações, 5 reais (ACOMPANHE 1,54; Próximo 2,88; PEÇA e SEU PEDIU 3,58; VENDA 4,4; o resto é o "p" do mascote e emoji) · crashes: 0. Houve um 5xx? Não, nenhum; só um 400 ao confirmar o pedido.
- **Core app quality:** voltar ok · girar ok (sacola mantida) · segundo plano/reabrir ok (sacola mantida) · permissões ok (a tela de localização explica antes de pedir)
- **Políticas:** excluir conta em Perfil > "Excluir minha conta" · privacidade em Perfil > "Termos e privacidade" e no cadastro · dados pedidos: nome, e-mail, telefone, senha, endereço com CEP e ponto no mapa, localização (opcional) · bens digitais: nenhum visto · denúncia de conteúdo: não testada, fora da missão

## O que funcionou bem
- As mensagens de erro do cadastro e do produto dizem exatamente o que falta, e a do produto é lida pelo leitor.
- A barra de baixo, o perfil, a sacola e o checkout cabem bem com fonte 1,5×. Os botões principais têm 54 dp.
- Todos os campos e botões de ícone têm nome falado ("Diminuir X-Burguer", "Buscar no cardápio", "Fechar").
- A sacola sobrevive a girar a tela, ir para segundo plano e reabrir o app.
- O acompanhamento do pedido mostra a linha do tempo e o código do motoboy em letra grande.

```json
{"persona":"06-cliente-acessibilidade","completed":true,"rechecks":[{"id":"R1-01","result":"confirmado"},{"id":"R1-04","result":"confirmado"},{"id":"R1-12","result":"confirmado"},{"id":"R1-13","result":"confirmado"},{"id":"R1-14","result":"confirmado"},{"id":"R1-15","result":"confirmado"},{"id":"R1-17","result":"confirmado"},{"id":"R1-18","result":"voltou"},{"id":"R1-25","result":"confirmado"},{"id":"R1-34","result":"confirmado"},{"id":"R1-38","result":"voltou"},{"id":"R1-39","result":"voltou"},{"id":"R1-44","result":"confirmado"}],"findings":[{"severity":"P2","title":"Opções escolhidas não são anunciadas como selecionadas","screen":"produto/checkout/cadastro","area":"acessibilidade"},{"severity":"P2","title":"Apresentação com fonte grande esconde o texto de cada página","screen":"onboarding","area":"layout"},{"severity":"P2","title":"Entregar em no topo da home não faz nada no web","screen":"home","area":"fluxo"},{"severity":"P2","title":"Adicionar endereço fica apagado sem dizer o que falta","screen":"endereços","area":"fluxo"},{"severity":"P2","title":"Textos cortados ou quebrados no meio com fonte grande","screen":"home/pagamentos/endereços","area":"layout"},{"severity":"P2","title":"Botões de gorjeta estreitos","screen":"checkout","area":"acessibilidade"},{"severity":"P2","title":"Dica da home: Pular sobre as bolinhas e Próximo com contraste baixo","screen":"home","area":"acessibilidade"},{"severity":"P3","title":"Texto de mercado num pedido de lanche","screen":"checkout","area":"texto"},{"severity":"P3","title":"Polimento de layout com fonte grande","screen":"várias","area":"layout"},{"severity":"P3","title":"Alvos de 44 a 45 dp","screen":"várias","area":"acessibilidade"},{"severity":"P3","title":"Itens do Perfil com nome falado sem pausa","screen":"perfil","area":"acessibilidade"},{"severity":"P3","title":"Prazo diferente entre home e loja","screen":"loja","area":"texto"},{"severity":"P3","title":"Reabrir o app no meio da apresentação volta para a página 1","screen":"onboarding","area":"fluxo"}],"play":{"screens":40,"touchTarget":29,"contentLabel":0,"contrast":15,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil > Excluir minha conta","privacyPolicy":"Perfil > Termos e privacidade; cadastro","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","telefone","senha","endereço com CEP","ponto no mapa","localização (opcional)"]}}
```