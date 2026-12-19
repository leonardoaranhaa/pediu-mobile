# Relatório QA — 05-cliente-mercado-busca

**Persona:** Lúcia, 45, faz mercado pelo app · **Dispositivo:** phone (390×844; letra grande simulada com fontScale 1,3) · **Tema:** light/ocean
**Cobertura:** Fiz a missão toda, com uma conta nova (`lucia05r3@example.test`, criada pelo app):
- Busca por nome: com erro de digitação, sem acento, em maiúsculas e sem resultado.
- Categorias Tudo, Comida, Mercado e Serviços; atalho Hortifruti.
- Filtro de preço: faixa certa, faixa invertida e com letra grande.
- Categoria Mercado no Início; abas e busca dentro da loja de mercado.
- Itens por peso (banana e tomate, por kg) e por pacote (arroz 5 kg, ovos caixa com 12, leite 1 L).
- Sacola com 18 itens; item de outra loja (recusar e aceitar a troca da sacola).
- Item esgotado com a sacola cheia: como lojista, desliguei "Ovos brancos" da Loja Simulada 5. No fim, liguei de novo.
- Fechamento: cadastro de endereço dentro do fluxo e pedido #8 por PIX (R$ 76,74).
- Girar, segundo plano, reabrir, sem internet e voltar do Android.

Contagem de "18 itens" e "11 itens" ao longo do relatório: a sacola soma kg como itens.

**Ambiente (importante para o orquestrador):**
- **Metro compartilhado (:8081):**
  - Às 15:36 o qa-stack subiu o Metro com `CI=1`, que desliga a observação de arquivos.
  - Em seguida (15:36:55) entrou a junção b3c8170, que criou `lib/address-draft.ts`. O Metro não viu o arquivo novo, e o bundle falhava com `Unable to resolve "@/lib/address-draft" from "app/account/addresses.tsx"`. O app abria em branco.
  - Às 15:40:51 o Metro caiu sozinho com essa exceção (fim de `.qa/logs/metro.log`). Desde então `qa-stack.sh status` mostra `web: down`.
  - Tentei reiniciar o Metro compartilhado; a permissão foi negada e não mexi nele.
- **Como testei:**
  - Subi um Metro **só meu na porta 8082**, com o mesmo código e as mesmas variáveis.
  - O navegador do teste continua na origem `http://localhost:8081` (por causa do CORS da API) e busca o conteúdo em :8082, via `page.route` em `.qa/05-cliente-mercado-busca/env.cjs`.
  - Para isso, o Chromium do teste roda com a checagem de acesso à rede local desligada.
  - O código testado é o HEAD 23f583b.
  - **O :8081 continua fora do ar para as outras personas até alguém reiniciar o Metro sem `CI=1`, ou com `--clear` depois de cada junção.**
- **Serviços bloqueados pelo sandbox:** CEP (BrasilAPI/ViaCEP), geocodificação (Nominatim) e tiles do mapa foram simulados no navegador do teste (`.qa/05-cliente-mercado-busca/mock.cjs`, cópia do da persona 09).
- **Leaflet:** agora vem embutido no app (R3-33). O mapa abriu com o marcador. Sem tiles (simulados vazios), o app avisou "Não conseguimos carregar o mapa agora… O ponto continua marcado e você pode salvar", que é o esperado.
- **Persona:** passada por `QA_PERSONA`; não usei `.qa/persona`.

## Achados

### [P2] Sem nenhum endereço salvo, o fechamento abre com erro vermelho "Este endereço ainda não tem um ponto no mapa"
- **Onde:** /checkout (Finalizar pedido), conta nova sem endereço.
- **Passos:** 1. Criar conta de cliente. 2. Pôr itens na sacola. 3. Sacola → Continuar o pedido.
- **Esperado:** algo como "Cadastre um endereço para ver a taxa e fechar o pedido", com o botão de cadastrar no topo.
- **Aconteceu:**
  - No topo, em vermelho: "Este endereço ainda não tem um ponto no mapa. Abra Meus endereços, salve de novo ou use o GPS."
  - Ao lado, o botão "Tentar de novo", que não muda nada.
  - Não existe "este endereço": a conta não tem nenhum. O texto manda "salvar de novo" algo que a pessoa nunca salvou.
  - O caminho certo ("Cadastrar endereço") fica 3 telas abaixo, depois de gorjeta e Flash.
  - Pelo código, o servidor responde `address_location_missing` também quando não há endereço (`server/domain/serviceability.ts:159`). A chamada de cotação devolve 400 no console.
