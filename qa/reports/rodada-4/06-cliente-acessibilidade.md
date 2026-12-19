# Relatório QA — 06-cliente-acessibilidade

**Persona:** Marcos, 39, baixa visão, fonte grande e leitor de tela · **Dispositivo:** phone com fonte 1,5× (viewport 260×563 lógicos) · **Tema:** dark/classic
**Cobertura:** Testei o commit **35fabba**. O `qa-stack.sh` falhou no bundle do Metro (`Failed to get the SHA-1 … react-native-css-interop/.cache/web.css`, inclusive na segunda tentativa com cache limpo). Reiniciei o Metro com o comando `EXPO_NO_METRO_WORKSPACE_ROOT=1 …` do enunciado e funcionou. Percorri como cliente novo: apresentação, Pular, dicas, Perfil de visitante e cadastro (`marcos.r4.qa@example.test`), com um e-mail errado de propósito e depois corrigido. Segui por endereço (CEP, ViaCEP e Nominatim simulados no navegador do teste porque o sandbox os bloqueia), Início, loja, produto com opções (toquei em Adicionar sem escolher o ponto, de propósito), sacola e checkout em Dinheiro com troco até o pedido #7. Depois: acompanhamento, Meus pedidos, "?" e Ajuda, Termos e privacidade, Busca (com "piza") e um segundo pedido em PIX (#8) para o R3-44. Rotas diretas: só para reabrir o app na tela em que eu estava entre um script e outro (/register, /store/1, /product/2, /cart, /checkout, /order/success, /?tab=orders). Não testei o modo claro nem com TalkBack de verdade: os papéis e estados foram lidos no DOM. Prints em `.qa/shots/marcos-r4/`.

## Achados

### [P2] Meus pedidos: o rótulo "Entregue" da barra de etapas sai do cartão e da tela (R3-65 parcial)
- **Onde:** aba Pedidos, cartão do pedido
- **Passos:** 1. Fonte 1,5×. 2. Fazer um pedido (Dinheiro ou PIX). 3. Abrir a aba Pedidos.
- **Esperado:** as 6 etapas legíveis dentro do cartão.
- **Aconteceu:** o selo agora cabe e a barra tem `role=progressbar` ("Etapa 1 de 6: …"). Mas os rótulos embaixo dela, em letra miúda, não cabem. "A caminho" quebra em duas linhas e "Entregue" passa da borda do cartão e da tela: aparece "Entreg" no pedido em Dinheiro e "Ent" no PIX, onde "Aguardando PIX" ocupa mais espaço.
- **Evidência:** `.qa/shots/marcos-r4/33-pedidos.png` ("Entreg" cortado à direita) e `38-pedidos-pix.png` ("Ent")
- **Frequência:** sempre

### [P3] Início com fonte grande: endereço, frase e busca ainda cortam com "…" (R3-46 voltou, parte do R3-70)
- **Onde:** Início, topo
- **Passos:** 1. Fonte 1,5×. 2. Salvar um endereço. 3. Abrir o Início.
- **Esperado:** o endereço e a frase quebram a linha (era a correção do R3-46), e o exemplo da busca aparece inteiro.
- **Aconteceu:** o topo mostra "Avenida Pa…", a frase termina em "compras da casa sem…" e o exemplo da busca corta em "Buscar comida, loja ou m".
- **Evidência:** `.qa/shots/marcos-r4/18-home-endereco.png`
- **Frequência:** sempre

### [P3] Textos ainda cortados com fonte grande (R3-70 voltou em parte)
- **Termos e privacidade:** a data quebra no meio, "30/11/202" e "6" na linha de baixo (`35-termos.png`).
- **Checkout:** a instrução do troco continua só no exemplo do campo e corta em "Ex.: 50,00. Deixe em br" (`27-checkout-dinheiro.png`).
- **Busca:** o nome do resultado agora usa 2 linhas, mas ainda corta em "Pizza margherit…" (`36-busca-pizza.png`).
- **Novo, no endereço:** o exemplo do Complemento corta em "Ex.: Apto 12, bloco B (s" (`14-endereco-cep.png`).
- O que se confirmou: a observação da sacola cabe (`24-sacola.png`) e o preço do adicional desce inteiro, "+ R$ 3,00" (`22-produto-opcoes.png`).
- **Frequência:** sempre

### [P3] Barra "Ver sacola": nome da loja legível, mas ainda cortado (R3-67 parcial)
- **Onde:** barra flutuante "Ver sacola"
- **Aconteceu:** o contraste foi corrigido: o texto agora é escuro sobre o rosa e o playAudit não aponta nada. Com fonte 1,5×, o nome ainda corta em "Loja Simulad…".
- **Evidência:** `.qa/shots/marcos-r4/23-apos-adicionar.png`
- **Frequência:** sempre

### [P3] Checkout: o endereço continua repetido num campo só de leitura (R3-71 parcial)
- **Onde:** checkout, "ENDEREÇO ESCOLHIDO"
- **Aconteceu:** o textarea readonly segue focável (tabIndex 0), não está escondido do leitor e usa outra fonte, então o leitor lê o endereço duas vezes. O acompanhamento do pedido continua sem região viva (aria-live) para o status. A nota de correção não cita esse ponto, então é incerto se ele fazia parte da correção.
- **Evidência:** saída do `p17` e `.qa/shots/marcos-r4/26-checkout-1.png`
- **Frequência:** sempre

