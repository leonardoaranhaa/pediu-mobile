# Relatório QA — 02-cliente-noturno-temas

**Persona:** Caio, 24, usa tudo no modo escuro · **Dispositivo:** phone · **Tema:** dark/sunset
**Cobertura:**
- **Missão completa, rodada 3.** Passei por apresentação (4 telas), localização, tour do Início (6 dicas), Perfil de visitante e criação de conta (com um e-mail errado antes). Depois do cadastro: Início, Busca (errei "piza" e corrigi), Produto, aviso "foi para a sacola", Sacola (com observação), Fechamento sem endereço, Meus endereços e mapa, Fechamento com endereço, PIX, Acompanhar pedido, Meus pedidos, Clube, Notificações (sino, histórico e "Abrir"), Ajuda, Configurações, Estúdio (folha Personalizar), Configurações avançadas, Segurança e privacidade e Loja.
- **Temas, modos e mascote.**
  - Troquei Pôr do sol → Onda local → Clássico → Pôr do sol.
  - Testei o estilo de mascote "Pediu pôr do sol" sobre a paleta Onda.
  - Testei os modos Escuro → Claro → Sistema (com o celular escuro e depois claro) → Escuro.
  - Recarreguei o app depois de cada escolha e tudo ficou salvo.
- **Gestos.** Voltar do Android, girar a tela, segundo plano, recarregar no meio do fluxo (loja e Configurações) e fonte 1,4×.
- **Ambiente.**
  - Usei o ambiente que já estava no ar, sem reiniciar nada.
  - Criei uma conta própria (`caio02r3@example.test`, sessão `caio02r3`) e fiz o pedido #11 na Loja Simulada 2.
  - O sandbox bloqueia CEP, geocodificação e tiles do mapa. Simulei no navegador do teste com `.qa/02-cliente-noturno-temas/mock.cjs` (cópia do mock da persona 09): o CEP 01310100 preencheu a rua e o mapa mostrou o aviso "Não conseguimos carregar o mapa agora".
- **Rotas diretas:**
  - `go("/")` para abrir o app.
  - Uma vez `go("/order/success?orderId=11…")`, como quem volta à tela do PIX por um link.
- **Prints:** `.qa/shots/caio02r3/` (78 prints).
- **Auditoria:** `.qa/play-audit/caio02r3.jsonl`.

## Achados

### [P2] "IDENTIDADE DO APLICATIVO" quase invisível no modo claro
- **Onde:** Perfil › Aparência (/account/settings), cartão do Idioma
- **Passos:**
  1. Abrir Perfil › Aparência › Personalizar.
  2. Escolher o modo Claro (com Pôr do sol ou Clássico).
  3. Fechar a folha e olhar o cartão do Idioma.
- **Esperado:** o rótulo do cartão legível, como "EXPERIÊNCIA DO PEDIU" e "CONTA E CHECKOUT" logo abaixo.
- **Aconteceu:**
  - O rótulo sai rosa-claro sobre branco: 2,08:1 no Pôr do sol e 1,8:1 no Clássico.
  - No escuro está ok.
  - Pelo código, é o único rótulo de seção sem `color: theme.muted` (`app/account/settings.tsx:85`). Os das seções seguintes têm essa cor (linha 99).
- **Evidência:** `.qa/shots/caio02r3/73-config-sunset-claro.png`. "IDENTIDADE DO APLICATIVO" mal aparece, enquanto "EXPERIÊNCIA DO PEDIU" está legível.
- **Frequência:** sempre (modo claro)

### [P3] Aviso "foram para a sacola" cobre o título e o campo da Busca
- **Onde:** Busca › Produto › Adicionar (volta para /search)
- **Passos:**
  1. Buscar "pizza".
  2. Abrir a Pizza margherita, pôr 2 e tocar em Adicionar.
- **Esperado:** o aviso aparece sem tapar o campo de busca, como o R2-83 fez no tablet (abaixo do cabeçalho).
- **Aconteceu:** a barra escura com "Ver sacola" fica em cima do título "Buscar" e do campo de busca até sumir. A barra em si está bonita e legível no escuro.
- **Evidência:** `.qa/shots/caio02r3/46-apos-adicionar.png`
- **Frequência:** sempre

