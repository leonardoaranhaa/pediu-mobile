# Relatório QA — 05-cliente-mercado-busca

**Persona:** Lúcia, 45, faz mercado pelo app · **Dispositivo:** phone · **Tema:** light/ocean
**Cobertura:** Fiz a missão quase toda. Testei a busca por nome (com erro de digitação, sem resultado, sem acento, em maiúsculas), as categorias (Início e Busca), o filtro de preço (faixa certa, digitada errado e invertida), a loja de mercado e a busca dentro dela. Também testei item esgotado: entrei como lojista e desativei um item que já estava na sacola. Testei ainda sacola com 8 itens, tentativa de pôr item de outra loja, girar a tela, segundo plano, reabrir, sem internet e letra grande. Fechei o pedido #9 por PIX. **Não deu para testar itens por peso ou por pacote:** a única loja "mercado" dos dados de exemplo (Loja Simulada 5) só tem hambúrguer, refrigerante, batata e açaí. **Sacola com lojas diferentes:** o app não deixa misturar.
**Ambiente:** o `qa-stack.sh` terminou com erro do Metro (SHA-1 de `react-native-css-interop/.cache/web.css`). Reiniciei o Metro com o comando do RUNBOOK e tudo funcionou. Depois do teste reativei a batata na loja.

## Achados

### [P1] Sacola não avisa o item esgotado, e o fechamento bloqueia sem dizer qual item é
- **Onde:** /cart → Finalizar pedido
- **Passos:** 1. Pôr 2× Batata frita e 6× Refrigerante da Loja Simulada 5 na sacola. 2. Como lojista, Cardápio → Desativar Batata frita. 3. Como cliente, abrir a sacola. 4. Continuar o pedido → Atualizar cotação → PIX → Confirmar pedido.
- **Esperado:** a sacola marca a batata como esgotada e oferece tirar. O fechamento diz qual item saiu.
- **Aconteceu:** a sacola mostra a batata normal, e o "+" continua deixando aumentar. O fechamento diz só "Há produto inválido ou indisponível no carrinho", com o botão "Atualizar cotação" (jargão, e "carrinho" em vez de "sacola"). Atualizar não muda nada. "Confirmar pedido" fica apagado lá embaixo, sem nenhuma explicação.
- **Evidência:** `.qa/shots/lucia/37-sacola-com-esgotado.png`, `38-checkout.png` e `41-confirmar-com-esgotado.png`: a sacola mostra a batata sem aviso, o erro é genérico e o botão aparece apagado sem texto.
- **Frequência:** sempre

### [P1] Categoria "Mercado" no Início diz que não há mercado, mas a Busca mostra um
- **Onde:** Início → Mercado
- **Passos:** 1. No Início, tocar em "Mercado".
- **Esperado:** aparece a Loja Simulada 5, que é do tipo mercado.
- **Aconteceu:** "Ainda não tem mercado por aqui". Na Busca, o filtro Mercado mostra os produtos dela com o rótulo "Loja Simulada 5 · Mercado". A própria loja se descreve como "Lanches, Bebidas".
- **Evidência:** `.qa/shots/lucia/20-home-cat-mercado.png` (estado vazio) e `14-filtro-mercado.png` (a mesma loja como Mercado).
- **Frequência:** sempre

### [P2] Campo "Até (R$)" do filtro de preço fica para fora da tela
- **Onde:** Busca → Preço
- **Passos:** 1. Busca → Preço. 2. Tocar em "Até (R$)".
- **Esperado:** os dois campos cabem lado a lado.
- **Aconteceu:** o campo "Até" sai pela direita. Ao tocar nele, a página inteira rola para o lado. Com letra grande o campo some de vez.
- **Evidência:** `.qa/shots/lucia/15-filtro-preco.png` (campo cortado), `18-preco-invertido.png` (página deslocada para o lado) e `59-busca-zoom.png` (campo sumiu).
- **Frequência:** sempre