- **Evidência:** `.qa/shots/lucia05r3/56-checkout.png` (erro no topo com "Tentar de novo") e `61-checkout-sem-endereco-1.png` ("Cadastrar endereço" só lá embaixo).
- **Frequência:** sempre (3 de 3 aberturas do fechamento antes de cadastrar).

### [P2] Item vendido por kg aparece como unidade na sacola e no fechamento ("R$ 6,90 cada", "2 × Banana prata", "18 itens")
- **Onde:** produto, sacola, barra "Ver sacola" e /checkout.
- **Passos:** 1. Loja Simulada 5 → Banana prata (a Busca mostra "R$ 6,90 / kg"). 2. "+" até 2 → Adicionar. 3. Abrir a sacola e o fechamento.
- **Esperado:** "2 kg · R$ 6,90/kg" e o aviso de que o peso final pode variar. A contagem não deve tratar kg como itens.
- **Aconteceu:**
  - No produto, a quantidade aparece só como "1", sem "kg". Não dá para pedir meio quilo.
  - Na sacola: "Banana prata · R$ 6,90 cada · R$ 13,80". No fechamento: "2 × Banana prata".
  - A barra soma kg como itens ("Ver sacola · 2 itens" logo depois da banana; "18 itens" no fim).
  - Na lista da loja, a banana mostra só "R$ 6,90", sem "/kg". A Busca mostra "/ kg" e "/ cx (12un)".
  - O "peso final pode variar" some depois do produto: o fechamento chama o valor de "Total confirmado".
  - A Lúcia entenderia "2 bananas por R$ 13,80".
- **Evidência:** `.qa/shots/lucia05r3/38-produto-banana.png` (quantidade "1" sem unidade), `42-sacola.png` ("R$ 6,90 cada"), `68-checkout-com-endereco.png` ("2 × Banana prata", "Total confirmado") e `21-busca-banana-maiuscula.png` (a Busca mostra "/ kg").
- **Frequência:** sempre.

### [P3] Trocar a sacola apaga tudo sem dizer quanto se perde e sem desfazer
- **Onde:** produto de outra loja.
- **Aconteceu:**
  - A pergunta "Trocar a sacola?" (R2-23) funciona. Mas o texto não diz que a sacola tem 18 itens / R$ 149,54.
  - Depois de aceitar não há "Desfazer". Tive que pôr tudo de novo, item por item.
  - No web a pergunta é a caixa nativa do navegador (`confirm`), não a folha do app.
- **Evidência:** texto do diálogo registrado no passo 15 e `.qa/shots/lucia05r3/49-trocar-sacola-pergunta.png`.
- **Frequência:** sempre.

### [P3] Busca não tolera erro de digitação e cartões de mercado usam ícone de talher
- **Onde:** Busca e loja de mercado.
- **Aconteceu:**
  - "arros" dá "Nenhum produto ou loja", sem sugerir "arroz".
  - Banana, tomate, arroz e ovos aparecem com o ícone de garfo e faca na Busca, na loja e no produto. Na sacola já aparecem 🥬 e 🛒.
  - O leitor de tela lê o cartão da Busca colado, sem pausas: "Pizza margherita (Loja Simulada 2)Loja Simulada 2 · PizzaR$ 42,00".
- **Evidência:** `.qa/shots/lucia05r3/18-busca-arros.png`, `26-atalho-hortifruti.png` e `35-loja-mercado.png`.
- **Frequência:** sempre.

### [P3] Depois de cadastrar o endereço vindo do fechamento, o app fica em Meus endereços
- **Onde:** /checkout → Cadastrar endereço → /account/addresses.
- **Aconteceu:** "Endereço salvo" aparece, mas a pessoa precisa achar o voltar para retomar o pedido. Nada leva de volta ao fechamento.
- **Evidência:** `.qa/shots/lucia05r3/67-endereco-salvo.png`.
- **Frequência:** sempre.

## Reverificação de correções
- **R2-01 (esgotado na sacola):** confirmado.
  - Com os ovos já na sacola, o lojista desligou o item. A sacola mostra em vermelho "Esgotado. Tire da sacola para continuar o pedido." e o "+" fica apagado.
  - O resumo diz "Ovos brancos esgotou. Tire o item da sacola para continuar." e "Continuar o pedido" fica desativado. Depois de Remover, o pedido seguiu.
  - Evidência: `.qa/shots/lucia05r3/51-sacola-com-esgotado.png`, `52-sacola-com-esgotado-rolada.png` e `55-sacola-sem-ovos.png`.
  - A lista do fechamento com "Tirar da sacola" não foi vista, porque a sacola já bloqueia antes.
