# Relatório QA — 03-cliente-assistente

**Persona:** Bia, 31, prefere pedir conversando · **Dispositivo:** phone 390×844 · **Tema:** claro / ocean · **Commit testado:** `623e25d`

**Cobertura:** Reconferi os seis itens pedidos, com toques e prints: R4-05, R4-06, R4-07, R4-18, R3-55 e R3-57. Não fiz a missão completa.
- **Pedido de teste:** fiz pelo app, como cliente `sim-3460c1-u0`. Foi um X-Burguer da Loja Simulada 4 com Bem passado, Cheddar e Ovo, pago em dinheiro (pedido #7).
- **Assistente:** abri pelo mascote do Início. Repeti o último pedido, primeiro cancelando e depois confirmando (pedido #8). Errei "repetir ultimo pedio" de propósito.
- **Voltar:** abri cartões de produto, de pedido e de loja e o "Acompanhar pedido". Voltei pelo voltar do Android e pela seta da tela.
- **Ambiente:** o `qa-stack.sh` parou com "Failed to get the SHA-1". Reiniciei o Expo com o comando do roteiro e daí em diante funcionou.
- **Rota direta:** só o `login()` da biblioteca.
- **Limpeza:** os pedidos #7 e #8 foram cancelados no app.
- **Escuro:** não consegui conferir. Abri a sessão com `scheme: "dark"`, mas o app seguiu no claro. Provavelmente ficou o tema salvo da sessão anterior. Por isso o item "assistente escuro" da auditoria é, na prática, a tela clara.

## Achados

### [P3] A seta "Voltar" da tela não reabre o chat; o voltar do Android reabre (deixa R4-05 e R3-57 parciais)
- **Onde:** Início › mascote › assistente › cartão de produto ou de pedido
- **Passos:**
  1. Abrir o assistente e tocar em "Quero uma pizza" (ou "Ver meus pedidos").
  2. Tocar no cartão "Pizza margherita (Loja Simulada 2)" (ou no Pedido 7).
  3. Tocar na seta "Voltar" no topo da tela.
- **Esperado:** O chat reabre com a conversa, como acontece com o voltar do Android.
- **Aconteceu:** Cai no Início com o chat fechado, e é preciso tocar no mascote de novo.
- **Pelo voltar do Android funciona** nos três caminhos: produto, cartão de pedido e "Acompanhar pedido".
- **Evidência:**
  - `.qa/shots/bia03r5/23-volta-pedido-seta.png`, `24-volta-produto-seta.png` e `25-volta-pedido-seta.png`: Início com o chat fechado.
  - `22-volta-pedido-android.png` e `18-voltar-do-produto.png`: o chat reaberto.
- **Frequência:** sempre (3 de 3 pela seta, 0 de 3 pelo voltar do Android)

### [P3] "Toque na loja para ver os horários", mas a loja não mostra horário
- **Onde:** assistente › "qual o horário da Loja Simulada 2?" e "a Loja Simulada 4 fecha que horas"
- **Passos:**
  1. Perguntar o horário de uma loja.
  2. Tocar no cartão da loja que o chat mostra.
- **Esperado:** A tela da loja mostra o horário. Se a loja não tem horário cadastrado, o chat não deveria mandar procurar lá.
- **Aconteceu:** A tela `/store/5` mostra só "Aberta", tempo de entrega, taxa e cardápio, sem horário nenhum.
- **Evidência:** `.qa/shots/bia03r5/27-r355-a-Loja-Simulad.png` (a resposta do chat) e `32-loja-do-chat.png` (a loja sem horário)
- **Frequência:** sempre, em lojas sem horário cadastrado

### [P3] (incerto) "pedido #7" na frase, mas "Pedido 8 enviado" e "Pedido 8" nos cartões
- **Onde:** assistente, resposta depois do Confirmar e cartões de "Ver meus pedidos"
- **Aconteceu:** A frase antes de confirmar diz "pedido #7". Logo depois aparece "Pedido 8 enviado. Total R$ 43,40." e os cartões dizem "Pedido 8", sem o "#". Entende-se, mas o jeito de escrever não é o mesmo.
- **Evidência:** `.qa/shots/bia03r5/14-voltar-do-acompanhar.png` e `28-r355-quanto-tempo-f.png`
- **Frequência:** sempre

## Reverificação de correções
- **R4-05: parcial.** O voltar do Android reabre o chat nos três caminhos: produto, cartão de pedido e "Acompanhar pedido". A seta "Voltar" da tela não reabre (achado acima) · `14-voltar-do-acompanhar.png`, `24-volta-produto-seta.png`
- **R4-06: confirmado.**
  - Depois de Cancelar, os botões somem e fica "Cancelado." (`10-apos-cancelar.png`).
  - Depois de Confirmar, os botões somem e fica "Confirmado." (`12-apos-confirmar.png`).
  - Os botões continuam fora ao fechar e reabrir o chat (`15-chat-reaberto.png`).
- **R4-07: confirmado.** "Vou fazer um pedido novo igual ao pedido #7, de Loja Simulada 4. Pagamento no dinheiro…" · `09-repetir-cartao.png`
- **R4-18: confirmado.** O pedido #7 tinha opção obrigatória. "Repetir último pedido" pediu Confirmar sem erro e com o mesmo total, R$ 43,40. O pedido #8 saiu com "Ponto da carne: Bem passado · Adicionais: Cheddar, Ovo" · `13-acompanhar.png`
- **R3-55: parcial.**
  - "quanto tempo falta pra chegar?" mostra os pedidos (`28-r355-quanto-tempo-f.png`).
  - "obrigada!" recebe "De nada! Se precisar, é só chamar." (`30-rascunho.png`).
  - O horário não aparece porque as lojas de exemplo não têm horário cadastrado. O chat manda tocar na loja, e a loja não mostra horário (achado acima). Não conferi o caso de uma loja com horário.
- **R3-57: parcial.**
  - O rascunho "quero um açaí grande" sobrevive a fechar o chat no X (`30-rascunho.png`).
  - Os cartões de pedido abrem o acompanhamento (`20-cartao-pedido-abre.png`).
  - O voltar do Android reabre o chat; a seta "Voltar" da tela não (mesmo caso do R4-05).

## Prontidão Google Play
- **Pré-lançamento:** 6 auditorias em 4 telas (Início, assistente, acompanhar pedido e loja).
  - Alvos menores que 48 dp: 0. Sem rótulo: 0. Contraste: 0. Crashes: 0. Erros do servidor: 0.
  - Abrir `/login` levou 13,9 s, só na primeira compilação do Metro.
- **Core app quality:**
  - Voltar: ok pelo voltar do Android. Pela seta da tela, não volta ao chat (P3).
  - Fechar e reabrir o chat: ok. Os estados Confirmado e Cancelado e o rascunho ficam.
  - Girar e segundo plano: não testados nesta rodada curta.
- **Políticas:** não reconferidas nesta rodada; a rodada 4 já tem esses dados.
  - Dados pedidos vistos agora: nome, endereço e mensagens ao assistente.
  - Bens digitais: nenhum.

## O que funcionou bem
- Repetir um pedido com opções traz as mesmas escolhas e o mesmo total, sem perguntar de novo.
- Depois de Confirmar ou Cancelar, o cartão diz claramente o que aconteceu.
- A frase "pedido #7, de Loja Simulada 4" ficou clara.
- O chat entende erro de digitação ("repetir ultimo pedio") e responde ao "obrigada".
- O voltar do Android devolve a conversa inteira.

```json
{"persona":"03-cliente-assistente","completed":true,"rechecks":[{"id":"R4-05","result":"parcial"},{"id":"R4-06","result":"confirmado"},{"id":"R4-07","result":"confirmado"},{"id":"R4-18","result":"confirmado"},{"id":"R3-55","result":"parcial"},{"id":"R3-57","result":"parcial"}],"findings":[{"severity":"P3","title":"Seta 'Voltar' da tela (produto/acompanhar) não reabre o chat; voltar do Android reabre","screen":"assistente","area":"fluxo"},{"severity":"P3","title":"Chat diz 'Toque na loja para ver os horários' mas a loja sem horário cadastrado não mostra horário","screen":"assistente / loja","area":"texto"},{"severity":"P3","title":"(incerto) 'pedido #7' na frase vs 'Pedido 8 enviado'/'Pedido 8' sem # nos cartões","screen":"assistente","area":"texto"}],"play":{"screens":4,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil › Excluir minha conta (rodada 4)","privacyPolicy":"Perfil › Termos e privacidade (rodada 4)","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","endereço","mensagens ao assistente"]}}
```

`git rev-parse --short HEAD` → `623e25d`