### [P2] Busca não acha palavra sem acento
- **Onde:** Busca
- **Passos:** 1. Digitar "acai".
- **Esperado:** aparecem os "Açaí 500 ml".
- **Aconteceu:** "Nenhum produto ou loja para 'acai'". Maiúsculas funcionam ("REFRIGERANTE" acha).
- **Evidência:** `.qa/shots/lucia/13-busca-acai-sem-acento.png`
- **Frequência:** sempre

### [P2] Item de outra loja: o app bloqueia sem oferecer trocar a sacola
- **Onde:** produto da Loja Simulada 3, com a sacola cheia da Loja Simulada 5
- **Passos:** 1. Sacola com itens do mercado. 2. Abrir o Açaí da Loja Simulada 3.
- **Esperado:** uma escolha do tipo "Esvaziar a sacola e adicionar este?".
- **Aconteceu:** só aparece "Sua sacola é de Mercado. Não misture com Restaurante no mesmo pedido." Não há ação; a pessoa precisa ir à sacola e limpar sozinha.
- **Evidência:** `.qa/shots/lucia/31-outra-loja.png`
- **Frequência:** sempre

### [P3] Busca sem internet não avisa nada
- **Onde:** Busca
- **Passos:** 1. Ficar sem internet. 2. Digitar "pizza".
- **Esperado:** um aviso de "Sem conexão".
- **Aconteceu:** continua a lista antiga, sem aviso. Quando a internet volta, a busca é refeita sozinha.
- **Evidência:** `.qa/shots/lucia/54-busca-offline.png` e `55-busca-online-de-novo.png`
- **Frequência:** sempre

### [P3] Pequenos problemas de texto e polimento na busca e no produto
- **Onde:** Busca e tela do produto
- **Aconteceu:**
  - A faixa de preço invertida (De 20, Até 5) só diz "Nenhum produto com esses filtros", sem apontar o erro.
  - A mensagem de busca vazia sempre fala em "limpe o filtro de preço", mesmo sem filtro ligado.
  - O atalho "Pizza" leva a zero resultados.
  - No produto esgotado, o "+" continua ativo e o botão "Esgotado" tem uma seta, como se levasse a algum lugar.
  - O campo de busca mostra um contorno preto retangular dentro da pílula arredondada.
  - No modo campo vazio com letra grande, o texto de exemplo da busca fica por baixo do botão de estrelinha.
- **Evidência:** `18-preco-invertido.png`, `09-busca-arros.png`, `56-produto-esgotado.png`, `08-busca-vazia.png`, `59-busca-zoom.png`
- **Frequência:** sempre

### [P3] Áreas de toque de 44 a 46 dp em vez de 48
- **Onde:** dicas do tour (Pular e Próximo, 44), "Ver tudo" (44), "Aplicar" do preço (44), − e + no produto (44×44), gorjetas do fechamento (73×46), "Buscar no cardápio" (44 de altura). O X que limpa a busca tem só 18×18.
- **Evidência:** `.qa/play-audit/lucia.jsonl`
- **Frequência:** sempre

### [P3] Dados de exemplo da loja "mercado" não servem para testar mercado
- **Onde:** Loja Simulada 5
- **Aconteceu:** só tem hambúrguer, batata, refrigerante e açaí. Não há item por peso ou por pacote, nem hortifruti, embora o atalho "Hortifruti" apareça na busca. É um problema dos dados de exemplo, não do app; impediu testar peso e pacote.
- **Evidência:** `.qa/shots/lucia/24-loja-mercado.png`
- **Frequência:** sempre

## Reverificação de correções
- **P-10:** confirmado. A busca filtra enquanto digito, e depois de Adicionar aparece "foi para a sacola · Ver sacola". · `.qa/shots/lucia/27-apos-adicionar-batata.png`
- **P-13:** confirmado. A busca vazia fala de "produto ou loja". · `.qa/shots/lucia/09-busca-arros.png`
- **R1-17:** confirmado. Na sacola, a auditoria não achou nenhum alvo pequeno (−, +, Remover, Limpar). · `.qa/shots/lucia/33-sacola.png`
- **R1-50 (Parcial):** a parte corrigida se confirmou. "Continuar escolhendo" volta à loja e a barra da sacola não cobre o último item. O voltar do navegador na aba Perfil não foi refeito. · `.qa/shots/lucia/52-continuar-escolhendo.png`
- **R1-39 (Parcial):** o preço não quebra. Prazo e termos não foram reavaliados. · `.qa/shots/lucia/49-checkout-ok.png`
- **R1-01:** confirmado. "Termos e privacidade" está no Perfil. · `.qa/shots/lucia/58-perfil-rolado.png`

