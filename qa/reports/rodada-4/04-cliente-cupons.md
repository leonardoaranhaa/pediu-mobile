# Relatório QA — 04-cliente-cupons

**Persona:** Diego, 28, só compra com desconto · **Dispositivo:** phone (lojista em tablet; uma passada com letra 1,5×) · **Tema:** light/classic
**Commit testado:** 871eb9b (depois do `git pull`; antes estava em 560748e, e a diferença é só de relatórios)
**Cobertura:** Fiz a missão inteira. Criei a conta pelo app, errando o e-mail primeiro e corrigindo. Passei por Vantagens e Clube, resgatei 100 pontos e copiei o código. Abri o checkout sem endereço e cadastrei o endereço pelo próprio checkout. Apliquei um cupom com erro de digitação e depois um cupom abaixo do mínimo. Aumentei a sacola e o cupom entrou sozinho. Pus um lanche com opções, tirei uma pizza e troquei para o cupom do Clube, digitado em minúsculas e com espaços. Escolhi a gorjeta, digitei um troco menor que o total e corrigi, troquei entre as 4 formas de pagamento, girei a tela e mandei o app para segundo plano. Finalizei o pedido #7: Dinheiro, troco para R$ 100, gorjeta R$ 2, cupom do Clube −R$ 5, total R$ 81,90. O banco bate com a tela. A lojista da Loja Simulada 2 aceitou. Conferi o acompanhamento em tamanho normal e com 1,5×, e por fim tentei reusar o cupom do Clube.

Ambiente e desvios:
- **A web não abria no começo.** A primeira subida do ambiente falhou ao montar o app: o Metro não conseguiu ler `react-native-css-interop/.cache/web.css`. Reiniciei o Metro com `--clear`, como manda o prompt.
- **A sessão foi interrompida pelo limite de uso.** Na volta, subi o ambiente de novo com `scripts/qa-stack.sh`, o que recriou o banco, e refiz o cadastro do zero.
- **Dados de teste criados por mim:** a conta `diego04r4@example.test` (user 16), criada pela tela de cadastro. Direto no banco, só para essa conta: 140 pts no Clube (lançamento `qa_seed`) e 2 cupons pessoais, `QA04MIN60` (R$ 10, mínimo R$ 60) e `QA04DEZ` (10%, teto R$ 8).
- **Rota direta:** usei `go("/checkout")` duas vezes para reabrir o checkout em que já estava, como um recarregar.
- **Ficou na base:** a sacola tem 1 pizza da Loja Simulada 2, e o pedido #7 está "Aceito".

## Achados

### [P3] Pediu Vantagens: os cartões de "Seus cupons" não mostram o mínimo nem o teto (o Clube mostra)
- **Onde:** Perfil → Cupons e vantagens, seção "Seus cupons"
- **Passos:** 1. Ter os cupons pessoais `QA04MIN60` (mínimo R$ 60) e `QA04DEZ` (teto R$ 8). 2. Abrir Cupons e vantagens.
- **Esperado:** as mesmas regras do Clube: "10% de desconto até R$ 8,00" e "Em pedidos a partir de R$ 60,00 em produtos".
- **Aconteceu:** os cartões dizem "10% de desconto" e "R$ 10,00 de desconto", os dois com "Vale no seu próximo pedido.". No Clube, os mesmos cupons mostram o teto e o mínimo. A lista nova do R3-40 usa um cartão sem essas regras (`app/coupons.tsx:139`); o cartão dos cupons públicos, logo abaixo (`app/coupons.tsx:164-168`), já mostra.
- **Evidência:** `.qa/shots/diego04r4/08-08-vantagens.png`: os dois cartões sem mínimo e sem teto. Para comparar, o Clube na mesma hora: `.qa/shots/diego04r4/10-10-clube-rolado.png`.
- **Frequência:** sempre

