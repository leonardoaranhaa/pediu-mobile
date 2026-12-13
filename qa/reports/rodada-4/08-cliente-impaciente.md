# Relatório QA — 08-cliente-impaciente

**Persona:** Pedro, 19, toca em tudo rápido e com internet ruim · **Dispositivo:** phone (390×844) · **Tema:** light/classic
**Commit testado:** `bd82595`

**Cobertura:** Reconferi com gestos reais os 5 itens da rodada 3 da minha persona (R3-47 a R3-51), com print de cada um. Depois fiz a missão por pouco tempo:
- toque duplo em Pular, em Adicionar e no Pular do tour;
- login errando a senha antes;
- checkout com "internet ruim" de três jeitos: resposta perdida; resposta perdida com a conferência também falhando, seguida de recarregar; e de voltar à sacola;
- loja offline e cancelar offline;
- girar a tela, segundo plano e reabrir no checkout;
- conferi no lojista se chegaram pedidos duplicados.

Notas do ambiente:
- O `qa-stack.sh` falhou no Metro (erro de SHA-1 do `web.css`). Reiniciei o Metro como o runbook manda e funcionou.
- A internet ruim foi simulada no navegador do teste: o `orders.create` chega ao servidor e a resposta é cortada.
- Usei rota direta só para reabrir o app onde eu estava.
- Os pedidos de teste #7 a #11 da Loja Simulada 3 foram cancelados pelo app no fim. O #9 também foi criado por um script que rodei de novo sem querer.
- Não testei as duas janelas no mesmo pedido: abri `/order/11`, uma rota que eu inventei e que não existe. Não é bug do app.
- Não testei modo escuro (a persona usa claro), tablet nem fonte grande.

## Achados

### [P2] Com a sacola de outra loja, "Adicionar ao pedido" na folha do produto da home não mostra nada: o aviso fica escondido atrás da folha
- **Onde:** Início → "Pratos perto de você" → folha do produto (com conta)
- **Passos:**
  1. Ter o Açaí da Loja Simulada 3 na sacola.
  2. Na home, tocar em "Refrigerante lata (Loja Simulada 5)".
  3. Tocar em "Adicionar ao pedido", uma ou duas vezes.
- **Esperado:** um aviso visível. O melhor seria a mesma pergunta "Trocar a sacola?" que a página do produto já faz (R2-23).
- **Aconteceu:**
  - A folha continua aberta e nada muda na tela.
  - O aviso "Sua sacola é de Restaurante. Não misture com Mercado no mesmo pedido." aparece na página, mas atrás da folha (y≈711, por baixo do botão).
  - Pelo código, a folha da home usa `notify(result.error)` e não `addOrOfferBagSwap` (`app/(tabs)/index.tsx`, `addToCart`). Então não há opção de trocar a sacola.
  - É o mesmo tipo de problema de camada do R3-48, em outro caminho.
- **Evidência:** `.qa/shots/pedro08r4/16-refri-conflito-300.png`: só a folha do produto, sem aviso visível. `13-folha-adicionar-duplo-logado.png` e `15-refri-outra-loja-1toque.png` mostram o mesmo.
- **Frequência:** sempre (3 de 3)

### [P3] Recarregar enquanto o app confere a resposta perdida leva ao Início sem dizer se o pedido foi (incerto)
- **Onde:** /checkout
- **Passos:**
  1. Confirmar pedido com a resposta perdida e a conferência falhando. Aparece "A conexão caiu antes da resposta. Conferindo se o pedido chegou à loja...".
  2. A internet volta e eu recarrego.
- **Esperado:** "Seu pedido #8 foi recebido", ou abrir a confirmação.
- **Aconteceu:**
  - Caí no Início com a sacola vazia e sem nenhum aviso. Só em Pedidos descobri que o #8 existia, um só.
  - Antes de recarregar, ficou mais de 12 s em "Conferindo..." sem botão nem prazo.
  - Não duplicou.
- **Evidência:** `.qa/shots/pedro08r4/22-nao-enviado.png`, `23-apos-recarregar.png`, `25-conferindo-12s.png`
- **Frequência:** uma vez (recarregar); o "Conferindo" sem fim aconteceu sempre enquanto estava offline (3 de 3)

