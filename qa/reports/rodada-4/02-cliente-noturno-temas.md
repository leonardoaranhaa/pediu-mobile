# Relatório QA — 02-cliente-noturno-temas

**Persona:** Caio, 24, usa tudo no modo escuro · **Dispositivo:** phone · **Tema:** dark/sunset
**Commit:** `e337f09`

**Cobertura:**
- **Reconferência completa.**
  - Refiz os caminhos da rodada 3: apresentação, localização, tour com as 6 dicas, Perfil de visitante e criação de conta (com um e-mail errado antes).
  - Depois: Busca com "piza", Produto, aviso da sacola, Sacola com observação, Fechamento sem endereço, cadastro de endereço vindo do Fechamento (errei ao esquecer o destinatário), PIX, Meus pedidos, Perfil, Aparência e Estúdio.
  - Troquei a paleta: Pôr do sol → Onda local → Clássico → Pôr do sol.
  - Troquei o modo: Escuro → Claro → Sistema (celular escuro, depois claro) → Escuro. Recarreguei o app no meio.
  - Testei o zoom de tela 1,5× no Início, Meus pedidos, barra da sacola e Endereços.
  - Testei a folha do produto do Início com sacola de outra loja (R4-01).
- **Missão curta depois:** sino de Notificações, Clube, sacola na horizontal e o voltar do Android.
- **Ambiente:**
  - O Metro subiu antes de existir o cache `web.css` e a web dava erro 500. Reiniciei só o Metro com o comando alternativo do enunciado (`--clear`).
  - CEP, geocodificação e mapa foram simulados no navegador do teste (`.qa/02-cliente-noturno-temas/mock.cjs`).
  - Criei a conta `caio02r4@example.test` e fiz o pedido #7 (PIX) na Loja Simulada 2.
- **Rota direta:** só `go("/")` para abrir o app.
- **Prints:** `.qa/shots/caio02r4/`. **Auditoria:** `.qa/play-audit/caio02r4.jsonl`.

## Achados

### [P3] Folha do produto do Início abre com um quadro creme claro no modo escuro
- **Onde:** Início › tocar num produto de "Pratos perto de você" (folha que sobe de baixo)
- **Passos:**
  1. Modo escuro, Pôr do sol.
  2. No Início, tocar em "Leite integral 1 L" ou "Pizza margherita (Loja Simulada 2)".
- **Esperado:** o quadro da ilustração com a cor de superfície do tema, como na página do produto aberta pela Busca (quadro escuro com talher).
- **Aconteceu:**
  - O quadro da ilustração é creme claro, (255, 240, 215), e ocupa um terço da folha escura.
  - O mesmo produto aberto pela Busca tem fundo escuro.
  - Pelo código, `app/(tabs)/index.tsx` usa `backgroundColor: "#FFF0D7"` fixo em 6 estilos (linhas 4408, 4667, 4955, 4997, 5124 e 5338). É a mesma família do P-05 (cartões creme no escuro, já corrigido).
- **Evidência:**
  - `.qa/shots/caio02r4/61-61-folha-produto-home.png` (quadro creme com o carrinho, no meio do escuro).
  - `.qa/shots/caio02r4/64-64-outra-loja-folha.png` (o mesmo com a pizza).
  - Para comparar: `.qa/shots/caio02r4/15-15-produto.png`.
- **Frequência:** sempre

## Reverificação de correções
- **R3-34:** confirmado. Sem endereço, o Fechamento pede "Cadastre um endereço…" com o botão no topo, sem o erro vermelho · `20-20-checkout-sem-endereco.png`
- **R3-37:** confirmado. "piza" acha as duas Pizzas margherita · `14-14-busca-piza.png`
- **R3-38:** confirmado. Depois de salvar o endereço vindo do Fechamento, o app volta ao Fechamento com "Casa · Padrão" escolhido · `31-31-apos-salvar-endereco.png`
- **R3-42:** confirmado. "IDENTIDADE DO APLICATIVO" fica legível no claro, no Clássico e no Pôr do sol · `45-45-config-classico-claro.png`, `46-46-config-sunset-claro.png`
- **R3-43:** confirmado. O aviso "foram para a sacola" aparece acima da barra de abas e não cobre o título nem a busca · `16-16-apos-adicionar.png`
- **R3-44:** confirmado. A régua começa em "Aguardando PIX", igual ao selo · `33-33-meus-pedidos.png`
- **R3-45:** confirmado. A tela do PIX mostra um relógio, sem o ✓ · `32-32-pix.png`
- **R3-46:** confirmado (zoom 1,5×). O endereço quebra em 3 linhas com o número, a frase aparece inteira e a busca diz "Buscar no Pediu" · `52-52-inicio-zoom.png`
- **R3-65 e R4-08:** confirmados (zoom 1,5×). O selo cabe e a régua diz "Etapa 1 de 6 · Aguardando PIX", sem rótulo saindo do cartão · `53-53-pedidos-zoom.png`
- **R3-67:** confirmado. No tamanho normal, "Loja Simulada 2" aparece inteiro. Com zoom 1,5×, "Loja Simulada 5" quebra em 2 linhas sem "…" · `18-18-inicio-com-sacola.png`, `58-55-inicio-zoom-sacola-2.png`
- **R4-09:** confirmado (zoom 1,5×). O rótulo diz "COMPLEMENTO (SE TIVER)" e o exemplo "Ex.: Apto 12, bloco B" cabe inteiro · `63-63-enderecos-zoom-complemento.png`
- **R4-01:** confirmado.
  - Com 1 item da Loja 5 na sacola, "Adicionar ao pedido" da Pizza (Loja 2) pergunta "Trocar a sacola?" e diz o que sai: 1 item, R$ 6,00.
  - "Manter" deixa tudo como estava. Aceitar troca a sacola e mostra "Adicionado ao seu pedido".
  - No web a pergunta é o diálogo do navegador.
  - `67-67-manteve-sacola.png`, `68-68-trocou-sacola.png`