- **R2-02 (Mercado no Início):** confirmado. Início → Mercado mostra "Mercado perto de você", os produtos e a Loja Simulada 5. `.qa/shots/lucia05r3/05-home-cat-mercado.png`
- **R2-12 (busca sem internet):** confirmado.
  - Aparece "Sem conexão com a internet — A busca mostra os últimos resultados que carregaram…".
  - Quando a internet volta, a busca atualiza sozinha.
  - Evidência: `.qa/shots/lucia05r3/75-busca-offline.png` e `76-busca-online.png`.
- **R2-21 (campo Até):** confirmado.
  - Os campos ficam lado a lado dentro da tela (35–191 e 199–355 px em 390), e a página não rola de lado ao tocar em "Até".
  - Com letra 1,3× continuam visíveis (35–146 e 154–265 em 300).
  - Evidência: `.qa/shots/lucia05r3/28-preco-aberto.png` e `.qa/shots/lucia05r3-zoom/02-preco-letra-grande.png`.
- **R2-22 (sem acento):** confirmado. "acai" acha os 4 "Açaí 500 ml"; "BANANA" acha a banana. `.qa/shots/lucia05r3/20-busca-acai.png`
- **R2-23 (trocar a sacola):** confirmado.
  - Aparece "Trocar a sacola? Sua sacola tem itens de Loja Simulada 5, e cada pedido é de uma loja só. Esvaziar a sacola e adicionar…?".
  - Ao recusar: "Sua sacola continua como estava." Ao aceitar: troca e mostra "foi para a sacola".
  - Ressalvas no P3 acima. `.qa/shots/lucia05r3/48-recusei-trocar.png`
- **R2-71 (textos da busca/produto):** confirmado.
  - Faixa invertida: "\"De\" (20) está maior que \"Até\" (5). Troque os valores para buscar."
  - A mensagem de vazio só fala de preço com o filtro ligado.
  - No produto esgotado, −/+ e o botão ficam desativados, e o botão diz só "Esgotado", sem seta.
  - O campo não tem contorno preto. Com letra grande, o texto de exemplo não passa por baixo da estrelinha.
  - Evidência: `.qa/shots/lucia05r3/31-preco-invertido.png`, `34-arroz-com-preco.png`, `54-produto-esgotado.png` e `.qa/shots/lucia05r3-zoom/01-busca-letra-grande.png`.
- **R2-72 (alvos de 44–46 dp; X da busca):** confirmado. O X "Limpar busca" tem 48×48; Aplicar, Ver tudo, Buscar no cardápio e −/+ têm 48. A auditoria não achou alvo menor que 48 em 28 telas.
- **R2-73 (dados do mercado):** confirmado. Banana e tomate por kg, arroz pacote de 5 kg, ovos caixa com 12, leite 1 L e refrigerante. `.qa/shots/lucia05r3/35-loja-mercado.png`
- **R2-57 (alvos da busca/mercado):** confirmado. Campo da busca 48, Buscar no cardápio 48×48, Ver sacola do mercado 48.
- **R2-60 (Parcial; parte da busca):** a parte feita se confirmou. O atalho Pizza traz 2 pizzas e o X da busca tem 48 dp com rótulo. As partes pendentes (Aparência, Meus pedidos) são de outras áreas.
- **P-10:** confirmado. A busca filtra enquanto digito (sem tocar em Buscar); depois de Adicionar aparece "… foi para a sacola · Ver sacola".
- **P-13:** confirmado. O vazio diz "Nenhum produto ou loja para …".
- **Bônus, R3-33 (mapa sem unpkg):** confirmado na minha área. O mapa abre com o Leaflet do app e avisa quando os tiles não carregam. `.qa/shots/lucia05r3/64-endereco-mapa.png`
- **Bônus, R3-26 ("Endereço salvo"):** confirmado. "Endereço salvo. Ele já aparece em Endereços salvos." `.qa/shots/lucia05r3/67-endereco-salvo.png`

Total: 14 reconferidos · 14 confirmados · 0 parciais · 0 voltaram.