## Reverificação de correções
- **R3-47: confirmado.**
  - Resposta perdida: o app consultou `byCheckoutKey`, achou o pedido e abriu "Pedido confirmado #7" sozinho.
  - Resposta perdida, conferência falhando e depois voltar à sacola → Continuar → checkout: o app achou e mostrou o pedido "#11" sem criar outro.
  - Recarregar: só o #8.
  - O lojista viu um pedido por tentativa (#7 a #10), nenhum duplicado.
  - Prints: `.qa/shots/pedro08r4/21-resposta-perdida.png`, `32-checkout-de-novo.png`, `.qa/shots/loja3-pedro08r4/01-lojista-pedidos.png`
- **R3-48: confirmado.** Sem conta, "Adicionar ao pedido" na folha da home fecha a folha e mostra "Para continuar, entre no Pediu" por cima. "Já tenho conta" é o elemento de cima no ponto do toque. Depois do login, a pessoa volta ao produto com "Suas escolhas continuam aqui". O produto testado (Açaí) não tem opções, então conferi só a quantidade. · `06-adicionar-visitante.png`, `12-depois-login.png`
- **R3-49: confirmado.**
  - Toque duplo em "Pular" da abertura: não abriu Notificações, parou no tour.
  - Toque duplo no "Pular" do tour e no "Adicionar ao pedido" da folha (com e sem conta): o segundo toque não caiu na aba Pedidos.
  - Prints: `02-depois-pular-duplo.png`, `06-adicionar-visitante.png`
- **R3-50: confirmado.** Loja aberta offline mostra "Sem conexão com a internet. A loja abre sozinha quando a conexão voltar." e abre sozinha quando a internet volta. · `37-loja-offline-2.png`, `38-loja-online-de-novo-2.png`
- **R3-51: confirmado.** As notificações sem conta têm o botão "Criar conta ou entrar". · `04-notificacoes-visitante.png`
- **De rodadas anteriores, na passagem:**
  - R2-84: confirmado. Cancelar offline diz "O pedido não foi cancelado". · `35-cancelar-offline.png`
  - R2-35: confirmado. O diálogo diz "Cancelar o pedido #11 da Loja Simulada 3?". · `36-pedidos-cancelados.png`
  - R2-34: confirmado. Depois de girar, ir para segundo plano e reabrir, o checkout manteve Débito e o item. · `41-checkout-reaberto.png`

Total: 5 itens R3 reconferidos · 5 confirmados · 0 parciais · 0 voltaram.

## Prontidão Google Play
- **Pré-lançamento:** 10 telas auditadas: abertura, notificações, folha do produto, folha de entrar, login, sacola, checkout, meus pedidos, loja offline e pedidos do lojista.
  - Alvos menores que 48 dp: 0 · sem rótulo: 0 · contraste: 0 · crashes: 0 · 5xx: 0.
  - Console: só o 401 esperado do getMe sem conta e os erros de rede que eu mesmo provoquei.
  - `slow-open` de 13 s na primeira abertura, por causa do bundle do Metro em modo dev logo depois do reinício. Não conta como achado.
- **Core app quality:**
  - Voltar: ok (checkout → sacola, loja → Início).
  - Girar: ok.
  - Segundo plano e reabrir: ok.
  - Permissões: nenhuma foi pedida nesse fluxo.
- **Políticas:**
  - Excluir conta: não visitado nesta rodada; na rodada 3 estava no Perfil.
  - Privacidade: não visitada.
  - Dados pedidos: e-mail, senha e endereço.
  - Bens digitais: nenhum no fluxo.
  - Denúncia de conteúdo: fora da minha área.

## O que funcionou bem
- Internet ruim no Confirmar não gera mais pedido duplicado, e na maioria das vezes o app acha o pedido sozinho e mostra a confirmação.
- Os toques duplos não atravessam mais as folhas nem a abertura.
- As mensagens offline falam de conexão, em português claro, e a tela se recupera sozinha.
- O checkout guarda o pagamento escolhido mesmo depois de girar, sair e reabrir.

```json
{"persona":"08-cliente-impaciente","completed":true,"rechecks":[{"id":"R3-47","result":"confirmado"},{"id":"R3-48","result":"confirmado"},{"id":"R3-49","result":"confirmado"},{"id":"R3-50","result":"confirmado"},{"id":"R3-51","result":"confirmado"},{"id":"R2-84","result":"confirmado"},{"id":"R2-35","result":"confirmado"},{"id":"R2-34","result":"confirmado"}],"findings":[{"severity":"P2","title":"Sacola de outra loja: aviso escondido atrás da folha do produto da home, sem opção de trocar a sacola","screen":"início/folha do produto","area":"fluxo"},{"severity":"P3","title":"Recarregar durante a conferência do pedido leva ao Início sem dizer se o pedido foi; 'Conferindo...' sem prazo nem botão offline (incerto)","screen":"checkout","area":"fluxo"}],"play":{"screens":10,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":null,"privacyPolicy":null,"digitalPurchases":[],"ugcReport":null,"dataCollected":["e-mail","senha","endereço"]}}
```