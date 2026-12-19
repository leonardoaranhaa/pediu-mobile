# Relatório QA — 07-cliente-tablet-desktop

**Persona:** Família Souza, pede pelo tablet e pelo computador · **Dispositivo:** tablet (820×1180) e desktop (1280×800) · **Tema:** light/sunset
**Cobertura:** A jornada inteira foi feita nos dois tamanhos: apresentação, início, loja, produto, sacola, checkout, pedido confirmado, acompanhar, Meus pedidos e Perfil. No tablet foi o pedido #7, em dinheiro e com gorjeta. No desktop foi o pedido #8, em PIX, depois de tentar um cupom inválido. No desktop também testei Termos/Política, Excluir conta (só abri) e Sair da conta. Para subir o ambiente tive que reiniciar o Metro, porque o `qa-stack.sh` parou com "Failed to get the SHA-1 … web.css" e a web devolvia 500. Os toques do `lib.cjs` não funcionam no desktop, que não tem tela de toque. Por isso usei clique e rodinha de mouse com um helper meu em `.qa/07-cliente-tablet-desktop/mouse.cjs`. Rotas diretas usadas: `/order/success?...` para simular reabrir o app onde parou, e `/product/2` uma vez, só para entender por que um clique falhava no meu script.

## Achados

### [P2] A folha do prato é meio transparente e ocupa a largura toda
- **Onde:** Início → tocar/clicar num card de "Pratos perto de você"
- **Passos:** 1. Entrar no tablet ou no desktop. 2. Tocar no card "Açaí 500 ml".
- **Esperado:** Uma folha opaca, com a mesma largura da coluna do conteúdo (ou centralizada como janela no desktop).
- **Aconteceu:** A folha vai de uma borda à outra (1280 px no desktop) e o texto de trás aparece através dela ("Loja Simulada 1", "R$ 18,00", "Pedido vira ponto"). O link "Voltar" tem só 28 px de altura, e aparece um "· disponível agora" com um ponto sobrando no começo.
- **Evidência:** `.qa/shots/souza-desktop/08-desk-folha-produto.png` e `.qa/shots/souza-tablet/27-tablet-folha-prato.png`: o texto da tela de trás aparece dentro da folha.
- **Frequência:** sempre

### [P2] Os botões de baixo encostam nas bordas na tela de pedido confirmado / aguardando PIX
- **Onde:** `/order/success`
- **Passos:** 1. Confirmar um pedido no tablet ou no desktop.
- **Esperado:** Botões com a mesma margem lateral do resto da tela.
- **Aconteceu:** "Acompanhar pedido" e "Voltar ao início" vão de x=0 até a borda direita, e a borda arredondada fica cortada.
- **Evidência:** `.qa/shots/souza-tablet/23-tablet-pedido-feito.png` e `.qa/shots/souza-desktop/19-desk-pos-confirmar.png`: botões colados nas bordas.
- **Frequência:** sempre

### [P2] No desktop não dá para trocar o endereço pelo topo
- **Onde:** Início → "Entregar em …"
- **Passos:** 1. Clicar no endereço no topo da tela, pelo computador.
- **Esperado:** Abrir a escolha ou digitação de endereço.
- **Aconteceu:** Só aparece o aviso "Abra o Pediu no celular para usar o GPS", com um ícone de ✓ (de sucesso) numa mensagem que bloqueia. Pelo topo não há como digitar outro endereço.
- **Evidência:** `.qa/shots/souza-desktop/05-desk-sheet-endereco.png`: o aviso de GPS com ✓.
- **Frequência:** sempre

### [P3] As larguras não combinam entre as telas em tablet e desktop
- **Onde:** Abas (Início, Pedidos, Perfil) × telas empilhadas (login, loja, produto, sacola, checkout)
- **Aconteceu:** As abas ficam numa coluna de ~400 px no centro, e as outras telas esticam de ponta a ponta (até 1240 px). No produto, o − e o + da quantidade ficam a ~1150 px um do outro no desktop. Na loja, o nome do prato fica numa ponta e a foto na outra. O formulário de login ocupa a largura toda e diz "Neste celular". Os 4 botões de pagamento saem com larguras diferentes (350/386/371/365 px).
- **Evidência:** `.qa/shots/souza-desktop/03-desk-login.png`, `09-desk-loja.png`, `12-dbg-produto-roda.png`; `.qa/shots/souza-tablet/21-tablet-checkout-rolado.png`
- **Frequência:** sempre

