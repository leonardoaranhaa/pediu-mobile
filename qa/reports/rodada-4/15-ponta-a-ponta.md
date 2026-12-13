# Relatório QA — 15-ponta-a-ponta

**Persona:** Ensaio geral: cliente, lojista e motoboy ao mesmo tempo · **Dispositivo:** phone (390×844) · **Tema:** dark/ocean
**Commit testado:** `bd82595`

**Cobertura:** a missão foi completa. Três janelas ficaram abertas ao mesmo tempo:
- **Cliente:** `sim-ff52e8-u3`
- **Lojista:** Loja Simulada 4 (`sim-ff52e8-m3`)
- **Motoboy:** Motoboy 3 (`sim-ff52e8-c2`)

Pedidos feitos:
- **#8, com cupom do Clube:** X-Burguer (Ao ponto, Bacon) + refrigerante, em dinheiro com troco para R$ 50. Foi do carrinho à avaliação.
- **#9:** pizza no débito na entrega. Foi do carrinho até "Entregue".
- **#10:** a cliente cancelou em Meus pedidos.

Preparação e limites do teste:
- **Fora da interface:** 120 pontos do Clube gravados direto no banco (lançamento `qa_seed`). O cupom foi resgatado na tela do Clube.
- **Metro:** o `qa-stack.sh` falhou no Metro (SHA-1 do `web.css`). Reiniciei o Metro com o comando do enunciado e depois tudo funcionou.
- **Rota direta:** nenhuma. Notificações e acompanhamento foram abertos com toques.
- **Erro de gente:** digitei um cupom errado e corrigi. Na lista de avisos toquei no "Abrir" de um pedido antigo (#4) e voltei. Digitei um código de entrega errado.
- **Ficou de fora:** não avaliei o #9 e não conferi o "Avaliado ★" na tela de acompanhamento (só em Meus pedidos). Excluir conta e privacidade: só confirmei que estão no Perfil, sem usar.

## Achados

### [P3] A loja mostra "Procurando motoboy…" e o botão "Chamar motoboy" ao mesmo tempo
- **Onde:** lojista › aba Pedidos, pedido PRONTO
- **Passos:** 1. Marcar como pronto. 2. Olhar o cartão antes de algum motoboy aceitar.
- **Esperado:** só "Procurando motoboy…", já que a oferta sai sozinha, ou um texto que explique para que serve o botão.
- **Aconteceu:** os dois aparecem juntos. A oferta já tinha chegado ao motoboy (0–4 s). A lojista fica sem saber se precisa tocar.
- **Evidência:** saída do passo-14 ("Procurando motoboy… | Chamar motoboy"). Fiz print da loja só depois que o motoboy chegou: `.qa/shots/loja15r4/04-motoboy-chegou.png`.
- **Frequência:** sempre, entre "pronto" e o aceite do motoboy.

### [P3] O aviso "Entrega a caminho" abre o mapa, mas o código para o motoboy só está no acompanhamento
- **Onde:** Notificações › Abrir → `/order/8/tracking-map`
- **Passos:** 1. O motoboy retira o pedido. 2. A cliente toca em "Abrir" no aviso.
- **Esperado:** ao abrir pelo aviso de que o pedido está chegando, a cliente vê o código de entrega, que é o que vai precisar na porta.
- **Aconteceu:**
  - Abre a tela "Acompanhar entrega" com o mapa e o telefone do motoboy, sem o código.
  - O código ("Código para o motoboy: 7628") fica no fim de Pedidos › Acompanhar pedido.
  - O aviso leva ao pedido certo, então não é bug: é um passo a mais.
- **Evidência:** `.qa/shots/cli15r4/27-track-codigo.png`, `.qa/shots/cli15r4/32-track-entregue-8.png`
- **Frequência:** sempre

**Dúvida (não é achado):** em Vendas, o pedido #8 aparece como "R$ 31,90 da loja … Cupom CLUBE-G7JMPFB2: − R$ 5,00, já descontado do valor da loja". Agora isso está escrito com clareza. Não sei se é de propósito que o desconto do Clube, um programa do Pediu, sai da parte da loja. Evidência: `.qa/shots/loja15r4/09-vendas.png`.

## Tempo real (sem recarregar)

| Ação | Quem atualizou | Tempo |
|---|---|---|
| Cliente confirma (#9, #10) | Loja, aba Pedidos | 3,5 s / 1 s |
| Loja começa o preparo / marca pronto | Acompanhamento da cliente | 1–2 s |
| Loja marca pronto | Oferta automática ao motoboy | 0–0,5 s |
| Motoboy aceita | Loja: "a caminho da loja" | 6 s |
| Motoboy chega na loja | Loja: "chegou" / Cliente: "O motoboy chegou na loja" | 2,5–4,5 s / na hora |
| Motoboy retira | Loja: "A CAMINHO" / Cliente: "A caminho" | 5,5 s / 0,5 s |
| Motoboy confirma a entrega | Cliente: "Pedido entregue" / Loja: vai para Encerrados | 1,5 s / 1–3 s |
| Cliente cancela | Loja tira o pedido, com "O cliente cancelou o pedido." | 4,5 s |

**Valores:** os três viram os mesmos números.
- **#8:** R$ 34,90 no checkout, na confirmação, no acompanhamento, no cartão da loja e na oferta e na porta do motoboy (troco R$ 15,10). Em Vendas, R$ 31,90 da loja.
- **#9:** R$ 50,00 em todas as telas. O motoboy vê "passe R$ 50,00 na maquininha".
- **Motoboy:** recebeu +R$ 3,00 em cada entrega.

## Reverificação de correções
- **R3-58: confirmado.**
  - Oferta: "Dinheiro · cobrar R$ 34,90 · troco de R$ 15,10" e "Débito na entrega · passe R$ 50,00 na maquininha".
  - Porta: "Cobre R$ 34,90. O cliente paga com R$ 50,00: devolva R$ 15,10 de troco" e "Passe R$ 50,00 no débito na maquininha".
  - `.qa/shots/moto15r4/03-oferta-A.png`, `07-corrida-rolada.png`, `12-porta-B-cartao.png`
- **R3-59: confirmado.** O cartão da loja mostra "Entrega: R$ 3,00" e "Cupom CLUBE-G7JMPFB2: − R$ 5,00", e o total fecha (36,90 + 3 − 5 = 34,90) · `.qa/shots/loja15r4/03-pedido-A-chegou.png`
- **R3-60: confirmado.** O acompanhamento do #9 mostra "Método: Cartão de débito na entrega" · `.qa/shots/cli15r4/37-track-B-metodo.png`
- **R3-61: confirmado.** O sino mostra "Entrega a caminho · O pedido #8 saiu para entrega." · `.qa/shots/cli15r4/23-notificacoes.png`
- **R3-62: confirmado.** "Cheguei na loja" fica acima do mapa (top 370 px, bem acima da barra de abas). Um toque sem rolar funcionou: a loja viu a chegada em 4,5 s · `.qa/shots/moto15r4/04-corrida-sem-rolar.png`
- **R3-14: confirmado** (a parte que aguardava reconferência; é a mesma do R3-62) · `.qa/shots/moto15r4/04-corrida-sem-rolar.png`
- **R3-63: confirmado** em Meus pedidos: "Avaliado ★★★★★" e o botão some. Não conferi na tela de acompanhamento · `.qa/shots/cli15r4/34-meus-pedidos-avaliado.png`
- **R3-64: confirmado.** Com as imagens do mapa bloqueadas, o aviso diz "Não conseguimos carregar o mapa agora. Confira a internet. Os endereços continuam escritos na tela." "Mover o mapa" tem 137×48 · `.qa/shots/moto15r4/06-rumo-cliente-sem-mapa.png`
- **R3-41: confirmado.**
  - A sacola diz "Cupom CLUBE-G7JMPFB2 salvo: o desconto entra no fechamento do pedido."
  - A conferência do checkout mostra "(Ao ponto, Bacon)".
  - `.qa/shots/cli15r4/18-sacola-com-cupom.png`, `16-cupom-ok.png`
- **R2-65: confirmado.** O cupom aparece no acompanhamento e no cartão da loja · `.qa/shots/cli15r4/32-track-entregue-8.png`, `.qa/shots/loja15r4/03-pedido-A-chegou.png`
- **R1-02 / R1-49: confirmado.** Com o código errado aparece "Cupom inválido, inativo ou expirado.". O código certo em minúsculas e com espaços aplicou −R$ 5,00 · `.qa/shots/cli15r4/15-cupom-errado.png`, `16-cupom-ok.png`
- **R1-34 / R2-47: confirmado.** O diálogo pergunta antes de cancelar ("Dá para cancelar enquanto a loja ainda não começou a preparar."), e a loja vê "O cliente cancelou o pedido." · `.qa/shots/loja15r4/07-encerrados-com-cancelado.png`

Total: 12 reconferidos (contando R1-02/R1-49 e R1-34/R2-47 como um cada), 12 confirmados, 0 parciais, 0 voltaram.

## Prontidão Google Play
- **Pré-lançamento:** 17 telas auditadas.
  - Alvos menores que 48 dp: 0. Sem rótulo: 0. Crashes: 0. Respostas 5xx: 0.
  - Contraste: só falsos positivos (a letra "p" do mascote e os emojis 🍔🥤).
  - Erros de console: só os esperados (401 do getMe antes do login, 400 do código errado, `navigator.vibrate` bloqueado pelo navegador).
  - O primeiro `/login` levou 16 s (slow-open), mas foi logo depois de reiniciar o Metro.
- **Core app quality:**
  - Voltar: ok (checkout → sacola com o cupom guardado).
  - Girar: ok (Meus pedidos em paisagem).
  - Segundo plano por 4 s: ok, sem perder a tela.
  - Permissões: ok. O motoboy só vê um aviso pedindo para permitir a localização; não há pedido automático.
- **Políticas:**
  - **Excluir conta:** em Perfil › "Excluir minha conta" (não usei).
  - **Privacidade:** em Perfil › "Termos e privacidade (LGPD)".
  - **Dados pedidos:** endereço, troco, código de entrega, foto da entrega (motoboy, opcional), localização do motoboy. O telefone do motoboy aparece para a cliente.
  - **Bens digitais:** nenhum (o resgate do Clube é com pontos).
  - **Denúncia de conteúdo:** não vi opção de denúncia na tela de avaliação da cliente.

## O que funcionou bem
- As três telas andam juntas em 0–6 s, sem recarregar, inclusive no cancelamento.
- O motoboy agora sabe exatamente quanto cobrar e quanto devolver, desde a oferta até a porta.
- O cartão do pedido na loja, o acompanhamento e Vendas mostram os mesmos números, com cupom e entrega.
- O botão principal de cada etapa do motoboy fica à mão, acima do mapa.
- Os avisos acompanham cada etapa, inclusive "saiu para entrega", e levam ao pedido certo.
- O fluxo de cupom do Clube funciona de ponta a ponta: resgate, aviso na sacola, aplicar em minúsculas e desconto em todas as telas.

```json
{"persona":"15-ponta-a-ponta","completed":true,"rechecks":[{"id":"R3-58","result":"confirmado"},{"id":"R3-59","result":"confirmado"},{"id":"R3-60","result":"confirmado"},{"id":"R3-61","result":"confirmado"},{"id":"R3-62","result":"confirmado"},{"id":"R3-14","result":"confirmado"},{"id":"R3-63","result":"confirmado"},{"id":"R3-64","result":"confirmado"},{"id":"R3-41","result":"confirmado"},{"id":"R2-65","result":"confirmado"},{"id":"R1-02","result":"confirmado"},{"id":"R1-49","result":"confirmado"},{"id":"R1-34","result":"confirmado"},{"id":"R2-47","result":"confirmado"}],"findings":[{"severity":"P3","title":"Loja mostra 'Procurando motoboy…' e 'Chamar motoboy' juntos","screen":"lojista pedidos","area":"fluxo"},{"severity":"P3","title":"Aviso 'Entrega a caminho' abre o mapa sem o código de entrega","screen":"notificações / acompanhar entrega","area":"fluxo"}],"play":{"screens":17,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil › Excluir minha conta","privacyPolicy":"Perfil › Termos e privacidade","digitalPurchases":[],"ugcReport":null,"dataCollected":["endereço","troco","código de entrega","foto da entrega (motoboy)","localização do motoboy","telefone do motoboy exibido à cliente"]}}
```