### [P3] Meus pedidos: a barra diz "Pendente" e o selo diz "Aguardando PIX"
- **Onde:** aba Pedidos (/?tab=orders)
- **Passos:**
  1. Fazer um pedido com PIX sem pagar.
  2. Abrir a aba Pedidos.
- **Esperado:** a mesma palavra do selo e do Acompanhar ("Aguardando PIX").
- **Aconteceu:** o selo e o Acompanhar dizem "Aguardando PIX" (R2-56 ok), mas a régua de progresso do cartão começa em "Pendente".
- **Evidência:** `.qa/shots/caio02r3/61-meus-pedidos.png`
- **Frequência:** sempre

### [P3] Tela do PIX com ✓ grande enquanto o pagamento ainda não foi feito
- **Onde:** Aguardando pagamento (/order/success)
- **Passos:** confirmar um pedido com PIX.
- **Esperado:** um ícone de espera (relógio ou PIX), porque nada foi pago ainda.
- **Aconteceu:** o cartão abre com um ✓ (sinal de concluído) logo acima de "Aguardando pagamento do PIX". É incerto se confunde alguém, mas à primeira vista parece "pago".
- **Evidência:** `.qa/shots/caio02r3/59-pix.png`
- **Frequência:** sempre

### [P3] Com fonte 1,4×, o endereço e a frase do Início cortam com "…"
- **Onde:** Início
- **Passos:**
  1. Fonte do sistema em 1,4×.
  2. Abrir o Início.
- **Esperado:** quebrar em linhas, ou pelo menos mostrar o número da casa.
- **Aconteceu:** "Entregar em Avenida Pauli…" e "mercado por perto …" ficam cortados. O dock cabe inteiro (P-09 ok).
- **Evidência:** `.qa/shots/caio02r3/67-home-fonte-grande.png`
- **Frequência:** sempre (fonte 1,4×)

### Já conhecidos e ainda pendentes (não contei como achado novo)
- **R3-34:** sem endereço salvo, o Fechamento abre com o erro vermelho "Este endereço ainda não tem um ponto no mapa…" e um "Tentar de novo" · `.qa/shots/caio02r3/51-checkout-topo.png`
- **R3-37:** "piza" não acha nada · `.qa/shots/caio02r3/43-busca-piza.png`
- **R3-38:** depois de cadastrar o endereço vindo do Fechamento, o app fica em Meus endereços · `.qa/shots/caio02r3/55-endereco-salvo.png`

