# Relatório QA — 05-cliente-mercado-busca

**Persona:** Lúcia, 45, faz mercado pelo app · **Dispositivo:** phone (390×844; letra grande/zoom simulada com fontScale 1,5) · **Tema:** light/ocean
**Commit testado:** `871eb9b`. É o branch `ccr-fad1525f-wi437f`. Depois de `36cbf12` entraram só relatórios de QA; o código do app não mudou.
**Cobertura:**
- Conta nova `lucia05r4@example.test`, criada pelo app, com um e-mail errado de propósito e depois corrigido.
- Busca com erro de digitação. Filtro Mercado e filtro de preço.
- Item por kg: banana, 2 kg.
- Sacola e fechamento sem endereço.
- Cadastro de endereço vindo do fechamento. Esqueci o destinatário, corrigi o campo e depois corrigi o endereço salvo.
- Item de outra loja pela folha do produto no Início: recusei a troca, depois aceitei e desfiz.
- Início, Busca, sacola, troco, Complemento, pedido em Dinheiro (#7) e Meus pedidos, tudo com zoom 1,5×.

**O que não fiz:**
- Item esgotado: não refiz o caminho com o lojista, porque o R2-01 já tinha sido confirmado na rodada 3.
- Sacola com 18 itens: não montei de novo, para poupar cota.

**Ambiente:**
- O Metro que o `qa-stack.sh` subiu falhou no bundle com `Failed to get the SHA-1 for …/react-native-css-interop/.cache/web.css`. Eu o reiniciei com `--clear` e o bundle passou.
- CEP (ViaCEP/BrasilAPI), Nominatim e os tiles do mapa estão bloqueados no sandbox. Simulei no navegador com `.qa/05-cliente-mercado-busca/mock.cjs`.

## Achados

### [P3] "1 item de Loja Simulada 5 saíram da sacola": erro de concordância
- **Onde:** /cart, no cartão "Você trocou a sacola".
- **Passos:**
  1. Ter 1 item de Loja Simulada 5 na sacola.
  2. No Início, abrir o Açaí de Loja Simulada 3 e tocar em "Adicionar ao pedido".
  3. Aceitar a troca e abrir a sacola.
- **Esperado:** "1 item de Loja Simulada 5 saiu da sacola".
- **Aconteceu:** aparece "1 item de Loja Simulada 5 saíram da sacola".
- **Evidência:** `.qa/shots/lucia05r4/49-sacola-apos-troca.png`
- **Frequência:** sempre com 1 item.

### [P3] Com letra grande, o texto de exemplo do campo da aba Busca corta ("Prato, produto o")
- **Onde:** aba Busca, com fontScale 1,5.
- **Esperado:** um texto curto que caiba inteiro, como "Buscar no Pediu" (a correção do R3-46 fez isso no Início).
- **Aconteceu:** o texto aparece como "Prato, produto o…", cortado.
- **Evidência:** `.qa/shots/lucia05r4/52-zoom-busca-preco.png`
- **Frequência:** sempre.

### [P3] A busca ainda não tolera todo erro de digitação ("tomatr" não acha o tomate)
- **Onde:** /search
- **Aconteceu:**
  - "arros" acha "Arroz tipo 1 5 kg".
  - "tomatr" (última letra trocada) mostra "Nenhum produto ou loja para "tomatr"", sem sugerir "tomate".
- **Evidência:** `.qa/shots/lucia05r4/05-busca-arros.png` e `06-busca-tomatr.png`
- **Frequência:** sempre.

### [P3] Na página do produto vendido por kg, a quantidade é só um número, sem "kg" e sem meio quilo
- **Onde:** /product (Banana prata).
- **Aconteceu:**
  - O seletor mostra "1" e "2", sem unidade.
  - Não dá para pedir 0,5 kg.
  - A sacola já mostra "2 kg" e "R$ 6,90 / kg".
  - No carrossel "Pratos perto de você" do Início, banana e tomate aparecem só com "R$ 6,90" e "R$ 11,00", sem "/kg".
- **Evidência:** `.qa/shots/lucia05r4/11-produto-banana.png` e `18-sacola-banana.png`
- **Frequência:** sempre.

### [P3] Voltar para a Busca tira o filtro Mercado
- **Passos:**
  1. Busca → Mercado.
  2. Tocar em Pedidos (eu toquei sem querer).
  3. Voltar do Android.
- **Esperado:** a Busca continua no Mercado.
- **Aconteceu:** a Busca volta para "Tudo", com atalhos e pizzas.
- **Evidência:** `.qa/shots/lucia05r4/09-mercado-antes.png` e `10-mercado-depois-voltar.png`
- **Frequência:** sempre (2 de 2).

### [P3] (incerto) Corrigir o endereço a partir do fechamento não volta ao fechamento
- **Passos:**
  1. No fechamento, tocar em "Adicionar ou corrigir endereço".
  2. Tocar em Editar e depois em Salvar endereço.
- **Aconteceu:** aparece "Endereço atualizado." e a pessoa fica em Meus endereços (`?from=checkout`). Ao cadastrar um endereço novo, o app volta ao fechamento (R3-38); ao editar, não volta.
- **Evidência:** `.qa/shots/lucia05r4/44-apos-editar.png`
- **Frequência:** uma vez.

## Reverificação de correções
- **R3-34:** confirmado. Sem endereço, o fechamento mostra no topo "Cadastre um endereço de entrega para ver a taxa e fechar o pedido." e o botão "Cadastrar endereço", sem erro vermelho. `.qa/shots/lucia05r4/19-checkout-sem-endereco.png`
- **R3-35:** parcial.
  - Na sacola aparecem "R$ 6,90 / kg", "2 kg", "1 item" e o aviso do peso. No fechamento aparece "2 kg · Banana prata". A Busca mostra "/ kg".
  - Na página do produto a quantidade continua sem "kg" (achado P3 acima).
  - `.qa/shots/lucia05r4/18-sacola-banana.png` e `11-produto-banana.png`
- **R3-36:** confirmado.
  - A pergunta diz "Sua sacola tem 1 item de Loja Simulada 5 (R$ 13,80)… Dá para desfazer na sacola logo depois."
  - "Desfazer e voltar para Loja Simulada 5" trouxe a banana de volta.
  - Ressalvas: a pergunta é a caixa nativa do navegador, e o cartão tem o erro de concordância acima.
  - `.qa/shots/lucia05r4/49-sacola-apos-troca.png` e `50-sacola-desfeita.png`
- **R3-37:** confirmado. "arros" acha o arroz, e os itens de mercado usam o ícone de cesta. A tolerância a erros ainda é limitada ("tomatr", achado P3 acima). `.qa/shots/lucia05r4/05-busca-arros.png`
- **R3-38:** confirmado. Depois de salvar o endereço novo, o app volta para /checkout com o endereço escolhido. `.qa/shots/lucia05r4/39-apos-salvar-endereco.png`
- **R4-01:** confirmado. Na folha do produto do Início, com sacola de outra loja, "Adicionar ao pedido" oferece trocar a sacola. Recusando, a sacola fica como estava. `.qa/shots/lucia05r4/46-oferta-trocar.png`
- **R3-46 / zoom no Início:** confirmado com 1,5×. O endereço "Avenida Paulista, 1500" quebra em 3 linhas, a frase aparece inteira e a busca diz "Buscar no Pediu". `.qa/shots/lucia05r4/51-zoom-inicio.png`
- **R4-08:** confirmado com 1,5×. O cartão mostra "Etapa 1 de 6 · Pedido recebido" sem sair da tela, e a barra tem role=progressbar. `.qa/shots/lucia05r4/60-zoom-meus-pedidos.png`
- **R4-09:** confirmado. Aparecem "COMPLEMENTO (SE TIVER)" e "Ex.: Apto 12, bloco B" inteiros com 1,5×. `.qa/shots/lucia05r4/58-zoom-complemento.png`
- **R4-10:** confirmado. No pedido em Dinheiro, o leitor lê "Etapa 1 de 6: Pedido recebido", igual ao selo. `.qa/shots/lucia05r4/60-zoom-meus-pedidos.png`
- **Troco com zoom:** ok. "PRECISA DE TROCO? PARA QUANTO?" e "Ex.: 50,00" cabem. `.qa/shots/lucia05r4/56-zoom-troco.png`
- **R2-23 (trocar a sacola):** confirmado de novo.
- **R3-67 (fora da minha área, visto de passagem):** o nome da loja na barra "Ver sacola" ainda corta com zoom ("Loja Simulad…"), como a 06 relatou. `.qa/shots/lucia05r4/51-zoom-inicio.png`

Total: 11 reconferidos · 10 confirmados · 1 parcial · 0 voltaram.

## Prontidão Google Play
- **Pré-lançamento:** 13 telas auditadas (8 no tamanho normal e 5 com zoom 1,5×).
  - Alvos menores que 48 dp: 0. Sem rótulo: 0. Contraste: 0. Crashes: 0. Respostas 5xx: 0.
  - Primeira abertura lenta no bundle de desenvolvimento (17–70 s, já conhecido).
- **Core app quality:**
  - Voltar: ok, com a ressalva do filtro que se perde.
  - Reabrir o app: ok. A sacola e o endereço ficam guardados.
  - Permissões: nenhuma pedida.
  - Letra grande: ok, exceto o texto do campo da Busca.
  - Girar a tela: não refeito nesta rodada.
- **Políticas:**
  - Excluir conta: não verificado (área da persona 09).
  - Privacidade: no cadastro, "Ler a Política de privacidade" com caixa de aceite.
  - Dados pedidos: nome, e-mail, telefone (opcional), senha e endereço com CEP, destinatário e ponto no mapa.
  - Bens digitais: nenhum.
  - Denúncia de conteúdo: não revisitada.

## O que funcionou bem
- O fechamento sem endereço agora orienta em vez de assustar.
- Depois de cadastrar o endereço, o app volta direto ao pedido.
- A troca de sacola diz quanto se perde e tem Desfazer, também pela folha do Início.
- Itens por kg aparecem certos na sacola e no fechamento.
- Ao criar a conta no meio do pedido, o app voltou ao produto com a quantidade escolhida guardada.
- Os erros de formulário dizem exatamente o que corrigir: o e-mail sem domínio e o destinatário vazio.
- Com zoom 1,5×, o Início, o troco, o Complemento e Meus pedidos ficam legíveis.

```json
{"persona":"05-cliente-mercado-busca","completed":true,"rechecks":[{"id":"R3-34","result":"confirmado"},{"id":"R3-35","result":"parcial"},{"id":"R3-36","result":"confirmado"},{"id":"R3-37","result":"confirmado"},{"id":"R3-38","result":"confirmado"},{"id":"R4-01","result":"confirmado"},{"id":"R3-46","result":"confirmado"},{"id":"R4-08","result":"confirmado"},{"id":"R4-09","result":"confirmado"},{"id":"R4-10","result":"confirmado"},{"id":"R2-23","result":"confirmado"}],"findings":[{"severity":"P3","title":"'1 item ... saíram da sacola' (concordância)","screen":"sacola","area":"texto"},{"severity":"P3","title":"Texto do campo da aba Busca corta com letra grande","screen":"busca","area":"acessibilidade"},{"severity":"P3","title":"Busca não acha 'tomatr'","screen":"busca","area":"fluxo"},{"severity":"P3","title":"Produto por kg sem unidade e sem meio quilo na página do produto","screen":"produto","area":"dados"},{"severity":"P3","title":"Voltar para a Busca perde o filtro Mercado","screen":"busca","area":"fluxo"},{"severity":"P3","title":"(incerto) Editar endereço vindo do fechamento não volta ao fechamento","screen":"endereço","area":"fluxo"}],"play":{"screens":13,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":null,"privacyPolicy":"Cadastro: 'Ler a Política de privacidade' com caixa de aceite","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","telefone (opcional)","senha","endereço com CEP","destinatário","ponto no mapa"]}}
```