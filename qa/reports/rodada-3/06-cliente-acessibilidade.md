# Relatório QA — 06-cliente-acessibilidade

**Persona:** Marcos, 39, baixa visão, fonte grande e leitor de tela · **Dispositivo:** phone com fonte 1,5× (viewport 260×563 lógicos) · **Tema:** dark/classic (passada rápida em light/classic com outra sessão)
**Cobertura:** Missão completa sobre o ambiente já no ar: apresentação (4 páginas, reabrir no meio), localização, dicas da home, cadastro de cliente novo (`marcos.r3.qa@example.test`) com erro e correção, endereço, home, loja, produto com opções, sacola, checkout (gorjeta, Dinheiro com troco, girar, segundo plano) até o pedido #14 e o acompanhamento. Depois: Meus pedidos, Busca (com erro de digitação e filtro de preço), Perfil, Pagamentos, Termos e privacidade, folha de denúncia de avaliação e uma passada em modo claro (login, home, loja). O sandbox bloqueia CEP e geocodificação: usei o mock de `.qa/09-cliente-conta-privacidade/mock.cjs` no navegador do teste (BrasilAPI, ViaCEP, Nominatim e tiles do OSM simulados), então o mapa aparece sem tiles com o aviso "Não conseguimos carregar o mapa", o que é esperado. Usei rota direta só para reabrir o app na tela em que eu estava entre um script e outro (/store/1, /product/2, /cart, /checkout, /order/success). Não testei com TalkBack em aparelho: os papéis, estados e rótulos foram lidos no DOM do web (role, aria-*). PIX não foi testado (paguei em Dinheiro). Scripts em `.qa/06-cliente-acessibilidade-r3/`, prints em `.qa/shots/marcos-r3/` e `.qa/shots/marcos-r3-claro/`.

## Achados

### [P2] Meus pedidos com fonte grande: selo de status sai da tela e as etapas grudam umas nas outras
- **Onde:** aba Pedidos (/?tab=orders), cartão do pedido
- **Passos:** 1. Fonte 1,5×. 2. Fazer um pedido. 3. Abrir a aba Pedidos.
- **Esperado:** o selo "Pedido recebido" cabe no cartão e as etapas da barra ficam legíveis, cada uma separada.
- **Aconteceu:** o selo "Pedido recebido" começa em x=184 e termina em x=265 numa tela de 260: fica cortado pela borda do cartão e da tela ("Pedido recebid"). Embaixo da barra de progresso, os rótulos se encostam e viram uma linha só: "PendenteAceitoPreparandoProntoA caminho Entregue". A barra não tem papel nem valor para o leitor (nenhum `role=progressbar`), então ele lê essa sequência de palavras grudadas. A diferença entre "Pendente" na barra e "Pedido recebido" no selo é a mesma família do R3-44.
- **Evidência:** `.qa/shots/marcos-r3/75-pedidos.png`: o selo está cortado no canto superior direito e as etapas aparecem grudadas sob a barra verde.
- **Frequência:** sempre

### [P2] Lista de lojas da home esconde a taxa de entrega com fonte grande
- **Onde:** Início › Lojas (claro e escuro)
- **Passos:** 1. Fonte 1,5×. 2. Ter um endereço salvo. 3. Rolar até "Lojas".
- **Esperado:** prazo e taxa de entrega legíveis (podem quebrar a linha).
- **Aconteceu:** a linha "16–26 min · Entrega R$ 8,00" corta em "16–26 min · Entrega R$ …" nas cinco lojas. Quem enxerga mal não vê o valor da taxa. O leitor de tela lê o valor inteiro pelo rótulo ("Abrir Loja Simulada 5. Aberta. 16–26 min · Entrega R$ 8,00"). Os pratos e os endereços estão ok: o problema ficou só nessa linha (veja R2-28 na reverificação).
- **Evidência:** `.qa/shots/marcos-r3/35-home-rolada-1.png` e `.qa/shots/marcos-r3-claro/03-home-claro-lojas.png`: todas as lojas mostram "Entrega R$ …".
- **Frequência:** sempre