### [P3] Enter não envia o login no computador
- **Onde:** `/login` no desktop
- **Passos:** 1. Digitar e-mail e senha. 2. Apertar Enter.
- **Esperado:** Entrar.
- **Aconteceu:** Nada acontece; é preciso clicar em "Entrar".
- **Evidência:** saída do passo-16 ("Enter NAO enviou"); depois o clique em Entrar funcionou com os mesmos dados.
- **Frequência:** sempre

### [P3] O carrossel "Pratos perto de você" não funciona com mouse
- **Onde:** Início no desktop
- **Passos:** 1. Arrastar a fileira com o mouse. 2. Usar Shift + rodinha.
- **Aconteceu:** A fileira não anda para o lado, e o arraste foi tratado como clique: abriu a folha do prato. Não há setas para ver os outros pratos.
- **Evidência:** `.qa/shots/souza-desktop/07-desk-carrossel.png`: a folha abriu depois de um arraste de 250 px.
- **Frequência:** sempre

### [P3] Cupom inválido apaga o Confirmar sem explicar ali
- **Onde:** Checkout no desktop
- **Passos:** 1. Aplicar "BEMVINDO10". 2. Rolar até o fim.
- **Aconteceu:** "Confirmar pedido" fica apagado, sem nenhuma mensagem perto dele; o motivo só aparece lá em cima. Aparece também o botão "Atualizar cotação", termo que soa técnico.
- **Evidência:** `.qa/shots/souza-desktop/18-desk-checkout-fim.png` e `17-desk-cupom-invalido.png`
- **Frequência:** sempre

### [P3] Pedido em PIX ainda não pago aparece como "Pedido recebido"
- **Onde:** `/order/track?orderId=8`
- **Aconteceu:** A tela anterior diz que a loja só recebe depois do PIX, mas o acompanhamento mostra "Pedido recebido" e não tem o quadro "Pagamento: aguardando", que o pedido em dinheiro mostrou.
- **Evidência:** `.qa/shots/souza-desktop/21-desk-acompanhar.png` × `.qa/shots/souza-tablet/24-tablet-acompanhar.png`
- **Frequência:** uma vez (só um pedido em PIX testado)

### [P3] Polimento em tablet e desktop
- Apresentação com um vazio enorme entre o texto e o botão no tablet (`01-tablet-abertura.png`).
- O aviso "foram para a sacola" cobre a seta de voltar por alguns segundos (`18-tablet-apos-adicionar.png`).
- Botões de Meus pedidos com 40 px de altura; gorjeta com 46 px; voltar da localização e −/+ do produto com 44 px.
- O rótulo "VENDA" amarelo tem contraste 4,02.
- Ao escolher Dinheiro, ninguém pergunta sobre troco, embora a política de privacidade cite "troco". Esse ponto é incerto.

## Reverificação de correções
- R1-01: confirmado. A política de privacidade abre e é legível pelo Perfil → Termos e privacidade · `.qa/shots/souza-desktop/27-desk-politica.png`
- R1-04: confirmado. No web, Sair pede confirmação ("Sair da conta? Você volta para a tela de entrada.") e leva ao login; Excluir abre um painel que pede senha · `.qa/shots/souza-desktop/28-desk-saiu.png`, `25-desk-sair.png`
- R1-13: confirmado. Sem escolher o ponto da carne aparece "Escolha Ponto da carne para continuar." · `.qa/shots/souza-tablet/16-tablet-produto-sem-escolha.png`
- R1-14: confirmado. O voltar de Termos e privacidade volta ao Perfil (`?tab=profile`) · saída do passo-23
- R1-17: confirmado. −/+ da sacola 48×48 e Remover 70×48 · `.qa/shots/souza-tablet/19-tablet-sacola.png`
- R1-38 (Parcial): continua parcial. No web ainda não dá para digitar endereço pelo topo (veja o achado P2) · `.qa/shots/souza-desktop/05-desk-sheet-endereco.png`
- R1-49: confirmado. Não há mais exemplo BEMVINDO10; o erro explica e oferece Remover · `.qa/shots/souza-desktop/17-desk-cupom-invalido.png`
- R1-50 (Parcial): "Continuar escolhendo" volta à loja (confirmado). O voltar do navegador na aba Perfil ainda fecha o app, como já anotado · saída do passo-15
- P-10: confirmado. Aparece a barra "foram para a sacola" com Ver sacola · `.qa/shots/souza-tablet/18-tablet-apos-adicionar.png`

