# Relatório QA — 08-cliente-impaciente

**Persona:** Pedro, 19, toca em tudo rápido e com internet ruim · **Dispositivo:** phone (390×844) · **Tema:** light/classic
**Cobertura:** Fiz a missão inteira, em cerca de 40 minutos, sobre o ambiente que já estava no ar (API :3000, web :8081):
- Abri o app, toquei duas vezes em Pular e entrei no produto pela folha da home e pela página da loja, sem conta.
- Entrei na conta errando a senha antes.
- Toque duplo em Adicionar, com e sem conta.
- Checkout:
  - escolhi gorjeta e Dinheiro com troco, errando a gorjeta antes;
  - recarreguei, voltei no meio, girei a tela e fui para segundo plano;
  - confirmei offline e com toque triplo;
  - simulei internet ruim: o pedido chega ao servidor, mas a resposta se perde.
- Abri o mesmo pedido em duas janelas. A segunda foi aberta pelo link do pedido, com rota direta simulando um link.
- Cancelei offline e com toque duplo.
- Fiquei offline no acompanhamento enquanto a loja aceitava, e abri uma loja offline.
- Lojista: conferi se chegaram duplicados, aceitei pedido e vi os cancelados.
- Perfil e Sair da conta.

Notas do ambiente e do teste:
- Conta própria: `pedro08r3@example.test` (cliente) e lojista da Loja Simulada 2 (`sim-f0dd22-m1`). A conta e o endereço (com ponto no mapa) foram criados pela API local, porque o sandbox bloqueia CEP, geocodificação e tiles. O mock de rede `.qa/08-cliente-impaciente-r3/mock.cjs` (cópia do da persona 09) ficou carregado nas primeiras telas, mas nenhum fluxo usou CEP nem mapa.
- A "internet ruim" foi simulada no navegador do teste: na primeira chamada `orders.create`, a requisição vai ao servidor e a resposta é cortada (`connectionreset`).
- No fim, cancelei pela API local os pedidos de teste que ficaram pendentes (#12–#16), para não confundir os outros agentes.
- Não testei tablet nem fonte grande.

## Achados

### [P1] Resposta perdida no "Confirmar pedido": o app diz "não foi enviado", mas o pedido foi criado; ao sair do checkout ou recarregar e confirmar de novo, a loja recebe o pedido duplicado
- **Onde:** /checkout → Meus pedidos / Pedidos do lojista
- **Passos:**
  1. Sacola com 1 Batata frita (Loja Simulada 2) → Continuar o pedido → Dinheiro.
  2. Tocar em Confirmar pedido com internet ruim: o servidor recebe e cria o pedido, mas a resposta não chega ao celular.
  3. O app mostra "Sem conexão com a internet. Seu pedido ainda não foi enviado. Confira sua rede e toque em Confirmar pedido de novo."
  4. Voltar para a sacola (ou recarregar o checkout), tocar em Continuar o pedido e em Confirmar pedido de novo.
- **Esperado:** um pedido só. O segundo Confirmar deveria reaproveitar o primeiro, como acontece quando a pessoa fica na tela. A mensagem não deveria afirmar que o pedido não foi enviado quando não dá para saber.
- **Aconteceu:**
  - Saindo do checkout, ficaram dois pedidos em Dinheiro (#13 e #14, R$ 23,00 cada). Recarregando, aconteceu o mesmo (#15 e #16).
  - O lojista vê os dois como PENDENTE, com "Aceitar pedido" em cada um.
  - Quando a pessoa fica no checkout e toca de novo, não duplica (#12, mesma chave).
  - Pelo código, a chave de idempotência (`checkoutKey()` em `app/checkout.tsx:41`) vive só no estado da tela (`useState`, linha 71). Ela não é guardada junto com pagamento, gorjeta e troco (R2-34), então sair da tela ou recarregar gera uma chave nova.
- **Evidência:**
  - `.qa/shots/pedro08r3v/37-resposta-perdida.png`: aviso "ainda não foi enviado" (o pedido #12 já existia no banco).
  - `.qa/shots/pedro08r3v/39-sacola-apos-desistir.png`: a sacola continua cheia.
  - `.qa/shots/loja2-pedro08r3/04-lojista-pedidos-duplicados.png`: #14 e #13 iguais, ambos PENDENTE em Dinheiro.
  - `.qa/shots/pedro08r3v/40-meus-pedidos-duplicados.png`
- **Frequência:** sempre (2 de 2: voltar à sacola e recarregar)

### [P1] Sem conta, "Adicionar ao pedido" na folha do produto da home não faz nada: o pedido de login abre escondido atrás da folha
- **Onde:** Início → cartão de "Pratos perto de você" (folha do produto)
- **Passos:**
  1. Sem conta, na home, tocar no cartão "X-Burguer da Loja Simulada 2".
  2. Marcar Ao ponto e tocar em Adicionar ao pedido (uma ou duas vezes).
- **Esperado:** aparecer "Para continuar, entre no Pediu" por cima.
- **Aconteceu:**
  - Visualmente nada muda. A folha "Para continuar, entre no Pediu" é aberta atrás da folha do produto: o elemento no ponto de "Já tenho conta" é a barra de preço do produto.
  - Ela só aparece depois de tocar em Voltar, e aí as escolhas do produto se perdem. Depois do login, a pessoa cai no Início, não no produto.
  - Pela página da loja (/product/3), o login aparece normalmente e as escolhas voltam (R2-86 ok).
- **Evidência:**
  - `.qa/shots/pedro08r3/10-adicionar-um-toque-visitante.png`: depois do toque, só a folha do produto.
  - `.qa/shots/pedro08r3/12-apos-voltar-folha.png`: o pedido de login aparece só ao fechar o produto.
- **Frequência:** sempre (3 de 3)

### [P2] Toque duplo "atravessa" a folha que fecha e aciona o botão de baixo
- **Onde:** folha do produto na home; apresentação inicial
- **Passos:**
  1. Com conta, na home, abrir a folha de um prato e tocar duas vezes rápido em "Adicionar ao pedido".
  2. Em outra tentativa, na primeira abertura, tocar duas vezes rápido em "Pular".
- **Esperado:** o segundo toque ser ignorado enquanto a folha fecha.
- **Aconteceu:**
  - No passo 1, o item entra uma vez só (bom), mas o segundo toque cai na aba "Pedidos" da barra de baixo, e a pessoa vai parar em Meus pedidos com o aviso "Adicionado ao seu pedido". Com um toque só, fica na home com "Ver sacola".
  - No passo 2, o segundo toque abriu Notificações (o sino fica no mesmo ponto do "Pular").
- **Evidência:**
  - `.qa/shots/pedro08r3v/30-folha-home-adicionar-logado.png`: Meus pedidos com o aviso "Adicionado ao seu pedido".
  - `.qa/shots/pedro08r3v/31-folha-home-adicionar-1toque.png`: com um toque, fica na home.
  - `.qa/shots/pedro08r3/02-depois-pular-duplo.png`
- **Frequência:** sempre no Adicionar (2 de 2); uma vez no Pular

### [P2] Offline, a página da loja diz "Esta loja ainda não está disponível."
- **Onde:** /store/2 (Loja Simulada 5)
- **Passos:** 1. Na home, ficar offline. 2. Tocar numa loja da lista. 3. Esperar 4 s.
- **Esperado:** "Sem conexão", como no checkout e no acompanhamento.
- **Aconteceu:**
  - A tela fica vazia, só com a seta e a frase "Esta loja ainda não está disponível.", que faz parecer que a loja fechou ou não existe.
  - Quando a internet volta, a loja carrega sozinha (bom).
- **Evidência:** `.qa/shots/pedro08r3v/34-loja-offline.png` (tela vazia com a frase) e `.qa/shots/pedro08r3v/35-loja-voltou-online.png`
- **Frequência:** sempre (1 de 1 tentativa)

### [P3] Notificações sem conta não tem botão para entrar
- **Onde:** sino da home, sem conta
- **Aconteceu:** a tela diz "Entre para consultar seus avisos", mas não tem botão "Entrar". Só dá para voltar com a seta.
- **Evidência:** `.qa/shots/pedro08r3/02-depois-pular-duplo.png`
- **Frequência:** sempre

## Reverificação de correções
- R2-33: confirmado. Offline, o Confirmar avisa na hora "Sem conexão… ainda não foi enviado". Nada fica preso em "Criando pedido..." e nada é enviado quando a internet volta (nenhum POST, nenhum pedido no banco) · `.qa/shots/pedro08r3v/08-confirmar-offline-1s.png`, `.qa/shots/pedro08r3v/10-confirmar-offline-voltou.png`
- R1-16: confirmado (mesmos passos do R2-33). A mensagem fala da conexão, não do endereço · `.qa/shots/pedro08r3v/09-confirmar-offline-10s.png`
- R2-34: confirmado. Recarregar o checkout mantém Dinheiro, gorjeta de R$ 2,00 e troco de R$ 100 · `.qa/shots/pedro08r3v/07-checkout-pos-reload.png`
- R2-35: confirmado. O diálogo diz "Cancelar o pedido #9 da Loja Simulada 2?" e "…#10…", e a lista fica em ordem de criação (#10, #9) mesmo depois de a loja aceitar o #9 · `.qa/shots/pedro08r3v/18-meus-pedidos.png`
- R2-84: confirmado. Cancelar offline mostra "Sem conexão com a internet. O pedido não foi cancelado." e nada é enviado depois · `.qa/shots/pedro08r3v/19-cancelar-offline.png`
- R2-85: confirmado. Offline, o acompanhamento mostra "Sem conexão… O status abaixo pode estar desatualizado", e ao voltar a internet passa para "Pedido aceito" · `.qa/shots/pedro08r3v/16-track-offline-loja-aceitou.png`, `.qa/shots/pedro08r3v/17-track-online-de-novo.png`
- R2-86: confirmado com os mesmos passos (página do produto /product/3). As escolhas voltam marcadas com "Suas escolhas continuam aqui". Pela folha da home, o caminho é outro e quebra antes (achado P1 acima) · `.qa/shots/pedro08r3v/02-produto-rota-pos-login.png`
- R2-87: confirmado. "Acompanhar pedido" e "Cancelar pedido" com 324×48, e "Pular"/"Próximo" do tour com 48 de altura · `.qa/play-audit/pedro08r3v.jsonl`
- R2-88: confirmado. Toque triplo em Confirmar gerou um único `orders.create` e abriu "Pedido confirmado" (#9) · `.qa/shots/pedro08r3v/12-apos-triplo-confirmar.png`
- R1-17: confirmado. Na sacola, −/+ com 48×48 e Remover/Limpar com 48 de altura; playAudit sem avisos · `.qa/shots/pedro08r3v/32-sacola.png`
- R1-34: confirmado. Cancelar pede confirmação, e o toque duplo abre um diálogo só · `.qa/shots/pedro08r3v/21-cancelar-10-duplo.png`
- R1-50: confirmado. "Continuar escolhendo" volta à loja; o voltar na aba Perfil vai ao Início · `.qa/shots/pedro08r3v/33-continuar-escolhendo.png`
- R1-52: confirmado. A 2ª janela mostrou "Pedido cancelado" sozinha e o acompanhamento atualizou para "aceito" ao voltar a internet · `.qa/shots/pedro08r3v-janela2/02-janela2-10-cancelado.png`
- P-10: confirmado. Depois de Adicionar, aparecem "Adicionado ao seu pedido" e a barra "Ver sacola" com contador · `.qa/shots/pedro08r3v/31-folha-home-adicionar-1toque.png`
- R1-04: confirmado. Sair da conta funciona no web (volta à home sem conta); Excluir minha conta está no Perfil · `.qa/shots/pedro08r3v/36-perfil-fim.png`, `.qa/shots/pedro08r3v/42-apos-sair.png`

Total: 15 reconferidos · 15 confirmados · 0 parciais · 0 voltaram.

## Prontidão Google Play
- **Pré-lançamento:** 11 telas auditadas (abertura, home, produto, sacola, checkout, pedido confirmado, acompanhar, meus pedidos, perfil e outras).
  - Alvos menores que 48 dp: 0. Sem rótulo: 0. Crashes: 0. 5xx: 0.
  - Contraste: 1 aviso falso ("Pular" branco sobre a foto da abertura, legível no print).
  - Erros de console: só o 401 esperado do getMe sem conta e o `ERR_CONNECTION_RESET` provocado pela simulação.
- **Core app quality:**
  - Voltar: ok (checkout → sacola; loja → Início; Perfil → Início; na home, fecha).
  - Girar: ok, sem perder escolhas.
  - Segundo plano e reabrir: ok. A sacola sobrevive a fechar e reabrir.
  - Permissões: nenhuma pedida neste fluxo.
- **Políticas:**
  - Excluir conta: Perfil → "Excluir minha conta".
  - Privacidade: Perfil → "Termos e privacidade".
  - Dados pedidos: nome, e-mail, telefone, senha, endereço com ponto no mapa e troco (opcional).
  - Bens digitais: nenhum.
  - Denúncia de conteúdo: não passei por conteúdo de usuários.

## O que funcionou bem
- Sem duplicar quando a pessoa fica na tela:
  - toque duplo em Adicionar = 1 item;
  - toque triplo em Confirmar = 1 pedido;
  - resposta perdida e novo toque na mesma tela = mesmo pedido;
  - toque duplo em Cancelar = um diálogo.
- Offline no checkout, no cancelar e no acompanhar, as mensagens são claras e sem jargão, e nada fica pendente para depois.
- Checkout lembra pagamento, gorjeta e troco ao recarregar, girar e ir para segundo plano.
- As duas janelas do mesmo pedido ficam sincronizadas, e o lojista recebe o pedido completo: ponto da carne, adicionais e "troco para R$ 100,00".
- "E-mail ou senha não conferem." aparece logo na senha errada.

```json
{"persona":"08-cliente-impaciente","completed":true,"rechecks":[{"id":"R2-33","result":"confirmado"},{"id":"R1-16","result":"confirmado"},{"id":"R2-34","result":"confirmado"},{"id":"R2-35","result":"confirmado"},{"id":"R2-84","result":"confirmado"},{"id":"R2-85","result":"confirmado"},{"id":"R2-86","result":"confirmado"},{"id":"R2-87","result":"confirmado"},{"id":"R2-88","result":"confirmado"},{"id":"R1-17","result":"confirmado"},{"id":"R1-34","result":"confirmado"},{"id":"R1-50","result":"confirmado"},{"id":"R1-52","result":"confirmado"},{"id":"P-10","result":"confirmado"},{"id":"R1-04","result":"confirmado"}],"findings":[{"severity":"P1","title":"Resposta perdida no Confirmar: diz 'não foi enviado' e, ao sair ou recarregar e confirmar de novo, a loja recebe pedido duplicado","screen":"checkout","area":"fluxo"},{"severity":"P1","title":"Sem conta, Adicionar na folha do produto da home não faz nada: login abre atrás da folha","screen":"home / folha do produto","area":"fluxo"},{"severity":"P2","title":"Toque duplo atravessa a folha que fecha e aciona o botão de baixo (aba Pedidos, sino)","screen":"home","area":"fluxo"},{"severity":"P2","title":"Offline, a loja diz 'Esta loja ainda não está disponível.'","screen":"loja","area":"erro"},{"severity":"P3","title":"Notificações sem conta sem botão para entrar","screen":"notificações","area":"fluxo"}],"play":{"screens":11,"touchTarget":0,"contentLabel":0,"contrast":1,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil > Excluir minha conta","privacyPolicy":"Perfil > Termos e privacidade","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","telefone","senha","endereço com ponto no mapa","troco"]}}
```