### [P2] Barra "Ver sacola": nome da loja com contraste 2,72:1 e cortado
- **Onde:** barra flutuante "Ver sacola" (Início, depois de adicionar um item)
- **Passos:** 1. Modo escuro, Clássico, fonte 1,5×. 2. Adicionar um item. 3. Olhar a barra rosa acima das abas.
- **Esperado:** o texto com o nome da loja passa de 4,5:1.
- **Aconteceu:** o nome da loja usa 11 px em `rgba(255,247,245,0.8)` sobre o rosa: contraste de 2,72:1 pelo playAudit. Com fonte grande ele ainda corta em "Loja Simu…".
- **Evidência:** `.qa/shots/marcos-r3/48-produto-adicionado.png`: o "Loja Simu…" claro sobre o rosa, embaixo de "Ver sacola".
- **Frequência:** sempre

### [P2] Na apresentação, "Pular" fica atrás da foto da pizza com fonte grande
- **Onde:** /onboarding, páginas 1 a 3
- **Passos:** 1. Abrir o app pela primeira vez com fonte 1,5×. 2. Procurar o "Pular" no canto superior direito.
- **Esperado:** "Pular" visível e legível.
- **Aconteceu:** na página 1, a bolha redonda com a foto da pizza fica em cima do "Pular" e cobre metade da palavra. Nas páginas 2 e 3, "Pular" fica encostado no cartão ilustrado. O playAudit mede contraste 1:1 nesse texto. O alvo de toque continua com 48×48 e rótulo "Pular apresentação".
- **Evidência:** `.qa/shots/marcos-r3/01-abertura.png`: "Pular" meio escondido pela foto, à direita da barra de progresso.
- **Frequência:** sempre

### [P3] Abas Início e Perfil com 46–47 dp de largura com fonte 1,5×
- **Onde:** barra de abas do cliente (todas as telas com abas)
- **Passos:** 1. Fonte 1,5×. 2. Rodar o playAudit em qualquer aba.
- **Esperado:** ≥48 dp nas duas medidas (relatório de pré-lançamento).
- **Aconteceu:** "Abrir início" fica com 46–48×76 e "Abrir perfil" com 47–49×76. A largura varia conforme a aba ativa, enquanto "Abrir pedidos" tem 60. Foram 33 apontamentos em 69 auditorias. Com 1,4×, o R1-15 tinha medido 0.
- **Evidência:** `.qa/play-audit/marcos-r3.jsonl` e `.qa/shots/marcos-r3/67-perfil-0.png`.
- **Frequência:** sempre

### [P3] Textos e instruções cortados ou quebrados no meio com fonte grande
- **Onde:** vários
- **Aconteceu:**
  - Termos e privacidade: a data quebra no meio, "30/11/202" e "6" na linha de baixo. O cartão perde largura com o ícone e a seta (`72-termos.png`). O R2-14 em si se confirmou.
  - Checkout: a instrução do troco está só no exemplo do campo e corta em "Ex.: 50,00. Deixe em br…" (`59-checkout-dinheiro.png`).
  - Sacola: o exemplo da observação corta em "Observação para este ite" (`49-sacola-0.png`). A busca da home corta em "Buscar comida, loja ou m".
  - Produto: o preço do adicional quebra no meio, "Cheddar · + R$" e "3,00" na linha de baixo (`47-produto-escolhas.png`).
  - Busca: o nome do resultado corta em uma linha, "Pizza margherit…" (`73-busca-pizza.png`), enquanto os cartões de prato da home já usam 2 linhas.
- **Frequência:** sempre

### [P3] O leitor de tela perde contexto em alguns campos e grupos
- **Onde:** cadastro, produto, checkout
- **Aconteceu:**
  - Cadastro: os erros aparecem embaixo do campo e são anunciados ao aparecer (aria-live). Mas os campos não têm `aria-invalid` nem `aria-describedby`, então, ao voltar ao campo de e-mail, o leitor não diz o que está errado.
  - Produto: o grupo de rádios "Ponto da carne" (`role=radiogroup`) não tem nome. No checkout, todos os grupos têm nome ("Como receber", "Gorjeta para a entrega", "Forma de pagamento"…).
  - Checkout: "ENDEREÇO ESCOLHIDO" é um campo de texto só de leitura (textarea readonly) que repete o endereço do rádio logo acima. O leitor lê o endereço duas vezes e para num campo que não dá para editar. Visualmente, ele usa outra fonte.
  - Acompanhar pedido: não há região viva (aria-live) para o status. Incerto: não fiz a loja mudar o status para ver se algo é anunciado.