### [P3] Pedido em Dinheiro: a barra diz "Pendente" e o selo diz "Pedido recebido"
- Com PIX está resolvido (R3-44). Com Dinheiro, a primeira etapa ainda tem um nome diferente do selo, e o leitor lê "Etapa 1 de 6: Pendente". É da mesma família do R3-44. · `.qa/shots/marcos-r4/33-pedidos.png`

## Reverificação de correções
- **R3-68: confirmado.** "Pular" fica numa pílula rosa própria, inteiro, sem a foto por cima. · `.qa/shots/marcos-r4/01-abertura.png`
- **R3-69: confirmado.** As 4 abas têm 52×76 cada, e o playAudit não apontou nenhum touch-target. · `06-perfil-visitante.png`
- **R3-73: confirmado.** "Mostrar senha" vira "Ocultar senha" e mostra a senha. · `10-senha-visivel.png`
- **R3-71: parcial.** O e-mail errado recebe `aria-invalid=true` e `aria-describedby` com a mensagem. O grupo "Ponto da carne" tem nome. Mas o campo só de leitura do endereço segue no checkout. · `09-cadastro-preenchido.png`, `22-produto-opcoes.png`
- **R3-72: confirmado.** O "?" é o botão "Ajuda com pedidos" (48×48), abre a Ajuda, e o Voltar devolve à aba Pedidos. · `34-ajuda.png`
- **R3-66 / R2-28: confirmado.** "16–26 min · Entrega R$ 8,00" quebra a linha e o valor aparece inteiro. · `19-home-lojas.png`
- **R3-67: parcial.** Contraste ok, nome ainda cortado. · `23-apos-adicionar.png`
- **R3-65: parcial.** O selo cabe e a barra tem papel e valor, mas "Entregue" sai da tela. · `33-pedidos.png`
- **R3-70: voltou (em parte).** Data dos Termos, troco e busca do Início seguem cortados. Sacola e adicional ok. · `35-termos.png`, `27-checkout-dinheiro.png`
- **R3-46: voltou.** Endereço "Avenida Pa…" e frase com "…". · `18-home-endereco.png`
- **R3-44: confirmado.** Com PIX, a barra e o selo dizem "Aguardando PIX". · `38-pedidos-pix.png`

## Prontidão Google Play
- **Pré-lançamento:** 22 telas ou estados auditados · alvos <48dp: 0 · sem rótulo: 0 · sem papel: 0 · contraste: 7 apontamentos, todos a letra "p" do mascote (decorativa, não conta) · crashes: 0 · 5xx: 0. No console só aparece o 401 do getMe antes de entrar, que é esperado. A primeira abertura levou 18,9 s (`slow-open`), mas foi o Metro compilando a frio, não o app.
- **Core app quality:** voltar ok (Voltar do acompanhamento leva ao Início; Ajuda › Voltar leva aos Pedidos) · girar: não testado nesta rodada · segundo plano/reabrir ok (a forma de pagamento Dinheiro continuou marcada ao reabrir o checkout) · permissões ok (no navegador o app não pede GPS e explica antes: "Pelo navegador não usamos o GPS…")
- **Políticas:** excluir conta em Perfil › "Excluir minha conta" · privacidade em Perfil › "Termos e privacidade" e nos links do cadastro · dados pedidos: nome, e-mail, telefone (opcional), senha, endereço completo com destinatário e ponto no mapa · bens digitais: nenhum · denúncia de conteúdo: não refeita nesta rodada (confirmada na R3)

## O que funcionou bem
- O cadastro com leitor de tela: o erro do e-mail fica ligado ao campo e "Mostrar senha" existe.
- O produto avisa "Escolha Ponto da carne para continuar." quando falta a opção, e o grupo de rádios tem nome.
- A busca agora tolera erro de digitação: "piza" acha "Pizza".
- O acompanhamento do pedido tem letra grande e etapas claras.
- Nenhum alvo de toque pequeno nem controle sem rótulo nas 22 auditorias.

```json
{"persona":"06-cliente-acessibilidade","completed":true,"rechecks":[{"id":"R3-68","result":"confirmado"},{"id":"R3-69","result":"confirmado"},{"id":"R3-73","result":"confirmado"},{"id":"R3-71","result":"parcial"},{"id":"R3-72","result":"confirmado"},{"id":"R3-66","result":"confirmado"},{"id":"R2-28","result":"confirmado"},{"id":"R3-67","result":"parcial"},{"id":"R3-65","result":"parcial"},{"id":"R3-70","result":"voltou"},{"id":"R3-46","result":"voltou"},{"id":"R3-44","result":"confirmado"}],"findings":[{"severity":"P2","title":"Meus pedidos: rótulo Entregue da barra de etapas sai do cartão e da tela com fonte grande","screen":"pedidos","area":"layout"},{"severity":"P3","title":"Início: endereço, frase e exemplo da busca cortam com … em 1,5x (R3-46 voltou)","screen":"início","area":"layout"},{"severity":"P3","title":"Textos cortados com fonte grande: data dos Termos, troco, nome na busca, exemplo do complemento","screen":"vários","area":"layout"},{"severity":"P3","title":"Barra Ver sacola: nome da loja ainda cortado (contraste ok)","screen":"início","area":"layout"},{"severity":"P3","title":"Checkout: endereço repetido em campo só de leitura focável; status sem aria-live","screen":"checkout","area":"acessibilidade"},{"severity":"P3","title":"Pedido em Dinheiro: barra Pendente x selo Pedido recebido","screen":"pedidos","area":"texto"}],"play":{"screens":22,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil › Excluir minha conta","privacyPolicy":"Perfil › Termos e privacidade; links no cadastro","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","telefone (opcional)","senha","endereço completo com destinatário","ponto no mapa"]}}
```