- **R1-14 e R3-25:** confirmados. O voltar de Configurações (Aparência) leva ao Perfil · `51-51-voltar-de-aparencia.png`
- **R2-60:** segue parcial.
  - Perfil › "Aparência" ainda abre "Configurações", e as cores ficam em "Personalizar".
  - O visitante não tem Aparência no Perfil (só Ajuda e Termos).
  - `08-06-perfil-visitante.png`, `40-35-aparencia.png`

**Total:** 15 itens reverificados: 14 confirmados, 1 parcial (R2-60), 0 voltaram.

## Prontidão Google Play
- **Pré-lançamento:**
  - 31 telas auditadas (41 registros). Alvos menores que 48 dp: 0. Sem rótulo: 0. Crashes: 0. Respostas 5xx: 0.
  - Contraste: 20 registros, todos falsos (a letra "p" do mascote e o emoji 🥤).
  - No console, só o 401 do getMe antes de entrar, que é esperado.
  - Um `slow-open` de 16 s na primeira abertura, logo depois do Metro recompilar com `--clear`. As aberturas seguintes não acusaram.
- **Core app quality:**
  - **Voltar:** ok. Configurações → Perfil; sacola → Início.
  - **Girar:** ok. A sacola continua na horizontal.
  - **Segundo plano e reabrir:** ok.
    - Paleta, modo e o Sistema continuaram depois de reabrir.
    - O rascunho do endereço sobreviveu de um script para outro.
    - O tour que ficou no meio recomeça na dica 1, o que é aceitável.
  - **Permissões:** ok. A localização é explicada antes; no navegador, o app avisa que não usa GPS.
- **Políticas:**
  - **Excluir conta:** não revisitei nesta rodada (na rodada 3 ficava em Perfil › Excluir minha conta).
  - **Privacidade:** Perfil › Termos. Também tem links no cadastro.
  - **Dados pedidos:**
    - No cadastro: nome, e-mail, telefone (opcional) e senha.
    - No endereço: CEP, identificação, destinatário, rua, número, complemento, bairro, cidade, UF e ponto no mapa.
  - **Bens digitais:** nenhum (o Clube troca pontos por desconto, sem compra).
  - **Denúncia de conteúdo:** não passou pela minha rota.

## O que funcionou bem
- **Troca de tema ao vivo.** Paleta e modo mudam o app inteiro na hora e continuam depois de reabrir. O Sistema segue o celular no claro e no escuro.
- **Mascote.** No Pôr do sol claro ele fica rosa-escuro e no Clássico vermelho; dá para distinguir as paletas.
- **Erros gentis.** O e-mail errado mostra "Confira o final do e-mail, depois do @". O endereço sem destinatário marca o campo e avisa "Confira os campos marcados acima".
- **Zoom de tela.** O Início, Meus pedidos, a barra da sacola e o Endereço ficaram inteiros com 1,5×.
- **Telas no escuro.** Notificações, Clube, PIX e Sacola ficam escuros e legíveis, sem faixas brancas (fora o quadro creme do achado).

```json
{"persona":"02-cliente-noturno-temas","completed":true,"rechecks":[{"id":"R3-34","result":"confirmado"},{"id":"R3-37","result":"confirmado"},{"id":"R3-38","result":"confirmado"},{"id":"R3-42","result":"confirmado"},{"id":"R3-43","result":"confirmado"},{"id":"R3-44","result":"confirmado"},{"id":"R3-45","result":"confirmado"},{"id":"R3-46","result":"confirmado"},{"id":"R3-65","result":"confirmado"},{"id":"R4-08","result":"confirmado"},{"id":"R3-67","result":"confirmado"},{"id":"R4-09","result":"confirmado"},{"id":"R4-01","result":"confirmado"},{"id":"R3-25","result":"confirmado"},{"id":"R2-60","result":"parcial"}],"findings":[{"severity":"P3","title":"Folha do produto do Início com quadro creme fixo (#FFF0D7) no modo escuro","screen":"início (folha do produto)","area":"tema"}],"play":{"screens":31,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil › Excluir minha conta (rodada 3; não revisitado)","privacyPolicy":"Perfil › Termos; links no cadastro","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","telefone (opcional)","senha","endereço completo com CEP e destinatário","ponto no mapa"]}}
```