- **Evidência:** `.qa/shots/marcos-r3/21-cadastro-erro.png`, `47-produto-escolhas.png`, `55-checkout-3.png`, `64-acompanhar-0.png`
- **Frequência:** sempre

### [P3] "?" amarelo em Meus pedidos parece botão, mas não faz nada
- **Onde:** aba Pedidos, canto superior direito
- **Passos:** 1. Tocar no círculo amarelo com "?".
- **Esperado:** abrir uma ajuda, ou não parecer botão e ficar escondido do leitor.
- **Aconteceu:** nada acontece. O "?" não tem papel nem `aria-hidden`, então o leitor lê "ponto de interrogação" solto.
- **Evidência:** `.qa/shots/marcos-r3/76-pedidos-interrogacao.png`
- **Frequência:** sempre

### [P3] Sugestões para baixa visão
- O login e o cadastro não têm "Mostrar senha" (`app/login.tsx:50`, só `secureTextEntry`). Para quem enxerga mal, conferir a senha digitada ajuda muito.
- Na Busca, "piza" não acha "Pizza" (sem tolerância a erro de digitação). A tela diz "Nenhum produto ou loja para 'piza'" de forma clara.

Pendentes já registrados que vi de novo (só cito): **R3-46** (endereço e frase do Início cortam com "…" em 1,5×) e **R3-44** (barra "Pendente" × selo de status em Meus pedidos).