## Reverificação de correções
- **P-01:** confirmado. Sacola, fechamento e PIX legíveis no escuro · `48-sacola.png`, `58-checkout-pronto-baixo.png`
- **P-02:** confirmado. "sem cebola por favor" manteve os espaços e aparece no Acompanhar · `60-acompanhar.png`
- **P-03:** confirmado. Títulos, "ACOMPANHE" e o texto das ilustrações estão legíveis · `02-onboarding-2.png`
- **P-04:** confirmado. Nenhum vermelho do Clássico no Pôr do sol (barra da sacola, preços, PIX) · `48-sacola.png`, `59-pix.png`
- **P-05:** confirmado. Cartões e campos escuros · `53-enderecos.png`, `51-checkout-topo.png`
- **P-06:** confirmado. O fim de Configurações diz que a paleta vai com a conta e o mascote fica no celular · `78-config-fim.png`
- **P-07:** confirmado. A opção Sistema segue o celular (escuro e depois claro) e continua depois de reabrir · `39-…`, `40-folha-sistema-celular-claro.png`, `41-sistema-reaberto.png`
- **P-08:** confirmado. A tela de localização é escura · `05-pos-comecar.png`
- **P-09:** confirmado. O dock cabe com fonte 1,4× · `67-home-fonte-grande.png`
- **P-10:** confirmado. A busca filtra ao digitar e Adicionar mostra a barra "foram para a sacola" · `44-busca-pizza.png`, `46-apos-adicionar.png`
- **P-11:** confirmado. Os exemplos em cinza ficam mais apagados que os valores ("Casa") · `53-enderecos.png`
- **P-12:** confirmado. "Fechar" e "Limpar busca" têm 48 dp e rótulo; a auditoria não acusou controle sem papel nem sem rótulo · `26-folha-personalizar.png`
- **P-13:** confirmado. Sem jargão; a busca vazia diz "Nenhum produto ou loja para 'piza'" · `43-busca-piza.png`
- **R1-14:** confirmado. Seta e voltar do Android em Aparência e voltar do Clube levam ao Perfil (?tab=profile) · `25-voltar-de-aparencia.png`
- **R3-25:** confirmado. Mesmo teste do R1-14, em Aparência · `25-voltar-de-aparencia.png`
- **R1-36:** confirmado. O Pôr do sol escolhido como visitante continuou depois de criar a conta · `18-apos-cadastro.png`
- **R1-50:** confirmado. Na aba Pedidos, o voltar vai ao Início; do Acompanhar, volta a Meus pedidos.
- **R2-11:** confirmado. Os botões do PIX têm margem lateral e 48 dp ou mais · `59-pix.png`
- **R2-13:** confirmado. As ilustrações da apresentação seguem o Pôr do sol no escuro, com o ✓ no rosa · `01-abertura.png` a `04-onboarding-4.png`
- **R2-14:** confirmado. Com fonte 1,4×, "Termos de uso" fica numa linha e "Aceito" vai embaixo · `68-termos-fonte-grande.png`
- **R2-15:** confirmado. Texto escuro sobre o rosa no "Próximo" do tour, no chip Tudo da Busca e em "Falar com suporte" · `07-tour-0.png`, `44-busca-pizza.png`, `66-ajuda.png`
- **R2-18:** confirmado. A frase da prévia do Estúdio está legível no claro · `72-folha-sunset-claro.png`
- **R2-56:** confirmado. Acompanhar, selo de Meus pedidos e notificação dizem "Aguardando PIX". A régua ainda diz "Pendente" (P3 acima) · `60-acompanhar.png`
- **R2-58:** confirmado. "Pediu pôr do sol" com a paleta Onda deixa o mascote inteiro rosa; "Pediu original" segue a paleta · `31-preview-mascote-por-do-sol-em-onda.png`, `33-home-onda-mascote-rosa.png`
- **R2-59:** confirmado. Os cartões de paleta são escuros no escuro e o aviso da sacola é uma barra escura · `26-folha-personalizar.png`, `46-apos-adicionar.png`
- **R2-64:** confirmado. Os cartões de paleta são escuros no escuro e o topo da apresentação segue a paleta · `27-folha-onda.png`, `01-abertura.png`
- **R2-60:** continua parcial.
  - **Feito:** Pizza com resultado, X da busca com 48 dp, Restaurar, legenda da prévia, ofertas desligadas por padrão, botões de Meus pedidos com 48 dp, Fechamento sem texto de mercado.
  - **Falta:**
    - Perfil › "Aparência" ainda abre "Configurações", e a troca de tema fica no botão "Personalizar".
    - O visitante ainda não tem Aparência no Perfil.
  - **Prints:** `23-aparencia.png`, `14-perfil-visitante.png`.
- **R1-13:** não reverificado. Não passei por produto com opção obrigatória.

**Total:** 27 itens reverificados, 26 confirmados, 1 parcial (R2-60), 0 voltaram. R1-13 ficou sem reverificação.

## Prontidão Google Play
- **Pré-lançamento:**
  - 46 telas auditadas (48 registros).
  - Alvos menores que 48 dp: 0. Sem papel: 0. Sem rótulo: 0. Crashes: 0. Respostas 5xx: 0.
  - Contraste: 39 registros, só 1 real: "IDENTIDADE DO APLICATIVO" no claro (achado P2).
    - Os outros são a letra "p" do mascote ou do logo, os emojis 🍕/🛍️ e "Pular" sobre a ilustração da apresentação, que no print está legível (texto escuro sobre rosa ou amarelo).
  - No console, só o 401 do getMe antes do login, que é esperado.
- **Core app quality:**
  - **Voltar:** ok. Aparência, Clube e Acompanhar voltam à tela certa; a aba Pedidos volta ao Início.
  - **Girar:** ok. A sacola e a observação ficam na paisagem.
  - **Segundo plano e reabrir:** ok.
    - Observação da sacola, tema, modo, mascote, loja aberta, Configurações e o rascunho do endereço continuam.
    - O rascunho do endereço sobreviveu de um script para outro (R3-31).
  - **Permissões:** ok. A localização é explicada antes ("Onde você quer receber?").
    - "Push no dispositivo" e "Dados de uso (métricas anônimas)" vêm ligados por padrão sem nenhuma pergunta. É incerto se o Android pediria a permissão de notificação no primeiro uso; na web não pediu.
  - **Notificação:** ok. "PIX gerado" › Abrir leva ao Acompanhar do pedido #11.
