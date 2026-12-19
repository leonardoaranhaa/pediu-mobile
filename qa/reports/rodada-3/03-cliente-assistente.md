# Relatório QA — 03-cliente-assistente

**Persona:** Bia, 31, prefere pedir conversando · **Dispositivo:** phone 390×844 (também paisagem e letra 1,4×) · **Tema:** claro e escuro / ocean (Onda local)
**Cobertura:** Usei o "Fale com o Pediu" (mascote do Início e "Perguntar ao assistente" da Ajuda) como visitante e logada, no claro e no escuro, em paisagem, com letra grande e sem internet. Toquei em todas as sugestões, digitei perguntas de cliente (errei "acai" e corrigi para "açaí"), usei o microfone com e sem internet, fechei e reabri o chat, girei a tela, mandei para segundo plano, recarreguei, usei o voltar do Android, saí e entrei de novo na conta. Fiz um pedido de verdade começando pelo chat: "Quero uma pizza" → cartão → produto → sacola → fechamento → Dinheiro → Pedido confirmado. Depois pedi para repetir o último pedido pelo chat, e isso não funciona (P1 abaixo).
- **Ambiente:** usei o ambiente que já estava no ar. No meio do teste o container reiniciou e os dados de exemplo foram recriados (prefixo novo em `.qa/world.json`). Recriei minha conta `bia03r3@example.test` pela API local (cadastro com aceite dos termos, como o app faz) e o endereço também pela API, já com o ponto no mapa. Por isso não precisei simular CEP nem geocodificação. Refiz o P1 depois do reinício (3 de 3 vezes). Persona passada por `QA_PERSONA`. Scripts em `.qa/03-cliente-assistente-r3/`.
- **Rotas diretas:** `/account/settings` duas vezes (atalho de script para Aparência/Estúdio) e `/product/19` uma vez, num teste que descartei e refiz por toques. O resto foi por toques.
- **Limpeza:** o pedido de teste da segunda rodada foi cancelado por mim no app (#8). O da primeira (#17) foi cancelado sozinho porque a loja não aceitou a tempo.

## Achados

### [P1] "Confirmar" do assistente sempre falha: repetir o último pedido não funciona (erro 500)
- **Onde:** assistente (Início › mascote), logada, com um pedido no histórico
- **Passos:** 1. Fazer um pedido. 2. Abrir o assistente e tocar em "Repetir último pedido" (ou escrever "repete o último pedido" / "pedir de novo"). 3. Tocar em "Confirmar".
- **Esperado:** O pedido é repetido, ou pelo menos os itens vão para a sacola.
- **Aconteceu:** Aparece "Não consegui confirmar agora. Tente de novo.". Tentar de novo dá o mesmo resultado. A API responde 500 em `pediu.assistant.confirm`. "Cancelar" também dá 500 em `pediu.assistant.cancel`, mas a tela diz "Nada foi alterado.", o que está certo para quem usa. O log da API (`.qa/logs/api.log`) mostra `DrizzleQueryError … update "pediu_assistant_confirmations" set "usedAt"` com `TypeError [ERR_INVALID_ARG_TYPE] … Received an instance of Date` em `takeAssistantConfirmation` (`server/assistant-confirmations.ts:161`). Um `new Date(now)` vai cru dentro de um `sql\`…\``, e o driver não converte. A linha vem de 5178877. Então toda ação com confirmação do assistente (cliente, loja e motoboy) deve falhar, com ou sem IA.
- **Também (pelo código, incerto):** se funcionasse, "Confirmar" faria um pedido novo na hora (`commitRepeat`):
  - sempre em PIX, mesmo que o original tenha sido em dinheiro;
  - no endereço padrão;
  - sem as opções do item.
  A mensagem só diz "Toque em Confirmar para repetir o último pedido", com o valor antigo e o selo do status. Não diz que já vai fazer o pedido, nem a forma de pagamento, o endereço ou o valor de agora. O resumo guardado ("pelo preço de agora") não aparece na tela.
- **Evidência:** `.qa/shots/bia03r3/76-r-repetir.png` (cartão "R$ 46,00 · Pendente" e Confirmar/Cancelar) e `.qa/shots/bia03r3/77-r-repetir-confirmar.png` ("Não consegui confirmar agora. Tente de novo."). Antes do reinício: `.qa/shots/bia03r3/70-repetir-confirmado.png` e `72-repetir-confirmar-2.png`.
- **Frequência:** sempre (3 de 3, antes e depois do reinício do ambiente)

### [P2] Depois de abrir o assistente pela Ajuda, o voltar cai no Início, mas o endereço diz Perfil
- **Onde:** Perfil › Ajuda › "Perguntar ao assistente"
- **Passos:** 1. Perfil › Ajuda. 2. "Perguntar ao assistente". 3. Fechar o chat (no X ou com o voltar do Android). 4. Voltar mais uma vez.
- **Esperado:** Voltar ao Perfil, como acontece quando não se abre o chat.
- **Aconteceu:** O endereço vira `/?tab=profile`, mas a tela mostra o Início, com a aba Início marcada. Sem abrir o chat, o voltar da Ajuda cai certo no Perfil (`.qa/shots/bia03r3/55-ajuda-voltar-sem-chat.png`). Parece a mesma família do R3-25: a marca da aba se perde por causa da entrada de histórico que o assistente cria (R1-31).
- **Evidência:** `.qa/shots/bia03r3/56-ajuda-chat-X-voltar.png` (Início com a aba Início marcada depois de voltar da Ajuda)
- **Frequência:** sempre (2 de 2: fechando pelo X e pelo voltar)

### [P3] Conversa reaberta mostra "Toque em Confirmar" sem o botão Confirmar
- **Onde:** assistente
- **Passos:** 1. Pedir "Repetir último pedido". 2. Fechar o app (ou o chat) sem responder. 3. Abrir o assistente de novo.
- **Esperado:** Os botões continuam lá, ou o texto diz que a pergunta expirou.
- **Aconteceu:** A conversa guardada volta com "Toque em Confirmar se quiser repetir…", mas sem Confirmar nem Cancelar.
- **Evidência:** `.qa/shots/bia03r3/67-erro.png` (cartão "Cancelado" sem botões)
- **Frequência:** sempre (1 de 1)

### [P3] Perguntas comuns sem a palavra "pedido" viram uma busca com resposta estranha
- **Onde:** assistente, logada
- **Aconteceu:**
  - "quanto tempo falta pra chegar?" → `Não encontrei “tempo falta chegar” nas lojas agora…`. Repete a frase cortada e não mostra o pedido.
  - "qual o horário da Loja Simulada 2?" → "Encontrei 8 opções" com pizza da Loja 4, açaí, refrigerante e leite do mercado. Não diz o horário nem mostra a loja.
  - "obrigada!" → "Sem o assistente inteligente, respondo só o básico…". Um "de nada" bastaria.
  - "hambúrguer" (e "tem hamburguer barato?") → não encontra nada, embora existam X-Burguer e a categoria Lanches. A Busca do app faz o mesmo (R3-37, pendente).
- **Boas:** "cadê meu pedido?" mostra o pedido com "Abrir pedidos"; "quero falar com um atendente" leva à Ajuda.
- **Evidência:** `.qa/shots/bia03r3/34-perguntas-1.png`, `.qa/shots/bia03r3/35-perguntas-2.png`
- **Frequência:** sempre

### [P3] O aviso "Sem conexão: a voz precisa de internet" continua depois que a internet volta
- **Onde:** assistente
- **Passos:** 1. Sem internet, tocar no microfone. 2. Voltar a ter internet.
- **Aconteceu:** A faixa vermelha "Sem conexão com a internet" some, mas o aviso da voz fica embaixo das sugestões até tocar no microfone de novo. Também sem internet, a última mensagem "Não enviada" ficou escondida atrás das sugestões e desse aviso (`.qa/shots/bia03r3/64-chat-escuro-offline.png`).
- **Evidência:** `.qa/shots/bia03r3/46-reenviado.png` (já respondendo, com o aviso de sem conexão embaixo)
- **Frequência:** sempre (2 de 2, claro e escuro)

### [P3] Links do chat não voltam para o chat, e o rascunho se perde ao fechar
- **Onde:** assistente
- **Aconteceu:**
  - Tocar num cartão de produto ou em "Abrir pedidos" e depois voltar leva ao Início com o chat fechado. É preciso tocar no mascote de novo. A conversa continua lá.
  - O cartão do pedido no chat ("Pedido 17 · Pendente") não abre o pedido; só "Abrir pedidos" leva à lista.
  - O texto digitado no campo sobrevive a girar a tela e ao segundo plano, mas some ao fechar o chat pelo voltar.
- **Evidência:** `.qa/shots/bia03r3/13-voltar-do-produto.png`, `.qa/shots/bia03r3/40-voltar-de-pedidos.png`, `.qa/shots/bia03r3/49-apos-voltar.png`
- **Frequência:** sempre

## Reverificação de correções
- **R2-16: parcial.**
  - As sugestões e perguntas simples respondem com os dados do app, com o aviso de que a IA está desligada e um link para a tela certa:
    - perto;
    - pizza e açaí, com cartões que abrem o produto;
    - meus pedidos;
    - sacola, com total e "Abrir a sacola";
    - cupons;
    - atendente.
  - "Repetir último pedido" responde, mas o "Confirmar" falha sempre (P1 acima).
  - Prints: `.qa/shots/bia03r3/04-chip-pizza.png`, `21-chip-Meus-cupons.png`, `26-sacola-no-chat.png`.
- **R2-17: confirmado.**
  - Sem internet aparece a faixa "Sem conexão com a internet". As duas mensagens ficam como "Não enviada: sem conexão" com "Enviar de novo", e o reenvio responde quando a conexão volta.
  - Ficou o aviso de voz preso (P3).
  - Prints: `.qa/shots/bia03r3/43-offline-2msgs.png`, `46-reenviado.png`.
- **R2-18: confirmado.**
  - "Ele reage quando você escolhe seus itens." está em branco sobre `rgb(7,59,76)` no claro.
  - Print: `.qa/shots/bia03r3/58-estudio-claro.png`.
- **R2-61: confirmado.**
  - Todos os controles do chat têm 48 dp:
    - X;
    - sugestões;
    - campo;
    - microfone;
    - enviar;
    - "Ver na busca";
    - "Abrir pedidos";
    - Confirmar e Cancelar;
    - "Enviar de novo".
  - Print: `.qa/shots/bia03r3/17-assistente-logada.png`.
- **R2-62: confirmado no web.**
  - O microfone mostra "Ouvindo… Fale agora. Toque no microfone para parar." e, sem internet, "Sem conexão: a voz precisa de internet".
  - O caminho nativo ("voz indisponível" sem IA, explicação antes da permissão) só foi lido no código, não testado.
  - Prints: `.qa/shots/bia03r3/47-mic-online.png`, `44-offline-mic.png`.
- **R2-63: confirmado.**
  - A conversa volta depois de recarregar o app e é separada por conta: a do visitante não aparece logada.
  - Sair da conta apaga a conversa. "Começar nova conversa" limpa o chat, e a Ajuda tem "Perguntar ao assistente".
  - Prints: `.qa/shots/bia03r3/50-apos-relancar.png`, `79-chat-apos-sair.png`, `52-ajuda.png`.
- **R2-64: confirmado.**
  - O topo da apresentação fica azul-petróleo com Oceano.
  - Os cartões de paleta ficam escuros no modo escuro.
  - As contas de exemplo já aceitam termos e privacidade 1.0. Conferi pela API local com `sim-536713-u3`.
  - Prints: `.qa/shots/bia03r3/01-abertura.png`, `60-estudio-escuro-paletas.png`.
- **R1-31: confirmado.**
  - Com o assistente aberto, o voltar do Android fecha só o chat e fica no Início.
  - Print: `.qa/shots/bia03r3/49-apos-voltar.png`.
- **R1-14 (Ajuda): confirmado sem o chat.**
  - O voltar da Ajuda cai no Perfil (`.qa/shots/bia03r3/55-ajuda-voltar-sem-chat.png`).
  - Com o chat aberto pela Ajuda, cai no Início (P2 acima, achado novo).

Achados pendentes também vistos: R3-37 (busca por "hambúrguer" sem resultado, no chat e na Busca).

## Prontidão Google Play
- **Pré-lançamento:** 17 telas auditadas.
  - Alvos menores que 48 dp: 0. Sem rótulo: 0. Crashes: 0.
  - Contraste: 13 alertas, nenhum real:
    - a letra "p" do mascote;
    - "Pular" branco sobre o petróleo da apresentação (medido contra o fundo errado);
    - "IDENTIDADE DO APLICATIVO" medida sob a sombra da folha do Estúdio aberta.
  - Erros do servidor: `pediu.assistant.confirm` 500 (P1) e `pediu.assistant.cancel` 500.
- **Core app quality:**
  - Voltar: ok no Início (fecha o chat). Problema na Ajuda depois do chat (P2).
  - Girar: ok (conversa e rascunho mantidos).
  - Segundo plano e reabrir: ok. Recarregar mantém a conversa.
  - Permissões: microfone só ao tocar, com retorno na tela.
  - Letra 1,4×: chat legível; o título quebra em duas linhas sem cortar.
- **Políticas:**
  - Excluir conta: Perfil › fim da lista › "Excluir minha conta".
  - Privacidade: Perfil › Termos e privacidade.
  - Dados pedidos: nome, e-mail, telefone, senha, endereço com ponto no mapa, mensagens ao assistente (guardadas no aparelho por 7 dias) e voz. Na web a voz usa o reconhecimento do navegador; no celular o áudio vai ao servidor para transcrição.
  - Bens digitais: nenhum.
  - Denúncia de conteúdo: não se aplica ao chat com o robô.

## O que funcionou bem
- Sem IA, o assistente é útil de verdade. Mostra pizza, açaí e lojas abertas com cartões que abrem o produto, e consegui ir do chat até "Pedido confirmado" sem travar.
- O aviso "O assistente inteligente está desligado agora" é claro e educado, como visitante e logada.
- Sem internet, as mensagens ficam guardadas com "Enviar de novo". O reenvio funciona.
- O chat fica bonito no claro, no escuro, em paisagem e com letra grande, e todos os alvos têm 48 dp.
- A conversa volta depois de recarregar e some ao sair da conta. A do visitante não vaza para a conta.
- O Estúdio está legível no claro, e os cartões de paleta ficam escuros no modo escuro.

```json
{"persona":"03-cliente-assistente","completed":true,"rechecks":[{"id":"R2-16","result":"parcial"},{"id":"R2-17","result":"confirmado"},{"id":"R2-18","result":"confirmado"},{"id":"R2-61","result":"confirmado"},{"id":"R2-62","result":"confirmado"},{"id":"R2-63","result":"confirmado"},{"id":"R2-64","result":"confirmado"},{"id":"R1-31","result":"confirmado"},{"id":"R1-14","result":"confirmado"}],"findings":[{"severity":"P1","title":"Confirmar do assistente sempre falha (500): repetir último pedido não funciona","screen":"assistente","area":"erro"},{"severity":"P2","title":"Voltar depois do assistente aberto pela Ajuda cai no Início com ?tab=profile","screen":"ajuda / assistente","area":"fluxo"},{"severity":"P3","title":"Conversa reaberta diz 'Toque em Confirmar' sem o botão","screen":"assistente","area":"fluxo"},{"severity":"P3","title":"Perguntas sem 'pedido' viram busca com eco estranho (tempo, horário, obrigada)","screen":"assistente","area":"texto"},{"severity":"P3","title":"Aviso de voz sem conexão fica depois que a internet volta","screen":"assistente","area":"erro"},{"severity":"P3","title":"Links do chat não voltam ao chat; cartão do pedido não abre; rascunho some ao fechar","screen":"assistente","area":"fluxo"}],"play":{"screens":17,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":false,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil › Excluir minha conta","privacyPolicy":"Perfil › Termos e privacidade","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","telefone","senha","endereço com ponto no mapa","mensagens ao assistente","voz"]}}
```