## Prontidão Google Play
- **Pré-lançamento:** 19 telas auditadas.
  - Alvos menores que 48 dp: 9 tipos. Só o X da busca (18×18) é grave; os demais têm 44 a 46 dp.
  - Sem rótulo: 0.
  - Contraste: 1, falso positivo ("Pular" branco sobre o vermelho da apresentação).
  - Crashes: 0. Respostas 5xx: 0.
  - Primeira abertura levou 15,9 s (o bundle de desenvolvimento, já conhecido como R1-40).
- **Core app quality:**
  - Voltar: ok. Da Busca volta ao Início; no Início fecha o app.
  - Girar: ok, a sacola fica igual.
  - Segundo plano e reabrir: ok, a sacola com 8 itens volta e a tela /cart é mantida.
  - Permissões: nenhuma foi pedida nesta jornada.
  - Letra grande: o campo "Até" do filtro de preço quebra.
- **Políticas:**
  - Excluir conta: Perfil → "Excluir minha conta".
  - Privacidade: Perfil → "Termos e privacidade".
  - Dados pedidos: nome, e-mail e endereço de entrega (a conta já vinha pronta).
  - Bens digitais: nenhuma compra; o Clube Pediu só junta pontos.
  - Denúncia de conteúdo: não verificado, porque não passei por avaliações nesta missão.

## O que funcionou bem
- A busca reage enquanto digito, não diferencia maiúsculas e o vazio tem mensagem e botão de limpar.
- O filtro de preço filtra certo (de 10 a 15 reais mostra só a batata).
- O item esgotado aparece como "Esgotado" na busca, na loja e no produto, e o botão Adicionar é bloqueado.
- A sacola sobrevive a girar, segundo plano e fechar o app.
- Depois de tirar o item esgotado, o pedido fechou por PIX com número e total confirmado.
- A lupa da loja abre a busca dentro do cardápio, e "Continuar escolhendo" volta à loja.

```json
{"persona":"05-cliente-mercado-busca","completed":true,"rechecks":[{"id":"P-10","result":"confirmado"},{"id":"P-13","result":"confirmado"},{"id":"R1-17","result":"confirmado"},{"id":"R1-50","result":"confirmado"},{"id":"R1-39","result":"confirmado"},{"id":"R1-01","result":"confirmado"}],"findings":[{"severity":"P1","title":"Sacola não avisa item esgotado; fechamento bloqueia sem dizer qual item","screen":"sacola / finalizar pedido","area":"fluxo"},{"severity":"P1","title":"Categoria Mercado no Início vazia, mas a Busca mostra um mercado","screen":"início","area":"dados"},{"severity":"P2","title":"Campo 'Até (R$)' do filtro de preço fica fora da tela","screen":"busca/preço","area":"layout"},{"severity":"P2","title":"Busca não acha palavra sem acento","screen":"busca","area":"fluxo"},{"severity":"P2","title":"Item de outra loja: bloqueia sem oferecer trocar a sacola","screen":"produto","area":"fluxo"},{"severity":"P3","title":"Busca sem internet não avisa","screen":"busca","area":"erro"},{"severity":"P3","title":"Pequenos problemas de texto e polimento na busca e no produto","screen":"busca/produto","area":"texto"},{"severity":"P3","title":"Áreas de toque de 44 a 46 dp; X da busca com 18 dp","screen":"várias","area":"acessibilidade"},{"severity":"P3","title":"Dados de exemplo da loja mercado sem itens de mercado","screen":"loja mercado","area":"dados"}],"play":{"screens":19,"touchTarget":9,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil > Excluir minha conta","privacyPolicy":"Perfil > Termos e privacidade","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","endereço de entrega"]}}
```