## Reverificação de correções
- R2-24: confirmado. Produto: rádios e caixas com `aria-checked` true/false (Ao ponto, Bacon). Checkout: Entregar/Retirar, Padrão/Flash, gorjeta, endereço e pagamento são rádios marcados dentro de grupos com nome. A caixa dos termos do cadastro tem estado. · `.qa/shots/marcos-r3/47-produto-escolhas.png`, `54-checkout-2.png`
- R2-25: confirmado. Cada página da apresentação rola até o fim da frase. · `.qa/shots/marcos-r3/06-apresentacao3-rolada.png`
- R2-26: confirmado. "Entregar em" abre "Onde entregar?" com "Digitar um endereço", e a folha tem `aria-modal`. · `.qa/shots/marcos-r3/24-entregar-em.png`
- R2-27: confirmado. Sem o ponto no mapa, aparece "Toque em ver no mapa…". Ao tocar em Adicionar, aparecem "Confira os campos marcados acima." e o erro no campo que falta. · `.qa/shots/marcos-r3/27-adicionar-sem-mapa.png`
- R2-28: parcial. Cartões de prato com 2 linhas, campos de endereço empilhados e linhas de Pagamentos ok, mas a taxa na lista de lojas do Início corta (achado P2 acima). · `.qa/shots/marcos-r3/35-home-rolada-1.png`
- R2-29: confirmado. Gorjetas com 88×48, valores inteiros e quebra para a linha de baixo. · `.qa/shots/marcos-r3/54-checkout-2.png`
- R2-30: confirmado. As bolinhas da dica ficam numa linha própria, acima de Pular/Próximo, e Próximo passa no contraste. · `.qa/shots/marcos-r3/11-home-dica.png`
- R2-57: confirmado. Busca do cardápio 48×48, campo da busca 50, Limpar busca 48 e botões contornados 48. · `.qa/shots/marcos-r3/38-loja-0.png`, `73-busca-pizza.png`
- R2-74: confirmado. "Como receber?" não fala de mercado num pedido de lanche. · `.qa/shots/marcos-r3/53-checkout-1.png`
- R2-75: confirmado. Papéis do cadastro em linhas, links legais um por linha, aviso da sacola quebra antes do botão e o total do item fica sob o nome. · `.qa/shots/marcos-r3/20-cadastro-cliente-3.png`, `48-produto-adicionado.png`, `49-sacola-0.png`
- R2-76: confirmado. As linhas do Perfil leem "Meus pedidos. Acompanhe o que você pediu". · `.qa/shots/marcos-r3/67-perfil-0.png`
- R2-77: confirmado. A mesma faixa "15–25 min" na home e na loja. · `.qa/shots/marcos-r3/35-home-rolada-1.png`, `38-loja-0.png`
- R2-78: confirmado. Reabrir o app no meio da apresentação voltou na página 4. · `.qa/shots/marcos-r3/09-apresentacao1-rolada.png`
- R2-14: confirmado. "Termos de uso" não vira uma letra por linha; a data quebrada é achado P3 novo. · `.qa/shots/marcos-r3/72-termos.png`
- R2-15: confirmado. Chips rosa Tudo/Preço com texto escuro e 0 falhas de contraste na Busca. · `.qa/shots/marcos-r3/73-busca-pizza.png`
- R2-21: confirmado. Os campos De/Até cabem na linha em 1,5×, sem sair da tela. · `.qa/shots/marcos-r3/74-busca-preco.png`
- R2-39: confirmado. Os switches de Pagamentos (PIX, Cartão, Dinheiro) e a caixa "Li e aceito" mandam `aria-checked`. · `.qa/shots/marcos-r3/71-pagamentos.png`
- R1-15: confirmado. A aba Perfil não corta em 1,5× (as abas Início/Perfil têm 46–47 dp de largura: P3 novo). · `.qa/shots/marcos-r3/67-perfil-0.png`
- R1-17: confirmado. Na sacola, −/+ com 48×48, Remover 70×48, Limpar 57×48; estrelas da avaliação "Nota 4 de 5". · `.qa/shots/marcos-r3/49-sacola-0.png`, `40-loja-2.png`
- R1-18: confirmado (lado do cliente). Botões com papel, abas da loja como `tab` com `aria-selected`, filtros com `aria-pressed`; 0 `no-role` e 0 `content-label` em 69 auditorias. · `.qa/play-audit/marcos-r3.jsonl`
- R1-25: confirmado. Nome, E-mail, Telefone, Senha, CEP e os campos do endereço têm rótulo. · `.qa/shots/marcos-r3/16-cadastro-cliente.png`
- R1-37: confirmado. A senha tem rótulo, as estrelas têm nota e a opção obrigatória avisa "Escolha Ponto da carne para continuar." (aria-live). · `.qa/shots/marcos-r3/46-produto-sem-ponto.png`
- R1-38 / R3-26: confirmado. "Endereço salvo. Ele já aparece em Endereços salvos." aparece depois de salvar; o formulário volta preenchido depois de reabrir o app. · `.qa/shots/marcos-r3/32-endereco-salvo2.png`
- R3-02: confirmado. A folha de denúncia tem o grupo "Motivo da denúncia" com rádios marcados (`aria-checked=true`). · `.qa/shots/marcos-r3/77-denuncia.png`
- R3-32: confirmado. "Com DDD" no rótulo, e o exemplo "Ex.: (11) 98765-4321" cabe inteiro. · `.qa/shots/marcos-r3/20-cadastro-cliente-3.png`

Total: 25 itens · 24 confirmados · 1 parcial (R2-28) · 0 voltaram.

## Prontidão Google Play
- **Pré-lançamento:** 69 auditorias (≈30 telas/estados distintos, escuro e claro) · alvos <48dp: 33, todos nas abas Início/Perfil com 46–47 dp (P3) · sem rótulo: 0 · sem papel: 0 · contraste: 12, dos quais reais 1 (nome da loja na barra Ver sacola, 2,72:1) e 2 do "Pular" coberto pela foto; os outros 9 são a letra "p" do mascote (decorativa) · crashes: 0 · 5xx: 0 (só 401 do getMe antes de entrar, esperado)
- **Core app quality:** voltar ok (Pagamentos › voltar leva ao Perfil; no web a home não sai do app, como esperado) · girar ok (checkout em paisagem e de volta mantém gorjeta e Dinheiro) · segundo plano/reabrir ok (checkout, formulário de endereço e página da apresentação são restaurados) · permissões ok (o web não pede GPS; a tela "Onde você quer receber?" explica antes)
- **Políticas:** excluir conta em Perfil › "Excluir minha conta" (48 dp) · privacidade em Perfil › "Termos e privacidade" e nos links do cadastro · dados pedidos: nome, e-mail, telefone (opcional), senha, endereço (CEP, rua, número, bairro, cidade, UF, destinatário) e ponto no mapa · bens digitais: nenhum visto (Clube Pediu é ponto por pedido, não pago) · denúncia de conteúdo: "Denunciar" em cada avaliação da página da loja, com motivo