- **Políticas:**
  - **Excluir conta:** Perfil › "Excluir minha conta" (fim da lista) e Segurança e privacidade.
  - **Privacidade:** Perfil › Termos e privacidade (Termos de uso e Política de privacidade, LGPD). Também tem links no cadastro.
  - **Dados pedidos:**
    - No cadastro: nome, e-mail, telefone (opcional) e senha.
    - No endereço: CEP, identificação, destinatário, rua, número, complemento, bairro, cidade, UF e ponto no mapa.
    - Localização opcional ("Usar minha localização").
    - Métricas de uso anônimas, ligadas por padrão.
  - **Bens digitais:** nenhum na rota do cliente. O Clube troca pontos por desconto, sem compra.
  - **Denúncia de conteúdo:** não passou pela minha rota (pedido não entregue, sem avaliação).

## O que funcionou bem
- **Troca de tema ao vivo.** Trocar paleta, modo e estilo do mascote muda o app inteiro na hora, e tudo continua depois de reabrir, inclusive o Sistema acompanhando o celular.
- **Mascote.** O estilo agora veste o mascote inteiro.
- **Apresentação e tour.** Estão bonitos no escuro com o Pôr do sol. Sem cartão branco nem vermelho do Clássico.
- **Telas do pedido no escuro.** Sacola, fechamento, PIX, acompanhar e meus pedidos ficam legíveis, com status coerente ("Aguardando PIX").
- **Mensagens claras.** O erro de e-mail do cadastro é gentil e específico ("Confira o final do e-mail, depois do @").
- **Voltar previsível.** Dentro do Perfil, o voltar leva para onde se espera.

```json
{"persona":"02-cliente-noturno-temas","completed":true,"rechecks":[{"id":"P-01","result":"confirmado"},{"id":"P-02","result":"confirmado"},{"id":"P-03","result":"confirmado"},{"id":"P-04","result":"confirmado"},{"id":"P-05","result":"confirmado"},{"id":"P-06","result":"confirmado"},{"id":"P-07","result":"confirmado"},{"id":"P-08","result":"confirmado"},{"id":"P-09","result":"confirmado"},{"id":"P-10","result":"confirmado"},{"id":"P-11","result":"confirmado"},{"id":"P-12","result":"confirmado"},{"id":"P-13","result":"confirmado"},{"id":"R1-14","result":"confirmado"},{"id":"R3-25","result":"confirmado"},{"id":"R1-36","result":"confirmado"},{"id":"R1-50","result":"confirmado"},{"id":"R2-11","result":"confirmado"},{"id":"R2-13","result":"confirmado"},{"id":"R2-14","result":"confirmado"},{"id":"R2-15","result":"confirmado"},{"id":"R2-18","result":"confirmado"},{"id":"R2-56","result":"confirmado"},{"id":"R2-58","result":"confirmado"},{"id":"R2-59","result":"confirmado"},{"id":"R2-64","result":"confirmado"},{"id":"R2-60","result":"parcial"}],"findings":[{"severity":"P2","title":"Rótulo IDENTIDADE DO APLICATIVO com contraste 1,8–2,08 no modo claro","screen":"configurações","area":"tema"},{"severity":"P3","title":"Aviso 'foram para a sacola' cobre título e campo da Busca","screen":"busca","area":"layout"},{"severity":"P3","title":"Régua de Meus pedidos diz Pendente enquanto o selo diz Aguardando PIX","screen":"meus pedidos","area":"texto"},{"severity":"P3","title":"Tela do PIX com ✓ de concluído enquanto aguarda pagamento","screen":"pix","area":"texto"},{"severity":"P3","title":"Fonte 1,4× corta endereço e frase do Início","screen":"início","area":"layout"}],"play":{"screens":46,"touchTarget":0,"contentLabel":0,"contrast":1,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil › Excluir minha conta; Segurança e privacidade","privacyPolicy":"Perfil › Termos e privacidade","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","telefone (opcional)","senha","endereço completo com CEP e destinatário","ponto no mapa","localização (opcional)","métricas de uso anônimas (ligadas por padrão)"]}}
```
