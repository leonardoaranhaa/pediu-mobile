# Relatório QA — 03-cliente-assistente

**Persona:** Bia, 31, prefere pedir conversando · **Dispositivo:** phone 390×844 · **Tema:** claro e escuro / ocean · **Commit testado:** `eef5d28`

**Cobertura:** Reconferi todos os itens da rodada 3 da minha área: R3-52 a R3-57, R3-37 e o R2-16, que aguardava reconferência. Usei o assistente como cliente logada (`sim-effcb5-u0`, que já tinha um pedido entregue), abrindo pelo mascote do Início e pela Ajuda, no claro e no escuro, sem internet e depois de fechar e reabrir o app. Repeti o último pedido pelo chat, primeiro cancelando e depois confirmando. Toquei em Confirmar duas vezes de propósito. Abri cartões de produto e de pedido e os links do chat, e voltei de cada um. Errei "hamburgr" e corrigi.
- **Ambiente:** o `qa-stack.sh` terminou com a primeira compilação da web falhando, mesmo na nova tentativa (`Failed to get the SHA-1 … react-native-css-interop/.cache/web.css`). Reiniciei o Metro como manda o roteiro e daí em diante tudo funcionou.
- **Rotas diretas:** só o `login()` da biblioteca abre `/login` direto. O resto foi por toques e pelo voltar.
- **Limpeza:** os pedidos #8 e #9, criados pelo chat, foram cancelados no app.
- **Não fiz:** a missão livre ficou curta, porque a prioridade foi reconferir. Não testei letra grande nem paisagem nesta rodada.

## Achados

### [P3] R3-57 continua parcial: voltar de um link do chat não reabre o chat
- **Onde:** Início › mascote › assistente
- **Passos:** 1. Abrir o assistente e pedir "Quero uma pizza". 2. Tocar no cartão "Pizza margherita". 3. Voltar, pelo voltar do Android ou pela seta "Voltar" da tela do produto.
- **Esperado:** O chat reabre com a conversa. A correção diz que isso vale até 10 minutos depois.
- **Aconteceu:** Volta ao Início com o chat fechado, e é preciso tocar no mascote de novo. Aconteceu igual em quatro caminhos:
  - cartão de produto (voltar do Android);
  - cartão de produto (seta "Voltar");
  - cartão do pedido em "Ver meus pedidos";
  - "Acompanhar pedido", depois de confirmar.

  "Abrir pedidos" também não reabre, mas isso a correção já dava como pendente.
- **O que se confirmou do R3-57:**
  - O cartão do pedido no chat agora abre o acompanhamento (`/order/track?orderId=9`).
  - O rascunho sobrevive a fechar o chat no X.
- **Evidência:**
  - `.qa/shots/bia03r4/12-voltar-do-produto.png` e `16-seta-voltar-produto.png`: Início com o chat fechado.
  - `11-voltar-do-acompanhar.png`: o mesmo, voltando do acompanhamento.
- **Frequência:** sempre (4 de 4)

### [P3] Confirmar e Cancelar continuam na tela depois de usados
- **Onde:** assistente, cartão "Repetir último pedido"
- **Passos:** 1. "Repetir último pedido". 2. Tocar em Cancelar (ou em Confirmar).
- **Esperado:** Os botões somem ou ficam apagados, e o cartão mostra "Cancelado" ou "Enviado".
- **Aconteceu:** Os dois botões continuam com cara de ativos. Tocar em Confirmar de novo não faz um segundo pedido: aparece "Essa confirmação já foi usada.", o que está certo. Mesmo assim, isso confunde. Depois de reabrir o app os botões somem.
- **Evidência:** `.qa/shots/bia03r4/07-cancelar.png` (botões ainda lá acima de "Cancelei. Nada foi alterado.") e `09-confirmar-duas-vezes.png`
- **Frequência:** sempre

### [P3] Frase "um pedido novo igual ao 1 de Loja Simulada 1"
- **Onde:** assistente, mensagem antes do Confirmar
- **Aconteceu:** O "1" não diz nada para quem lê. Parece ser o número do pedido, mas sem "pedido #1". O resto da frase está ótimo: diz a forma de pagamento, o endereço e o total de agora.
- **Evidência:** `.qa/shots/bia03r4/05-repetir-cartao.png`
- **Frequência:** sempre

## Reverificação de correções
- **R3-52: confirmado.**
  - Antes de pedir, o cartão diz "Pagamento no dinheiro, entrega em Rua da Simulação, 167, total de agora R$ 26,00".
  - Confirmar resulta em "Pedido 8 enviado. Total R$ 26,00." com "Acompanhar pedido". Cancelar mostra "Cancelei. Nada foi alterado.".
  - Nenhum 5xx.
  - Prints: `.qa/shots/bia03r4/05-repetir-cartao.png`, `08-confirmar.png`, `07-cancelar.png`.
