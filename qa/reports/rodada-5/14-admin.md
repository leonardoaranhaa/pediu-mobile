# Relatório QA — 14-admin

**Persona:** Equipe Pediu, operação e suporte · **Dispositivo:** tablet (820×1180). O preset desktop da `lib.cjs` não aceita toques: `tap` falha com "hasTouch must be enabled". · **Tema:** light/classic · **Commit testado:** `321aa98`

**Cobertura:** Reconferência curta de R2-102 e R2-54, feita só com gestos:
- apresentação → Pular → Perfil → Entrar, errando a senha uma vez e corrigindo;
- painel → Suporte, com o rascunho testado em segundo plano e depois de fechar e reabrir;
- Entregadores → Suspender perfil → Aprovar novamente (cancelado e depois confirmado) → Auditoria.

Um cliente (Cliente 2, no celular) abriu o chamado "Pedido veio frio" por Perfil › Ajuda › Falar com suporte. A missão completa não foi feita, como pedido.

O `qa-stack.sh` subiu o Postgres e a API, mas o Expo deu "Failed to get the SHA-1". Ele foi reiniciado com o comando alternativo do passo 4.

## Achados

### [P3] Abrir o app já logado leva o admin à Home de cliente, não ao Painel (resto do R2-102)
- **Onde:** abrir o app pelo ícone (`/`) com a sessão de admin salva.
- **Passos:**
  1. Entrar como admin. O app vai para `/admin`, como esperado.
  2. Fechar o app.
  3. Abrir de novo pelo ícone.
- **Esperado:** cair no Painel do Pediu, como acontece logo depois do login.
- **Aconteceu:** abre "Bom almoço, Admin!" com o cardápio de cliente. Para chegar ao Painel é preciso ir em Perfil › Painel do Pediu toda vez.
  - Recarregar a página dentro do admin mantém a tela, então só a abertura pelo ícone tem esse problema.
- **Evidência:** `.qa/shots/admin-r5b/03-r5-04-reabrir-logado.png` mostra a Home de cliente com "Bom almoço, Admin!".
- **Frequência:** sempre (3 de 3 aberturas).

## Reverificação de correções
- **R2-102: parcial.**
  - (a) Depois do login, o admin cai direto no Painel do Pediu (`/admin`): `.qa/shots/admin-r5b/02-r5-02-apos-login.png`.
  - (b) O rascunho "Oi! Sinto muito pelo lanche frio…" continua no chamado #1 depois de segundo plano e de fechar e reabrir: `.qa/shots/admin-r5b/06-r5-04-suporte-apos-reabrir.png`.
  - Falta: ao abrir o app já logado, ele ainda vai para a Home de cliente (achado acima).
- **R2-54: confirmado.**
  - Entregadores marca em vermelho "Documentos que faltam: foto da CNH, foto do veículo, selfie.": `.qa/shots/admin-r5b/07-r5-05-entregadores.png`.
  - Suspendi o Motoboy 2 com motivo e toquei "Aprovar novamente". Apareceu a confirmação "Aprovar Motoboy 2 sem documentos? Falta: … Prefira pedir o envio antes."
  - Cancelar manteve o motoboy Suspenso: `.qa/shots/admin-r5b/10-r5-07-apos-cancelar.png`. Confirmar aprovou.
  - A Auditoria registra "Entregador Motoboy 2 aprovado sem documentos" e a suspensão com o motivo: `.qa/shots/admin-r5b/12-r5-07-auditoria.png`.
  - O Motoboy 2 voltou para Aprovado, como estava antes do teste.
  - Não chamei a API direto para testar a recusa do servidor sem a confirmação.

## Prontidão Google Play
- **Pré-lançamento:** 5 telas auditadas (Painel, Suporte, Entregadores, confirmação, Auditoria).
  - 0 alvos menores que 48 dp, 0 sem rótulo, 0 de contraste, 0 crashes, 0 respostas 5xx.
  - O único erro no console é o 401 do `getMe` antes do login, que é esperado.
- **Core app quality:**
  - Voltar: ok. O "Voltar" que eu quis tocar era a seta do topo e me levou ao Painel, o que é lógico.
  - Girar: não testado nesta rodada.
  - Segundo plano e reabrir: ok, o rascunho e a tela se mantêm. Abrir pelo ícone cai na Home de cliente (achado acima).
  - Permissões: nenhuma é pedida no admin.
- **Políticas:** não reconferidas nesta rodada. Na rodada 4: privacidade em Perfil › Termos e privacidade; denúncia de conteúdo em Admin › Denúncias.
- **Dúvida (P3):** no web, a confirmação "aprovar sem documentos" é a caixa nativa do navegador (OK/Cancelar), sem os textos "Aprovar sem documentos" e "Voltar". Isso é de propósito em `lib/confirm.ts`.

## O que funcionou bem
- O login leva o admin direto ao Painel.
- O rascunho do suporte volta no chamado certo depois de sair e de fechar o app.
- Os documentos que faltam aparecem antes da decisão. Aprovar sem eles pede confirmação, explica o risco e fica na auditoria com o nome de quem aprovou.
- O motivo da suspensão aparece no cartão do motoboy e na auditoria.

```json
{"persona":"14-admin","completed":true,"rechecks":[{"id":"R2-102","result":"parcial"},{"id":"R2-54","result":"confirmado"}],"findings":[{"severity":"P3","title":"Abrir o app já logado leva o admin à Home de cliente, não ao Painel","screen":"/ (abrir o app pelo ícone)","area":"fluxo"}],"play":{"screens":5,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":null,"resumeOk":true,"deleteAccount":null,"privacyPolicy":"Perfil › Termos e privacidade (rodada 4; não reconferido)","digitalPurchases":[],"ugcReport":"Admin › Denúncias (rodada 4; não reconferido)","dataCollected":["nome","e-mail","CNH (número)","placa","mensagens de suporte"]}}
```

`git rev-parse --short HEAD` → `321aa98`