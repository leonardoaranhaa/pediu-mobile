# Relatório QA — 14-admin

**Persona:** Equipe Pediu, operação e suporte · **Dispositivo:** desktop · **Tema:** light/classic
**Cobertura:** Reconferência curta só de R5-07 e R2-102, na versão `a43af77` (`git rev-parse --short HEAD`), com gestos reais e prints. Não fiz a missão completa, como pedido.
- O `scripts/qa-stack.sh` falhou com "Failed to get the SHA-1". Subi o site com o comando alternativo do passo 4.
- O rascunho do suporte (parte b do R2-102) não foi testado de novo: não havia chamado aberto ("0 Chamados abertos"). Na rodada 5 ele já estava confirmado.

## Achados
Nenhum achado novo.

## Reverificação de correções
- **R5-07: confirmado.**
  - Abri o app pela primeira vez, toquei em "Pular" e entrei como admin. O app foi para `/admin` (`.qa/shots/admin-r6/02-01-apos-login.png`).
  - Depois fechei o app e abri de novo pelo ícone (`/`) já logado, três vezes. Nas três caí no Painel do Pediu, não na Home de cliente (`.qa/shots/admin-r6/03-02-abrir-icone-1.png`, `04-02-abrir-icone-2.png`, `05-02-abrir-icone-3.png`).
  - Um link com aba (`/?tab=orders`, simulando abrir uma notificação) continua na aba Pedidos, como a correção previa (`.qa/shots/admin-r6/07-07-link-aba-pedidos.png`).
- **R2-102: confirmado.**
  - A única parte que faltava era a abertura já logado, que é o R5-07 acima.
  - A seta de voltar do Painel leva ao Perfil, que tem "Abrir o Painel do Pediu" no topo (`.qa/shots/admin-r6/06-06-seta-voltar-do-painel.png`).

## Prontidão Google Play
- **Pré-lançamento:** 2 telas auditadas (Painel na abertura e Perfil depois de voltar) · alvos <48dp: 0 · sem rótulo: 0 · contraste: 0 · crashes: 0.
  - O único erro no console foi um 401 em getMe antes do login. É esperado, porque a pessoa ainda não entrou.
- **Core app quality:**
  - voltar ok: a seta leva do Painel ao Perfil, e o voltar do Android no Perfil fecha o app.
  - girar: não testado.
  - segundo plano/reabrir: ok, cai no Painel.
  - permissões: nenhuma foi pedida.
- **Políticas:** não reconferidas nesta rodada. Na rodada 4 estavam assim:
  - privacidade em Perfil › Termos e privacidade;
  - denúncia de conteúdo em Admin › Denúncias.

## O que funcionou bem
- O admin entra no Painel tanto depois do login quanto ao reabrir o app, sem passar pela Home de cliente.
- Links com aba não são desviados para o Painel.

```json
{"persona":"14-admin","completed":true,"rechecks":[{"id":"R5-07","result":"confirmado"},{"id":"R2-102","result":"confirmado"}],"findings":[],"play":{"screens":2,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":null,"resumeOk":true,"deleteAccount":null,"privacyPolicy":"Perfil › Termos e privacidade (rodada 4; não reconferido)","digitalPurchases":[],"ugcReport":"Admin › Denúncias (rodada 4; não reconferido)","dataCollected":["nome","e-mail"]}}
```