- **R2-16: confirmado.** "Repetir último pedido" agora vai até o fim, e as sugestões continuam respondendo · `04-chat-aberto.png`, `08-confirmar.png`
- **R3-53: confirmado.** Perfil › Ajuda › "Perguntar ao assistente", depois fechar o chat (pelo X ou pelo voltar) e voltar de novo: cai no Perfil, com a aba Perfil marcada (2 de 2) · `23-ajuda-chat-voltar-voltar.png`
- **R3-54: confirmado.** Fechei o app com a confirmação pendente. Ao reabrir aparece "Esta confirmação não vale mais. Se ainda quiser, peça de novo." · `06-reaberto-confirmacao-expirada.png`
- **R3-55: parcial, como já estava anotado.**
  - "quanto tempo falta pra chegar?" mostra os pedidos (`18-tempo-falta.png`).
  - "obrigada!" recebe "De nada! Se precisar, é só chamar." (`20-obrigada.png`).
  - "qual o horário da Loja Simulada 2?" responde "está aberta agora. Toque na loja para ver os horários", mas não diz o horário (`19-horario-loja.png`).
- **R3-56: confirmado.** O aviso "Sem conexão: a voz precisa de internet" aparece sem internet e some sozinho quando ela volta (escuro) · `25-offline-mic.png`, `26-online-de-novo.png`
- **R3-57: parcial.** Os cartões de pedido abrem o pedido e o rascunho sobrevive ao X, mas o voltar não reabre o chat em nenhum caminho (achado acima) · `14-cartao-pedido-abre.png`, `12-voltar-do-produto.png`
- **R3-37: confirmado no chat.** "tem hamburguer?" encontra 4 X-Burguer · `17-hamburguer.png`

## Prontidão Google Play
- **Pré-lançamento:** 7 auditorias em 5 telas (Início, assistente claro e escuro, acompanhar pedido, Ajuda).
  - Alvos menores que 48 dp: 0. Sem rótulo: 0. Crashes: 0. Erros do servidor: 0.
  - Contraste: 1 alerta, a letra "p" do mascote, que é decorativa e não conta.
- **Core app quality:**
  - Voltar: ok no Início e na Ajuda. Não volta ao chat depois de um link (P3).
  - Segundo plano e reabrir: ok. A conversa volta, e a confirmação pendente expira com aviso.
  - Permissões: o microfone só é usado ao tocar, com aviso sem conexão.
  - Girar: não testado nesta rodada.
- **Políticas:**
  - Excluir conta: Perfil › "Excluir minha conta".
  - Privacidade: Perfil › Termos e privacidade.
  - Dados pedidos: nome, e-mail, endereço, mensagens ao assistente e voz.
  - Bens digitais: nenhum.
  - Denúncia de conteúdo: não se aplica ao chat com o robô.

## O que funcionou bem
- Repetir o pedido pelo chat agora funciona e é transparente: mostra forma de pagamento, endereço e total de agora antes de confirmar.
- Tocar duas vezes em Confirmar não faz pedido em dobro.
- Sem IA o chat responde de forma natural. Aceita erro de digitação ("hamburguer"), responde ao "obrigada" e mostra os pedidos quando pergunto do tempo.
- O chat no escuro fica legível. Os avisos sem internet aparecem e somem na hora certa.
- O voltar depois de abrir o assistente pela Ajuda cai no Perfil.

```json
{"persona":"03-cliente-assistente","completed":true,"rechecks":[{"id":"R3-52","result":"confirmado"},{"id":"R2-16","result":"confirmado"},{"id":"R3-53","result":"confirmado"},{"id":"R3-54","result":"confirmado"},{"id":"R3-55","result":"parcial"},{"id":"R3-56","result":"confirmado"},{"id":"R3-57","result":"parcial"},{"id":"R3-37","result":"confirmado"}],"findings":[{"severity":"P3","title":"Voltar de link/cartão do chat (produto, pedido, Acompanhar pedido) não reabre o chat (R3-57 parcial)","screen":"assistente","area":"fluxo"},{"severity":"P3","title":"Confirmar/Cancelar continuam visíveis e ativos depois de usados","screen":"assistente","area":"fluxo"},{"severity":"P3","title":"Texto 'pedido novo igual ao 1 de Loja Simulada 1' confuso","screen":"assistente","area":"texto"}],"play":{"screens":5,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil › Excluir minha conta","privacyPolicy":"Perfil › Termos e privacidade","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","endereço","mensagens ao assistente","voz"]}}
```