## Prontidão Google Play
- **Pré-lançamento:** 23 telas auditadas (22 no tamanho normal e 1 com letra grande).
  - Alvos menores que 48 dp: 0. Sem rótulo: 0. Crashes: 0. Respostas 5xx: 0.
  - Contraste: 2, ambos falsos positivos ("Pular" branco sobre o teal da apresentação).
  - Primeira abertura levou 7 s (bundle de desenvolvimento, já conhecido).
  - No fechamento sem endereço, uma resposta 400 da cotação (ligada ao achado P2).
- **Core app quality:**
  - Voltar: ok. Da Busca vai ao Início; no Início fecha o app.
  - Girar: ok. O fechamento não perde nada.
  - Segundo plano e reabrir: ok.
    - Recarregar no fechamento volta ao fechamento com os itens.
    - Abrir o app de novo cai no Início com a sacola (9 itens, R$ 72,74) guardada.
  - Permissões: nenhuma foi pedida. A localização só aparece como opção "Usar minha localização" em Endereços.
  - Letra grande: a Busca e o filtro de preço cabem.
- **Políticas:**
  - Excluir conta: não reverificado nesta missão (persona 09).
  - Privacidade: no cadastro, "Ler a Política de privacidade" com caixa de aceite; Perfil → Termos.
  - Dados pedidos: nome, e-mail, telefone (opcional), senha e endereço com CEP, destinatário e ponto no mapa.
  - Bens digitais: nenhum.
  - Denúncia de conteúdo: "Denunciar" em cada avaliação na página da loja.

## O que funcionou bem
- A busca reage enquanto digito, ignora acento e maiúsculas, e o vazio tem mensagem clara com "Limpar busca".
- Os filtros filtram de verdade:
  - Mercado mostra só os 6 itens do mercado; Serviços fica vazio com aviso.
  - Preço de 5 a 12 mostra só o que está na faixa, e Mercado + preço combinam.
  - A faixa invertida explica o erro.
- A loja de mercado ficou com cara de mercado: abas Hortifruti/Mercearia/Frios/Bebidas, "Pacote de 5 kg", "Caixa com 12" e "Preço por kg; o peso final pode variar um pouco".
- O esgotado é tratado em todo lugar: busca, loja, produto, sacola e botão de continuar, sempre dizendo qual item é.
- A pergunta de trocar a sacola deixa recusar sem perder nada.
- O cadastro avisa o e-mail errado com "Confira o final do e-mail, depois do @".
- O mapa agora abre sem depender da internet para o Leaflet.
- O pedido por PIX fechou com número e total.

```json
{"persona":"05-cliente-mercado-busca","completed":true,"rechecks":[{"id":"R2-01","result":"confirmado"},{"id":"R2-02","result":"confirmado"},{"id":"R2-12","result":"confirmado"},{"id":"R2-21","result":"confirmado"},{"id":"R2-22","result":"confirmado"},{"id":"R2-23","result":"confirmado"},{"id":"R2-71","result":"confirmado"},{"id":"R2-72","result":"confirmado"},{"id":"R2-73","result":"confirmado"},{"id":"R2-57","result":"confirmado"},{"id":"R2-60","result":"confirmado"},{"id":"P-10","result":"confirmado"},{"id":"P-13","result":"confirmado"},{"id":"R3-33","result":"confirmado"}],"findings":[{"severity":"P2","title":"Sem endereço salvo, o fechamento abre com erro 'Este endereço ainda não tem um ponto no mapa' e 'Tentar de novo' inútil","screen":"checkout","area":"texto"},{"severity":"P2","title":"Item por kg aparece como unidade na sacola e no fechamento ('R$ 6,90 cada', '2 × Banana prata', kg contados como itens)","screen":"produto/sacola/checkout","area":"dados"},{"severity":"P3","title":"Trocar a sacola apaga tudo sem dizer quanto se perde e sem desfazer","screen":"produto","area":"fluxo"},{"severity":"P3","title":"Busca sem tolerância a erro de digitação; ícone de talher em itens de mercado; rótulo do cartão colado","screen":"busca/loja","area":"texto"},{"severity":"P3","title":"Depois de cadastrar endereço vindo do fechamento, fica em Meus endereços","screen":"endereços","area":"fluxo"}],"play":{"screens":23,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":null,"privacyPolicy":"Cadastro > Ler a Política de privacidade; Perfil > Termos","digitalPurchases":[],"ugcReport":"Loja > Avaliações > Denunciar","dataCollected":["nome","e-mail","telefone (opcional)","senha","endereço (CEP, rua, número, complemento, bairro, cidade, UF, destinatário)","ponto no mapa"]}}
```