## Prontidão Google Play
- **Pré-lançamento:** 38 telas auditadas (21 tablet, 17 desktop) · alvos <48dp: 19 (reais: botões de Meus pedidos 40 px, gorjeta 46 px, "Voltar" da folha 28 px, voltar/−/+ 44 px) · sem rótulo: 0 · contraste: 4 (3 são "Pular" sobre foto vermelha, falso positivo; 1 real: "VENDA" 4,02) · crashes: 0 · 5xx: 0. Só o 401 esperado de getMe como visitante. A primeira abertura levou 15,6 s (bundle de desenvolvimento, como no R1-40).
- **Core app quality:** voltar ok, exceto na aba Perfil no web, que fecha (R1-50) · girar ok (no produto, as escolhas e o preço ficaram) · segundo plano/reabrir ok (a sacola sobreviveu ao fechar e reabrir; o checkout manteve gorjeta e pagamento) · permissões ok (a localização é explicada antes; no web não é pedida)
- **Políticas:** excluir conta em Perfil → "Excluir minha conta" (pede senha) · privacidade em Perfil → Termos e privacidade → Política de privacidade (LGPD) · dados pedidos: nome, e-mail, senha, endereço com ponto no mapa; a política cita também telefone, localização durante o pedido, troco e avaliações · bens digitais: nenhum visto na jornada do cliente · denúncia de conteúdo: não achei (não abri Avaliar pedido)

## O que funcionou bem
- Pedido completo nos dois tamanhos, sem erro de servidor nem crash.
- Erro de login, escolha obrigatória e cupom inválido têm mensagens claras.
- Girar o tablet e fechar e reabrir o app não perderam a sacola nem as escolhas.
- O acompanhamento mostra o código do motoboy grande e as etapas são claras; a tela do PIX explica bem a espera.
- O Perfil tem Termos, Política, Excluir conta e Sair fáceis de achar, e Sair funciona no web.

```json
{"persona":"07-cliente-tablet-desktop","completed":true,"rechecks":[{"id":"R1-01","result":"confirmado"},{"id":"R1-04","result":"confirmado"},{"id":"R1-13","result":"confirmado"},{"id":"R1-14","result":"confirmado"},{"id":"R1-17","result":"confirmado"},{"id":"R1-38","result":"voltou"},{"id":"R1-49","result":"confirmado"},{"id":"R1-50","result":"voltou"},{"id":"P-10","result":"confirmado"}],"findings":[{"severity":"P2","title":"Folha do prato translúcida e com largura total em tablet/desktop","screen":"início/folha do prato","area":"layout"},{"severity":"P2","title":"Botões de baixo encostam nas bordas na tela de pedido confirmado/aguardando PIX","screen":"order/success","area":"layout"},{"severity":"P2","title":"Desktop não permite trocar endereço pelo topo (só aviso de GPS com ícone de sucesso)","screen":"início","area":"fluxo"},{"severity":"P3","title":"Larguras inconsistentes: abas em coluna estreita, outras telas esticadas; −/+ e pagamentos desalinhados","screen":"login/loja/produto/checkout","area":"layout"},{"severity":"P3","title":"Enter não envia login no computador","screen":"login","area":"fluxo"},{"severity":"P3","title":"Carrossel de pratos não rola com mouse e arraste vira clique","screen":"início","area":"layout"},{"severity":"P3","title":"Cupom inválido desabilita Confirmar sem explicar perto; 'Atualizar cotação' é jargão","screen":"checkout","area":"texto"},{"severity":"P3","title":"PIX não pago aparece como 'Pedido recebido' no acompanhamento","screen":"acompanhar pedido","area":"texto"},{"severity":"P3","title":"Polimento: vazio na apresentação, aviso cobre voltar, alvos 40-46px, contraste VENDA 4,02, sem pergunta de troco","screen":"vários","area":"acessibilidade"}],"play":{"screens":38,"touchTarget":19,"contentLabel":0,"contrast":4,"crash":0,"backOk":false,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil → Excluir minha conta (pede senha)","privacyPolicy":"Perfil → Termos e privacidade → Política de privacidade (LGPD)","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","senha","telefone (política)","endereço com ponto no mapa","localização durante pedido (política)","forma de pagamento/troco","avaliações"]}}
```