# Relatório QA — 08-cliente-impaciente

**Persona:** Pedro, 19, toca em tudo rápido e com internet ruim · **Dispositivo:** phone · **Tema:** light/classic
**Cobertura:** Fiz a missão inteira:
- Abri o app, pulei a apresentação e o tour, entrei na loja e no produto, e entrei na conta errando a senha antes.
- Sacola com toque duplo em Adicionar.
- Checkout: voltei no meio, recarreguei a página, girei a tela, mandei o app para segundo plano e fiquei offline ao confirmar (por 5 s e por 20 s).
- Toquei 3 vezes rápido em "Confirmar pedido".
- Abri o mesmo pedido em duas janelas e cancelei numa delas. A segunda janela foi aberta pelo link do pedido, com rota direta simulando um link.
- Cancelei um pedido estando offline.
- Do lado da loja (lojista Loja Simulada 5), conferi se chegaram pedidos duplicados e aceitei um pedido enquanto o cliente estava offline.
- Conferi Perfil, Termos e privacidade e Excluir conta.

Não testei tablet nem fonte grande, para manter o foco na missão.

Observação de ambiente: na primeira subida, o Metro deu erro "Failed to get the SHA-1 … react-native-css-interop/.cache/web.css". Reiniciei com `--clear` e funcionou. A primeira abertura levou 18 s (`slow-open`, compilação do Metro em desenvolvimento); as aberturas seguintes ficaram abaixo de 5 s.

## Achados

