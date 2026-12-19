# Relatório QA — 04-cliente-cupons

**Persona:** Diego, 28, só compra com desconto · **Dispositivo:** phone (lojista em tablet) · **Tema:** light/classic
**Cobertura:** Missão completa. Visitei o Clube e o Pediu Vantagens. Testei cupom inválido (com erro de digitação), cupom já usado, cupom válido do Clube (em minúsculas e com espaço), mudança na sacola depois de aplicar o cupom, as 4 formas de pagamento com cupom, recarga da página, falta de internet e letra grande. Finalizei pedido com cupom (#9, dinheiro) e o lojista aceitou. O ambiente local não tem nenhum cupom semeado e não existe tela de admin para criar um. Por isso fiz primeiro um pedido completo (#7, R$ 88,80, com lojista e motoboy fazendo o outro lado) para juntar pontos e resgatar o cupom do Clube. Também fiz um pedido PIX com cupom (#8) e o cancelei. Não deu para testar "cupom abaixo do mínimo": o cupom do Clube não tem mínimo e não existe outro cupom no ambiente. Modo escuro não foi testado porque a persona usa modo claro. Na subida, o `qa-stack.sh` falhou no Metro ("Failed to get the SHA-1 … react-native-css-interop/.cache/web.css"); depois de reiniciar o Metro com `--clear`, funcionou.

## Achados

### [P2] Cupom aplicado some sem aviso ao sair do checkout
- **Onde:** /checkout → /cart → /checkout
- **Passos:** 1. Aplicar CLUBE-FQM4CSNE no checkout (total R$ 8,00). 2. Voltar à sacola e tocar + no refrigerante. 3. Tocar em "Continuar o pedido".
- **Esperado:** o cupom continua aplicado e o desconto é recalculado, ou o app avisa que o cupom foi tirado.
- **Aconteceu:** o checkout volta sem o cupom (Total R$ 19,00, campo vazio) e não avisa nada. Acontece também ao recarregar a página. Só o "Usar no pedido" (`?coupon=`) mantém o cupom. O valor cobrado é coerente, mas é fácil pagar sem desconto.
- **Evidência:** `.qa/shots/diego/33-26-checkout-depois-mudar.png`: o checkout mostra R$ 19,00 e o campo do cupom vazio.
- **Frequência:** sempre

### [P2] Cupom inválido some com a conferência do pedido e mostra "Atualizar cotação"
- **Onde:** /checkout, card "Conferência do pedido"
- **Passos:** 1. Sacola com 1 item. 2. Digitar BEMVIDNDO10 (código errado) e tocar em Aplicar.
- **Esperado:** os itens e os valores continuam na tela, com uma mensagem clara junto ao campo do cupom.
- **Aconteceu:** os itens e o subtotal somem. No lugar aparecem "Cupom inválido, inativo ou expirado", o botão "Atualizar cotação" (jargão) e "Total estimado". Embaixo do campo só aparece "O cupom não foi aplicado. Remova-o ou informe outro código.", e o botão vira "Remover →". O mesmo acontece com cupom já usado ("Este cupom já atingiu o limite de usos" aparece só lá em cima).
- **Evidência:** `.qa/shots/diego/14-08-cupom-invalido.png` e `37-29-reuso.png`: a conferência foi trocada pelo erro e pelo botão "Atualizar cotação".
- **Frequência:** sempre

### [P3] Depois de pedir, o desconto não aparece em lugar nenhum
- **Onde:** Acompanhar pedido (#9) e painel do lojista
- **Passos:** 1. Fechar um pedido com cupom (Açaí R$ 21 + entrega R$ 7 − cupom R$ 5). 2. Abrir "Acompanhar pedido".
- **Esperado:** o pedido mostra subtotal, entrega e desconto do cupom.
- **Aconteceu:** mostra só "Total: R$ 23,00" e "Açaí R$ 21,00", sem as linhas de taxa e desconto. O card do lojista também mostra só R$ 23,00 e não indica que houve cupom.
- **Evidência:** `.qa/shots/diego/52-36-track9.png`
- **Frequência:** sempre

### [P3] Resgatar desabilitado sem explicar o motivo
- **Onde:** /club
- **Passos:** 1. Entrar com 37 pts. 2. Tocar em "Resgatar 100 pts (R$ 5)".
- **Esperado:** um texto como "Faltam 63 pts para o resgate".
- **Aconteceu:** o botão fica rosa apagado e o toque não faz nada. A única conta de "faltam" na tela é a do nível Prata.
- **Evidência:** `.qa/shots/diego/06-04-resgatar-sem-pontos.png`
- **Frequência:** sempre

### [P3] Não há onde achar os cupons sem o banner
- **Onde:** Perfil / Início
- **Passos:** procurar "Meus cupons" ou "Vantagens".
- **Aconteceu:** o Perfil não tem entrada para Clube ou cupons. A tela /coupons só abre por um banner que aparece quando existe cupom público. Os cupons do Clube só ficam no fim da tela do Clube.
- **Evidência:** `.qa/shots/diego/07-04-perfil.png`
- **Frequência:** sempre

### [P3] Com letra grande (1,4×), valores do checkout quebram em duas linhas
- **Onde:** /checkout, Conferência
- **Aconteceu:** aparece "R$" numa linha e "23,00" na outra; o desconto fica "− R$ / 5,00". É parte do que o R1-39 dizia estar resolvido ("preço não quebra").
- **Evidência:** `.qa/shots/diego/47-33-checkout-letra-grande.png`
- **Frequência:** sempre

### [P3] Botões − e + da quantidade na tela do produto com 44×44
- **Onde:** tela do produto (Refrigerante lata)
- **Aconteceu:** o playAudit acusou alvo de toque abaixo de 48 dp. O R1-17 corrigiu esses botões só na sacola. Os botões Pular/Próximo das dicas do tour também medem 44 de altura.
- **Evidência:** `.qa/play-audit/diego.jsonl`, telas "produto" e "home"
- **Frequência:** sempre

### [P3] "Copiar código" falhou (incerto)
- **Onde:** /club, Seus cupons
- **Aconteceu:** apareceu "Não deu para copiar. Selecione o código e copie." A mensagem é educada. Provavelmente é limitação do navegador de teste (sem permissão de área de transferência); precisa confirmar em aparelho.
- **Evidência:** `.qa/shots/diego/30-25-copiado.png`
- **Frequência:** uma vez

## Reverificação de correções
- R1-02: confirmado. "clube-fqm4csne" com espaço na frente foi aceito e deu −R$ 5,00 · `.qa/shots/diego/31-25-cupom-pedido-pequeno.png`
- R1-49: parcial. Agora tem "Copiar código", validade e "Usar no pedido". Mas o botão ainda vira "Remover" depois de um cupom inválido · `.qa/shots/diego/29-24-cupom-card.png`, `14-08-cupom-invalido.png`
- R1-13: confirmado. Escolha obrigatória contornada em vermelho, com aviso acima do botão · `.qa/shots/diego/19-11-pos-add.png`
- R1-15: confirmado. Com letra grande, o botão Aplicar desce para baixo do campo · `.qa/shots/diego/49-34-campo-cupom-letra-grande.png`
- R1-16: confirmado. Sem internet aparece "Sem conexão…", a sacola continua salva e a tela se recupera sozinha · `.qa/shots/diego/55-37-offline-cupom.png`
- R1-17: confirmado na sacola (playAudit 0). Os −/+ da tela do produto continuam com 44 dp (achado acima).
- R1-34: confirmado. "Cancelar pedido?" pede confirmação · `.qa/shots/diego/40-31-cancelar.png`
- R1-39 (Parcial): o preço quebra com letra grande no checkout (achado acima) · `.qa/shots/diego/47-33-checkout-letra-grande.png`
- R1-50 (Parcial): "Continuar escolhendo" volta à loja e a barra não cobre o último item (confirmado). No web, o voltar na aba Perfil fica no Perfil, sem ir ao Início, igual ao descrito.
- R1-51: confirmado no texto do PIX. Diz que ainda não há QR, sem prometer nada · `.qa/shots/diego/36-28-pix.png`

## Prontidão Google Play
- **Pré-lançamento:** 18 telas auditadas · alvos <48dp: 3 reais (−/+ do produto, Pular/Próximo do tour) · sem rótulo: 0 · contraste: 0 real (o "Pular" com 1,08 é texto branco sobre o vermelho/foto do onboarding e é legível no print) · crashes: 0 · 5xx: 0. A primeira abertura do /login levou 14,9 s (bundle de desenvolvimento, R1-40).
- **Core app quality:** voltar ok (checkout → sacola → loja) · girar ok (o pagamento em dinheiro e o checkout se mantiveram) · segundo plano/reabrir ok para a sacola, mas a recarga perde o cupom · permissões: nenhuma foi pedida na minha jornada (o motoboy vê um aviso de localização só na entrega).
- **Políticas:** excluir conta: Perfil → "Excluir minha conta" · privacidade: Perfil → "Termos e privacidade" · dados pedidos: e-mail, nome, endereço completo com CEP · bens digitais: nenhum (pontos do Clube são ganhos, não comprados) · denúncia de conteúdo: não está na minha área (só vi "Avaliar pedido").

## O que funcionou bem
- "Usar no pedido" no Clube leva ao checkout com o cupom já aplicado.
- O total com desconto se manteve certo ao trocar PIX, Dinheiro, Débito e Crédito.
- Cupom já usado é recusado, e cancelar o pedido devolve o cupom ao Clube.
- O troco abaixo do total é barrado com uma mensagem clara.
- Os pontos entram certinho depois da entrega (37 → 125) e o saldo baixa no resgate (125 → 25).
- O fluxo lojista e motoboy (aceitar, preparar, chamar, retirar, código, entregar) correu sem travar.

```json
{"persona":"04-cliente-cupons","completed":true,"rechecks":[{"id":"R1-02","result":"confirmado"},{"id":"R1-49","result":"voltou"},{"id":"R1-13","result":"confirmado"},{"id":"R1-15","result":"confirmado"},{"id":"R1-16","result":"confirmado"},{"id":"R1-17","result":"confirmado"},{"id":"R1-34","result":"confirmado"},{"id":"R1-39","result":"voltou"},{"id":"R1-50","result":"confirmado"},{"id":"R1-51","result":"confirmado"}],"findings":[{"severity":"P2","title":"Cupom aplicado some sem aviso ao sair do checkout ou recarregar","screen":"checkout","area":"fluxo"},{"severity":"P2","title":"Cupom inválido some com a conferência e mostra 'Atualizar cotação'; botão vira Remover","screen":"checkout","area":"texto"},{"severity":"P3","title":"Desconto não aparece no acompanhamento nem no painel do lojista","screen":"acompanhar pedido","area":"dados"},{"severity":"P3","title":"Resgatar desabilitado sem dizer quantos pontos faltam","screen":"clube","area":"texto"},{"severity":"P3","title":"Sem entrada para cupons/Clube no Perfil","screen":"perfil","area":"fluxo"},{"severity":"P3","title":"Com letra grande, valores do checkout quebram em duas linhas","screen":"checkout","area":"layout"},{"severity":"P3","title":"Botões −/+ do produto e Pular/Próximo do tour com 44 dp","screen":"produto","area":"acessibilidade"},{"severity":"P3","title":"Copiar código falhou (incerto, navegador de teste)","screen":"clube","area":"erro"}],"play":{"screens":18,"touchTarget":3,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil > Excluir minha conta","privacyPolicy":"Perfil > Termos e privacidade","digitalPurchases":[],"ugcReport":null,"dataCollected":["e-mail","nome","endereço com CEP"]}}
```