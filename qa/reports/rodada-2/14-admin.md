# Relatório QA — 14-admin

**Persona:** Equipe Pediu, operação e suporte · **Dispositivo:** desktop (com tela touch; também conferi no celular 390 px e em paisagem) · **Tema:** light/classic
**Cobertura:**
- **Concluído:** entrei como admin e passei pelas 10 telas do /admin: usuários, entregadores, lojas, pedidos, gorjetas, pagamentos, crédito, suporte, auditoria e inteligência. Recusei e reaprovei uma loja, suspendi e reaprovei um motoboy, gerei código de nova senha e respondi um chamado aberto por um cliente (janela de cliente u3). Testei cliente e lojista abrindo links do admin.
- **Não foi possível:** aprovar um cadastro *novo*, porque os dados de exemplo não têm loja nem motoboy em análise. Testei o ciclo recusar/aprovar em cadastros já aprovados.
- **Ferramenta:** o perfil "desktop" do lib.cjs não aceita toque. Liguei `hasTouch` só no meu script (`.qa/14-admin/common.cjs`).
- **Ambiente:** o `qa-stack.sh` falhou no primeiro bundle (cache do NativeWind). Reiniciei o Metro com `--clear` e funcionou.

## Achados

### [P1] Recusar loja e suspender motoboy acontecem na hora, sem confirmação e sem motivo
- **Onde:** /admin/stores e /admin/couriers
- **Passos:** 1. Painel do Pediu → Estabelecimentos. 2. Tocar "Recusar" na Loja Simulada 2, que está aprovada e aberta. 3. Entregadores → tocar "Suspender perfil".
- **Esperado:** pedir confirmação ("Recusar a Loja X? Ela some do app agora") e um motivo, que o lojista ou motoboy veria.
- **Aconteceu:** a loja passou a "Não aprovada" na hora e sumiu da busca do cliente. O motoboy ficou "Suspenso" na hora (o servidor gravou o motivo genérico "Suspensão administrativa"). Nenhuma caixa de confirmação. "Recusar" fica colado em "Aberta" e "Flash", em botões de 30 px.
- **Evidência:**
  - `.qa/shots/14-admin/18-recusar-loja.png`: loja #4 já "Não aprovada".
  - `.qa/shots/cliente-u3/04-busca-loja-recusada.png`: a busca não encontra a loja.
  - `.qa/shots/14-admin/20-suspender-motoboy.png`: Motoboy 2 "Suspenso".
- **Frequência:** sempre

### [P2] Inteligência: Salvar com valor inválido falha sem avisar
- **Onde:** /admin/intelligence
- **Passos:** 1. Preço de 1 crédito = "-5" → Salvar. 2. Trocar para "1,50" → Salvar.
- **Esperado:** aviso no campo ("use valor positivo", "use vírgula ou ponto") ou confirmação de "Salvo".
- **Aconteceu:** a API respondeu 400 e nada apareceu na tela. O resumo continua "R$ 1,00". Os campos mostram o valor atual como texto cinza de exemplo, então não dá para saber o que está salvo.
- **Evidência:** `.qa/shots/14-admin/30-ia-neg-fim.png`, `.qa/shots/14-admin/31-ia-1-50.png`. O console registrou "400 (Bad Request)".
- **Frequência:** sempre

### [P2] Auditoria não diz o que foi decidido nem quem fez
- **Onde:** /admin/audit
- **Passos:** 1. Recusar e depois reaprovar a loja #4. 2. Abrir Auditoria.
- **Esperado:** "Loja Simulada 2 recusada por Admin Simulação".
- **Aconteceu:** as duas ações aparecem iguais, como "store_reviewed · store #4". A decisão (recusada/aprovada) só existe no banco. Não mostra quem fez, e os nomes são códigos em inglês (courier_suspended, support_ticket_status_updated). Todas as minhas ações foram gravadas.
- **Evidência:** `.qa/shots/14-admin/34-auditoria-fim.png`
- **Frequência:** sempre