### [P3] Sacola abaixo do mínimo diz que o desconto do cupom "entra no fechamento"
- **Onde:** /cart
- **Passos:** 1. Aplicar `QA04MIN60` com R$ 42 em produtos (o checkout recusa: faltam R$ 18). 2. Voltar à sacola.
- **Esperado:** algo como "Cupom QA04MIN60 salvo: entra quando os produtos passarem de R$ 60,00".
- **Aconteceu:** "Cupom QA04MIN60 salvo: o desconto entra no fechamento do pedido." Com R$ 42, o desconto não entra. O checkout explica certo, mas a sacola promete um desconto que não vem.
- **Evidência:** `.qa/shots/diego04r4/28-26-sacola-cupom-pendente.png`: subtotal R$ 42 e a frase do cupom salvo.
- **Frequência:** sempre

## Reverificação de correções
- **R3-34: confirmado.** Uma conta nova sem endereço vê no topo "Cadastre um endereço de entrega para ver a taxa e fechar o pedido." e o botão "Cadastrar endereço", sem erro vermelho. O botão abre o formulário e, depois de salvar, volta ao checkout · `.qa/shots/diego04r4/20-18-checkout-sem-endereco.png`
- **R3-39: confirmado.**
  - Abaixo do mínimo: "Este cupom vale a partir de R$ 60,00 em produtos. Faltam R$ 18,00." e "Ponha mais itens na sacola e o cupom entra sozinho…" · `.qa/shots/diego04r4/27-25-cupom-abaixo-minimo.png`
  - Cupom já usado: "Este cupom já atingiu o limite de usos. Use outro cupom ou siga sem cupom." · `.qa/shots/diego04r4/52-54-cupom-reuso-1-5x.png`
  - O Clube mostra o teto e o mínimo · `.qa/shots/diego04r4/10-10-clube-rolado.png`
  - Ressalva: o Pediu Vantagens ainda não mostra (achado P3 acima).
- **R3-40: confirmado.** O Vantagens lista os cupons pessoais, e a frase "Os cupons abaixo…" agora combina com a lista · `.qa/shots/diego04r4/08-08-vantagens.png`
- **R3-41: confirmado.** A sacola avisa que o cupom está salvo. A conferência do checkout mostra "X-Burguer da Loja Simulada 2 (Ao ponto, Bacon)" · `.qa/shots/diego04r4/34-32-checkout-opcoes-cupom.png`
- **R4-01: confirmado.** Com a sacola da Loja Simulada 2, "Adicionar ao pedido" na folha do refrigerante da Loja Simulada 5, aberta pelo Início, pergunta "Trocar a sacola?" com os itens e o valor. Cancelei e a sacola ficou como estava. É um `confirm` do navegador, por isso não aparece no print; o texto saiu no log do `passo-13` · `.qa/shots/diego04r4/16-16-r4-01-apos-toque.png`
- **R4-08: confirmado.** Com 1,5×, Meus pedidos mostra "Etapa 2 de 6 · Pedido aceito" numa linha, sem nada sair do cartão · `.qa/shots/diego04r4/45-41-meus-pedidos-1-5x.png`
- **R4-09: confirmado.** Com 1,5×, aparecem "COMPLEMENTO (SE TIVER)" e o exemplo inteiro, "Ex.: Apto 12, bloco B" · `.qa/shots/diego04r4/51-53-complemento-1-5x.png`
- **R4-10: confirmado.** No pedido em Dinheiro, a primeira etapa da barra diz "Recebido", e o acompanhamento diz "Pedido recebido" · `.qa/shots/diego04r4/43-41-meus-pedidos.png`, `.qa/shots/diego04r4/44-42-acompanhar.png`
- **Letra grande (R4) em Início, busca e troco: ok.** Com 1,5× nada corta nem sobrepõe · `.qa/shots/diego04r4/48-50-inicio-1-5x.png`, `.qa/shots/diego04r4/49-51-busca-1-5x.png`, `.qa/shots/diego04r4/53-55-troco-1-5x.png`
- **R2-65: confirmado.** O acompanhamento mostra itens, entrega, gorjeta, cupom e total. O cartão da lojista mostra "Cupom CLUBE-ET2KLBEL: − R$ 5,00", a entrega, a gorjeta e o troco · `.qa/shots/diego04r4/44-42-acompanhar.png`, `.qa/shots/loja-m1-04r4/`
- **Também confirmados de passagem:**
  - R1-02: o código do Clube digitado em minúsculas e com espaços foi aceito.
  - R1-49 e R2-70: o botão Copiar pôs o código na área de transferência.
  - R2-19 e R2-34: troco, gorjeta e cupom continuam depois de sair do checkout e voltar, e depois do segundo plano.
  - R2-66: aparece "Faltam 60 pts para o resgate".