### [P2] Sem internet, o checkout fica só em "Criando pedido..." e não avisa da conexão (R1-16 voltou)
- **Onde:** /checkout
- **Passos:** 1. Pôr um item na sacola e ir em Continuar o pedido. 2. Ficar offline. 3. Tocar em Confirmar pedido. 4. Esperar 20 s.
- **Esperado:** aparecer "Sem conexão" com "Tentar de novo" (é o que diz a correção do R1-16).
- **Aconteceu:** o botão fica esmaecido em "Criando pedido..." os 20 s inteiros, sem nenhuma mensagem. Quando a internet volta, o pedido sai sozinho e aparece um pedido só (#9, um único POST de criação). A recuperação funciona, mas a pessoa não sabe o que está acontecendo.
- **Evidência:** `.qa/shots/pedro/26-checkout-offline-20s.png`: botão rosa "Criando pedido..." e nenhum aviso na tela.
- **Frequência:** sempre (2 de 2)

### [P2] Recarregar o checkout volta o pagamento para PIX e zera a gorjeta sem avisar
- **Onde:** /checkout
- **Passos:** 1. No checkout, escolher gorjeta R$ 2,00 e Dinheiro (total R$ 50,90). 2. Recarregar a página. 3. Rolar até Pagamento.
- **Esperado:** manter as escolhas, ou avisar que foram desfeitas.
- **Aconteceu:** PIX volta a ficar marcado, a gorjeta volta a R$ 0 e o total cai para R$ 48,90. A sacola é mantida. Girar a tela e ir para segundo plano **não** perdem as escolhas, só o recarregar.
- **Evidência:** `.qa/shots/pedro/21-checkout-dinheiro-gorjeta.png` (antes) e `.qa/shots/pedro/22-checkout-pos-reload.png` (depois: PIX marcado, R$ 48,90).
- **Frequência:** sempre

### [P2] A confirmação de cancelar não diz qual pedido, e a lista muda de ordem
- **Onde:** Meus pedidos (/?tab=orders)
- **Passos:** 1. Ter vários pedidos e ver a lista na ordem #10, #9, #8. 2. A loja aceita o #8. 3. Voltar à lista e tocar no primeiro "Cancelar pedido".
- **Esperado:** a pergunta dizer "Cancelar o pedido #8 da Loja Simulada 5?".
- **Aconteceu:** o #8, que está ativo, passou para o topo. O diálogo diz só "Cancelar pedido? Dá para cancelar enquanto a loja ainda não começou a preparar." Cancelei o #8, que a loja já tinha aceitado, achando que era outro.
- **Evidência:** `.qa/shots/pedro/35-cancelar-offline.png`: #8 no topo, com "Cancelar pedido" no mesmo lugar onde antes estava o do #10.
- **Frequência:** uma vez

### [P3] Cancelar offline não dá retorno e executa sozinho depois
- **Onde:** Meus pedidos
- **Passos:** 1. Ficar offline. 2. Tocar em Cancelar pedido e confirmar. 3. Voltar a ficar online.
- **Esperado:** um aviso de que está sem conexão; o cancelamento não deveria ficar pendente em silêncio.
- **Aconteceu:** durante 4 s nada muda na tela. Quando a internet volta, o pedido é cancelado sem novo aviso.
- **Evidência:** `.qa/shots/pedro/35-cancelar-offline.png` e `.qa/shots/pedro/36-cancelar-offline-voltou.png`
- **Frequência:** uma vez

### [P3] Acompanhar pedido offline não mostra que a informação está desatualizada
- **Onde:** /order/track?orderId=8
- **Passos:** 1. Abrir o acompanhamento. 2. Ficar offline. 3. A loja aceita o pedido.
- **Aconteceu:** a tela continua em "Pedido recebido", ainda com "Cancelar pedido", e não há indicação de que está sem conexão. Quando a internet volta, ela se atualiza sozinha para "Pedido aceito" (isso é bom).
- **Evidência:** `.qa/shots/pedro/33-track-offline.png`
- **Frequência:** sempre

### [P3] Escolha do ponto da carne se perde ao entrar na conta pelo produto
- **Onde:** /product/2
- **Passos:** 1. Sem conta, marcar "Ao ponto". 2. Tocar em Adicionar. 3. Tocar em "Já tenho conta" e entrar.
- **Aconteceu:** volta para o produto certo, mas nenhuma opção fica marcada. Além disso, só pede a conta depois de a pessoa montar o item.
- **Evidência:** `.qa/shots/pedro/12-pos-login.png`
- **Frequência:** sempre

### [P3] Botões dos cartões em Meus pedidos com 40 dp de altura
- **Onde:** Meus pedidos: "Acompanhar pedido" e "Cancelar pedido" medem 324×40. No tour da home, "Pular" e "Próximo" têm 44 de altura; o "Ver sacola" do aviso "foi para a sacola" mede 98×44.
- **Evidência:** `.qa/play-audit/pedro.jsonl`, `.qa/shots/pedro/28-triplo-confirmar.png`
- **Frequência:** sempre

### [P3] Checkout longo e sem tela de sucesso para cartão na entrega (incerto)
- **Onde:** /checkout
- **Aconteceu:**
  - O botão Confirmar fica depois de vários blocos de texto (prazo, cancelamento, Flash, gorjeta, endereço), cerca de 5 telas de rolagem.
  - Depois do toque triplo em "Confirmar pedido" (crédito na entrega), caí direto em Meus pedidos, sem a tela "Pedido confirmado". Com Dinheiro e PIX ela apareceu. Pode ter sido um toque extra meu caindo num botão da tela de sucesso; incerto.
- **Evidência:** `.qa/shots/pedro/18-checkout-rolado.png`, `.qa/shots/pedro/28-triplo-confirmar.png`
- **Frequência:** uma vez

## Reverificação de correções
- R1-16: **voltou**. Offline, o checkout fica em "Criando pedido..." sem "Sem conexão" nem "Tentar de novo"; ele só se recupera sozinho quando a internet volta · `.qa/shots/pedro/26-checkout-offline-20s.png`
- R1-17: confirmado. Sacola sem falhas de área de toque no playAudit · `.qa/shots/pedro/13-apos-duplo-adicionar-logado.png`
- R1-34: confirmado. Cancelar pede confirmação (no web, pelo diálogo do navegador) · `.qa/shots/pedro/31-cancelar-dialogo.png`
- R1-50 (parcial): "Continuar escolhendo" volta à loja e a barra da sacola não cobre o último item (confirmado). Voltar na aba Perfil no web ainda sai do app, como já anotado na correção · `.qa/shots/pedro/15-continuar-escolhendo.png`
- R1-52: confirmado. O acompanhamento atualiza sozinho: a 2ª janela mostrou "cancelado" em menos de 6 s, e "aceito" apareceu quando a internet voltou · `.qa/shots/pedro/34-track-voltou-internet.png`
- P-10: confirmado. Aviso "foi para a sacola" com Ver sacola, e contador no + · `.qa/shots/pedro/16-barra-foi-para-sacola.png`
- R1-04: confirmado. Cancelar no web funciona; Sair da conta e Excluir minha conta estão no Perfil · `.qa/shots/pedro/39-perfil-fim.png`

## Prontidão Google Play
- **Pré-lançamento:** 17 telas auditadas · alvos menores que 48 dp: 13 avisos, todos reais mas da mesma família (botões de 40–44 dp; detalhe no achado P3) · sem rótulo: 0 · contraste: 1 aviso falso ("Pular" branco sobre a foto vermelha da abertura, legível no print) · crashes: 0 · 5xx: 0. Houve um 400 isolado ao recarregar o checkout, sem efeito visível.
- **Core app quality:**
  - Voltar: ok no checkout (volta para a sacola). Na aba Perfil, no web, sai do app; isso já está anotado no R1-50.
  - Girar: ok, sem perder sacola nem escolhas.
  - Segundo plano/reabrir: ok.
  - Recarregar: a sacola fica, mas pagamento e gorjeta se perdem.
  - Permissões: nenhuma pedida neste fluxo.
- **Políticas:**
  - Excluir conta: Perfil → "Excluir minha conta".
  - Privacidade: Perfil → "Termos e privacidade" (/account/privacy), com Exportar meus dados.
  - Dados pedidos: e-mail, senha, nome, endereço de entrega e troco (opcional).
  - Bens digitais: nenhum neste fluxo.
  - Denúncia de conteúdo: não passei por conteúdo de usuários.

## O que funcionou bem
- **Sem pedido duplicado:** toque duplo em Adicionar gerou 1 item; toque triplo em Confirmar gerou 1 pedido (um único POST); o pedido feito offline chegou uma vez só à loja.
- **Sacola** sobrevive a recarregar, girar, segundo plano e login.
- **Recuperação ao voltar a internet:** o pedido sai e o acompanhamento se atualiza sozinho.
- **Duas janelas do mesmo pedido** ficam sincronizadas.
- **Mensagens claras,** sem jargão: "E-mail ou senha não conferem.", "Escolha Ponto da carne para continuar."
- **Loja:** o lojista viu o pedido completo (ponto da carne, forma de pagamento), sem duplicatas.

```json
{"persona":"08-cliente-impaciente","completed":true,"rechecks":[{"id":"R1-16","result":"voltou"},{"id":"R1-17","result":"confirmado"},{"id":"R1-34","result":"confirmado"},{"id":"R1-50","result":"confirmado"},{"id":"R1-52","result":"confirmado"},{"id":"P-10","result":"confirmado"},{"id":"R1-04","result":"confirmado"}],"findings":[{"severity":"P2","title":"Offline no checkout fica em 'Criando pedido...' sem aviso de conexão (R1-16 voltou)","screen":"checkout","area":"erro"},{"severity":"P2","title":"Recarregar o checkout volta para PIX e zera a gorjeta sem avisar","screen":"checkout","area":"fluxo"},{"severity":"P2","title":"Confirmação de cancelar não diz qual pedido; lista muda de ordem","screen":"meus pedidos","area":"fluxo"},{"severity":"P3","title":"Cancelar offline sem retorno e executado depois sozinho","screen":"meus pedidos","area":"erro"},{"severity":"P3","title":"Acompanhar offline sem indicação de desatualizado","screen":"acompanhar pedido","area":"erro"},{"severity":"P3","title":"Opção do produto se perde após login","screen":"produto","area":"fluxo"},{"severity":"P3","title":"Botões de Meus pedidos com 40 dp e do tour/aviso com 44 dp","screen":"meus pedidos","area":"acessibilidade"},{"severity":"P3","title":"Checkout longo; sem tela de sucesso após toque triplo (incerto)","screen":"checkout","area":"layout"}],"play":{"screens":17,"touchTarget":13,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil > Excluir minha conta","privacyPolicy":"Perfil > Termos e privacidade (/account/privacy)","digitalPurchases":[],"ugcReport":null,"dataCollected":["e-mail","senha","nome","endereço de entrega","troco (opcional)"]}}
```