## O que funcionou bem
- Cadastro: os erros aparecem embaixo de cada campo, em letra grande, contam quanto falta na senha ("faltam 3") e são falados ao aparecer.
- Checkout inteiro com rádios marcados em grupos com nome. Com fonte 1,5×, nada corta além do exemplo do troco.
- O produto avisa a opção obrigatória ("Escolha Ponto da carne para continuar.") em vez de só apagar o botão.
- Todos os botões com 48 dp ou mais fora da barra de abas; rótulos ricos nos cartões ("Abrir Loja Simulada 2. Aberta. 15–25 min · Entrega R$ 4,00").
- O formulário de endereço e a página da apresentação voltam onde estavam ao reabrir o app.
- O modo claro com fonte grande ficou limpo no login, na home e na loja.

```json
{"persona":"06-cliente-acessibilidade","completed":true,"rechecks":[{"id":"R2-24","result":"confirmado"},{"id":"R2-25","result":"confirmado"},{"id":"R2-26","result":"confirmado"},{"id":"R2-27","result":"confirmado"},{"id":"R2-28","result":"parcial"},{"id":"R2-29","result":"confirmado"},{"id":"R2-30","result":"confirmado"},{"id":"R2-57","result":"confirmado"},{"id":"R2-74","result":"confirmado"},{"id":"R2-75","result":"confirmado"},{"id":"R2-76","result":"confirmado"},{"id":"R2-77","result":"confirmado"},{"id":"R2-78","result":"confirmado"},{"id":"R2-14","result":"confirmado"},{"id":"R2-15","result":"confirmado"},{"id":"R2-21","result":"confirmado"},{"id":"R2-39","result":"confirmado"},{"id":"R1-15","result":"confirmado"},{"id":"R1-17","result":"confirmado"},{"id":"R1-18","result":"confirmado"},{"id":"R1-25","result":"confirmado"},{"id":"R1-37","result":"confirmado"},{"id":"R1-38","result":"confirmado"},{"id":"R3-02","result":"confirmado"},{"id":"R3-32","result":"confirmado"}],"findings":[{"severity":"P2","title":"Meus pedidos com fonte grande: selo de status sai da tela e etapas grudadas","screen":"pedidos","area":"layout"},{"severity":"P2","title":"Lista de lojas esconde a taxa de entrega com fonte grande","screen":"início","area":"layout"},{"severity":"P2","title":"Barra Ver sacola: nome da loja com contraste 2,72:1 e cortado","screen":"início","area":"acessibilidade"},{"severity":"P2","title":"Pular da apresentação coberto pela foto com fonte grande","screen":"apresentação","area":"layout"},{"severity":"P3","title":"Abas Início e Perfil com 46-47 dp de largura em 1,5x","screen":"abas","area":"acessibilidade"},{"severity":"P3","title":"Textos e instruções cortados/quebrados com fonte grande (data dos termos, troco, observação, busca, preço do adicional)","screen":"vários","area":"layout"},{"severity":"P3","title":"Leitor perde contexto: erro sem aria-describedby, grupo Ponto da carne sem nome, campo só-leitura repetindo endereço, status sem aria-live","screen":"cadastro/produto/checkout","area":"acessibilidade"},{"severity":"P3","title":"? amarelo em Meus pedidos parece botão e não faz nada","screen":"pedidos","area":"acessibilidade"},{"severity":"P3","title":"Sem Mostrar senha; busca sem tolerância a erro","screen":"login/busca","area":"acessibilidade"}],"play":{"screens":30,"touchTarget":33,"contentLabel":0,"contrast":3,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil › Excluir minha conta","privacyPolicy":"Perfil › Termos e privacidade; links no cadastro","digitalPurchases":[],"ugcReport":"Página da loja › Avaliações › Denunciar","dataCollected":["nome","e-mail","telefone (opcional)","senha","endereço completo com destinatário","ponto no mapa"]}}
```