### [P2] Pedidos e pagamentos sem detalhe e com códigos crus
- **Onde:** /admin/orders e /admin/payments
- **Passos:** 1. Pedidos → tocar "#6 · Entregue". 2. Pagamentos.
- **Esperado:** abrir o pedido (itens, cliente, loja, motoboy). Pagamentos com valor e forma de pagamento em português.
- **Aconteceu:**
  - Tocar no pedido não abre nada.
  - A linha diz só "Loja #4 · cliente #12".
  - Pagamentos mostra "CASH" e "CARD_DEBIT", sem valor.
  - Não há como conferir se os totais batem.
- **Evidência:** `.qa/shots/14-admin/32-pedido-6.png`, `.qa/shots/14-admin/13-sec-Pagamentos.png`
- **Frequência:** sempre

### [P2] Lojista reprovado vê o tour dizendo "Sua loja já está no mapa"
- **Onde:** início do lojista (m1, loja #4)
- **Passos:** 1. O admin recusa a loja #4. 2. O lojista abre o app.
- **Esperado:** só o aviso de reprovação, de preferência com o motivo.
- **Aconteceu:** o aviso "Sua loja foi reprovada" aparece e, logo abaixo, o tour diz "PASSO 1 DE 5 · Sua loja já está no mapa."
- **Evidência:** `.qa/shots/lojista-m1/02-lojista-loja-recusada.png`
- **Frequência:** sempre

### [P2] Motoboys aprovados sem documentos
- **Onde:** /admin/couriers
- **Aconteceu:** os 3 motoboys aparecem "Aprovado" com "Documentos ainda não enviados". A própria tela diz para conferir CNH e foto antes de aprovar. Pode ser só efeito dos dados de exemplo; vale checar se o servidor deixa aprovar sem documento.
- **Evidência:** `.qa/shots/14-admin/19-entregadores.png`
- **Frequência:** sempre

### [P2] Botões de ação pequenos (abaixo de 48 dp)
- **Onde:**
  - Lojas: Recusar, Aberta, Flash OFF, Restaurante, Mercado, Serviço, com 30 px de altura.
  - Filtros de Pedidos e Gorjetas: 34 px.
  - Status do chamado: 30 px.
  - "Excluir minha conta": 45 px.
- **Evidência:** `.qa/play-audit/14-admin.jsonl`, `.qa/shots/14-admin/36-lojas-celular.png`
- **Frequência:** sempre

### [P3] Jargão e inglês nas telas de operação
- **Onde:**
  - Gorjetas: "TIP OPS", "Settlements de gorjeta", "Payout via provider", "Pool", "user #3".
  - Crédito: "Ledger", "loyalty", "crédito mercante".
  - Acesso negado: "exige papel admin", "OPS".
  - Suporte: "usuário #10" sem nome.
- **Evidência:** `.qa/shots/14-admin/12-sec-Gorjetas.png`, `.qa/shots/14-admin/14-sec-Cr-dito-Fiado.png`
- **Frequência:** sempre

### [P3] Polimento da navegação do admin
- O admin entra na vitrine de cliente; o painel fica no Perfil.
- O rótulo "Administração" no Perfil parece um botão e não faz nada.
- Usuários não tem busca nem filtro.
- "Aprovar novamente" aparece em vermelho, como ação destrutiva.
- Inteligência mostra só a configuração, não o uso de IA por loja.
- O rascunho da resposta de suporte se perde ao fechar e reabrir o app (sai e volta continua guardando).
- **Evidência:** `.qa/shots/14-admin/04-perfil.png`, `.qa/shots/14-admin/20-suspender-motoboy.png`, `.qa/shots/14-admin/38-relaunch.png`
- **Frequência:** sempre

## Reverificação de correções
- **R1-01:** confirmado. Termos e Política de privacidade abrem em /account/privacy, com "Aceitar versão 1.0" e "Exportar meus dados". `.qa/shots/14-admin/39-termos-privacidade.png`
- **R1-04:** confirmado no web. "Sair da conta" pede confirmação ("Sair da conta? Você volta para a tela de entrada."). "Excluir minha conta" abre a explicação e pede a senha. `.qa/shots/14-admin/43-sair-conta.png`, `.qa/shots/14-admin/42-excluir-conta.png`
- **R1-22:** confirmado. Loja recusada pelo admin mostra "Sua loja foi reprovada" ao lojista (mas veja o achado do tour acima). `.qa/shots/lojista-m1/02-lojista-loja-recusada.png`
- **R1-03:** confirmado no que é da minha área. O admin vê "PIX dos créditos: falta configurar" e nenhuma compra é oferecida. Não testei a compra pelo lojista. `.qa/shots/14-admin/17-sec-Intelig-ncia-e-cr-ditos.png`
- **R1-50 (Parcial):** sem mudança. No web, o voltar a partir do painel admin leva ao Perfil (?tab=profile), o que está certo. Não refiz o caso do voltar na aba Perfil.

## Prontidão Google Play
- **Pré-lançamento:** 16 telas auditadas · alvos menores que 48 dp: 73 (chips de ação e filtros do admin + Excluir minha conta) · sem rótulo: 0 · contraste: 0 · crashes: 0 · 5xx: 0. Os únicos erros no console foram o 401 do getMe antes do login e o 400 da Inteligência.
- **Core app quality:**
  - Voltar: ok. Seção → painel → Perfil.
  - Girar: ok. A tela de lojas em paisagem não perde nada.
  - Segundo plano/reabrir: ok para a tela. Reabrir volta em /admin/support; o rascunho se mantém ao sair e voltar, mas se perde ao fechar o app.
  - Permissões: nenhuma pedida no admin.
- **Políticas:**
  - **Excluir conta:** Perfil → "Excluir minha conta", com senha.
  - **Privacidade:** Perfil → Termos e privacidade.
  - **Dados pedidos:** no suporte, assunto e mensagem livres. O admin vê e-mail, nome e CNH dos motoboys.
  - **Bens digitais:** créditos de anúncio aparecem só na configuração (preço por crédito); nenhuma compra no admin.
  - **Denúncia de conteúdo:** não há fila de moderação de avaliações ou denúncias no admin. Só "Anúncios em análise", vazia.

## O que funcionou bem
- Cliente e lojista que abrem link do /admin veem "Acesso restrito" com botão de voltar.
- Suporte de ponta a ponta: o cliente abre o chamado, o admin responde e muda o status, e o cliente vê a resposta em "Abrir conversa".
- O código de nova senha avisa quando o e-mail não existe e mostra o código só na tela.
- O painel inicial é claro, e todas as ações administrativas ficaram gravadas no banco.
- Layout ok no celular e em paisagem.

```json
{"persona":"14-admin","completed":true,"rechecks":[{"id":"R1-01","result":"confirmado"},{"id":"R1-04","result":"confirmado"},{"id":"R1-22","result":"confirmado"},{"id":"R1-03","result":"confirmado"}],"findings":[{"severity":"P1","title":"Recusar loja e suspender motoboy sem confirmação nem motivo","screen":"/admin/stores, /admin/couriers","area":"fluxo"},{"severity":"P2","title":"Salvar configurações de IA falha calado (400) com valor inválido ou vírgula","screen":"/admin/intelligence","area":"erro"},{"severity":"P2","title":"Auditoria não mostra a decisão nem quem fez; códigos em inglês","screen":"/admin/audit","area":"texto"},{"severity":"P2","title":"Pedidos sem detalhe; pagamentos sem valor e com CASH/CARD_DEBIT","screen":"/admin/orders, /admin/payments","area":"dados"},{"severity":"P2","title":"Lojista reprovado vê o tour 'Sua loja já está no mapa'","screen":"lojista/início","area":"texto"},{"severity":"P2","title":"Motoboys aprovados sem documentos enviados","screen":"/admin/couriers","area":"dados"},{"severity":"P2","title":"Chips de ação/filtro do admin com 30-34 px","screen":"/admin/stores, orders, tips, support","area":"acessibilidade"},{"severity":"P3","title":"Jargão e inglês em Gorjetas, Crédito e Acesso restrito","screen":"/admin/tips, /admin/credit","area":"texto"},{"severity":"P3","title":"Navegação do admin: painel escondido no Perfil, sem busca de usuários, Aprovar novamente em vermelho, sem uso de IA por loja","screen":"/admin","area":"layout"}],"play":{"screens":16,"touchTarget":73,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil → Excluir minha conta (pede senha)","privacyPolicy":"Perfil → Termos e privacidade (/account/privacy)","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","texto livre do chamado de suporte","CNH e veículo do motoboy (visto pelo admin)"]}}
```