- **Não reconferido:** R4-02 (recarregar durante "Conferindo…"). É da área da persona 08.

## Prontidão Google Play
- **Pré-lançamento:** 21 telas auditadas · alvos <48dp: 0 · sem rótulo: 0 · contraste: 0 · crashes: 0.
  - No console só apareceram o 401 esperado de `getMe` antes do login e o `navigator.vibrate` bloqueado no lojista.
  - Na primeira abertura houve um `slow-open` de 22 s, enquanto o Metro montava o app pela primeira vez. É do ambiente de desenvolvimento, não do app.
- **Core app quality:** voltar ok · girar ok (checkout mantido) · segundo plano/reabrir ok (troco R$ 100, gorjeta e cupom mantidos) · permissões ok (o CEP preenche sem pedir localização)
- **Políticas:**
  - excluir conta: não verificado (área da persona 09);
  - privacidade: link "Ler a Política de privacidade" no cadastro, com aceite obrigatório; também em Perfil → Termos;
  - dados pedidos: nome, e-mail, telefone (opcional), senha e endereço (CEP, rua, número, complemento, bairro, cidade, UF, destinatário, ponto no mapa), além do troco;
  - bens digitais: nenhum;
  - denúncia de conteúdo: não se aplica nesta jornada.

## O que funcionou bem
- O cupom com mínimo entra sozinho quando a sacola passa do mínimo (84 + 6 − 10 = 80) e continua certo depois de mudar a sacola (78,90 + 6 − 10 = 74,90). Não vi desconto em dobro nem total errado.
- As mensagens de cupom agora explicam cada caso de um jeito diferente: código errado, mínimo com quanto falta e cupom já usado.
- Trocar PIX, Crédito, Débito e Dinheiro não mexe no total. O troco é guardado. Pedido, banco, lojista e acompanhamento batem: R$ 81,90.
- No cadastro, o e-mail errado é apontado antes de enviar. O CEP preenche o endereço, e o mapa já vem com o ponto.
- Com letra 1,5×, tudo cabe em todas as telas que visitei.

```json
{"persona":"04-cliente-cupons","completed":true,"rechecks":[{"id":"R3-34","result":"confirmado"},{"id":"R3-39","result":"confirmado"},{"id":"R3-40","result":"confirmado"},{"id":"R3-41","result":"confirmado"},{"id":"R4-01","result":"confirmado"},{"id":"R4-08","result":"confirmado"},{"id":"R4-09","result":"confirmado"},{"id":"R4-10","result":"confirmado"},{"id":"R2-65","result":"confirmado"},{"id":"R1-02","result":"confirmado"},{"id":"R2-66","result":"confirmado"}],"findings":[{"severity":"P3","title":"Pediu Vantagens: cartões de 'Seus cupons' sem mínimo nem teto (o Clube mostra)","screen":"vantagens","area":"texto"},{"severity":"P3","title":"Sacola abaixo do mínimo diz que o desconto do cupom entra no fechamento","screen":"sacola","area":"texto"}],"play":{"screens":21,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":null,"privacyPolicy":"Cadastro (link e aceite) e Perfil › Termos","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","telefone (opcional)","senha","endereço","destinatário","ponto no mapa","troco"]}}
```