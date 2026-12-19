# Relatório QA — 02-cliente-noturno-temas

**Persona:** Caio, 24, usa tudo no modo escuro · **Dispositivo:** phone · **Tema:** dark/sunset
**Cobertura:**
- **Missão completa.** Passei por onboarding, localização, tour, login (com uma senha errada antes), Início, Busca, Loja, Produto, Sacola, Checkout, PIX, Meus pedidos, Acompanhar pedido, Clube, Notificações, Endereços, Perfil, Configurações e Estúdio, Ajuda, Segurança e privacidade, Termos e o início de Excluir conta.
- **Temas e modos.** Troquei entre Pôr do sol e Onda (o Clássico só vi na prévia), os estilos de mascote e os modos Claro/Escuro/Sistema. A escolha continuou depois de reabrir o app.
- **Gestos testados.** Girar, segundo plano, fonte 1,4× e o voltar.
- **Ambiente.**
  - Na subida, o Metro deu erro de SHA-1 (web.css do react-native-css-interop); reiniciei como o RUNBOOK manda.
  - No meio da missão o worker reiniciou e os dados de exemplo foram recriados. Fiz login de novo com outro cliente: a sessão "caio" virou "caio2".
- **Rotas diretas:** nenhuma; só `go("/")` para abrir o app.

## Achados

### [P2] Ilustrações do onboarding ilegíveis no escuro e com cores do Clássico
- **Onde:** /onboarding, telas 1 a 4
- **Passos:**
  1. Instalar e abrir com o celular no escuro e o tema Pôr do sol.
  2. Passar as telas com Continuar.
- **Esperado:** texto legível nas figuras e cores do Pôr do sol.
- **Aconteceu:**
  - Os cartões brancos das ilustrações têm texto quase branco: "Pedido aceito", "Em preparo", "Novo pedido!", nomes dos pratos, balões do mascote e o chip "Perto de você".
  - O topo da primeira tela é vermelho Clássico e "PEÇA" vem em vermelho (3,52:1).
  - "ACOMPANHE" tem 1,52:1.
  - Na tela 4, o ✓ fica no círculo vermelho e não no rosa.
- **Evidência:** `.qa/shots/caio/01-abertura.png`, `02-onboarding-2.png`, `04-onboarding-4.png`. Cartões brancos com texto rosa-claro e topo vermelho com o tema rosa.
- **Frequência:** sempre

### [P2] Com fonte grande, "Termos de uso" vira uma letra por linha
- **Onde:** Perfil › Termos e privacidade (/account/privacy)
- **Passos:**
  1. Fonte do sistema em 1,4×.
  2. Perfil › Termos e privacidade › Consentimentos.
- **Esperado:** o item quebra em linhas normais.
- **Aconteceu:** o título fica numa coluna estreita, uma letra por linha. Em fonte normal a tela está ok (`33-privacidade-normal.png`).
- **Evidência:** `.qa/shots/caio2/30-termos.png`. Mostra "T-e-r-m-o-s…" na vertical.
- **Frequência:** sempre (com fonte 1,4×)

### [P2] Botões rosa com texto branco abaixo do contraste no escuro
- **Onde:** tour do Início ("Próximo", "Vamos pedir!"), Busca (chip "Tudo"), Ajuda ("Falar com suporte")
- **Passos:** abrir essas telas no escuro com o Pôr do sol.
- **Esperado:** texto escuro sobre o rosa, como no "Continuar" (onPrimary #2A0D1B).
- **Aconteceu:** texto branco sobre #FF7DA5, com 2,37 a 2,41:1.
- **Evidência:** `.qa/shots/caio/06-home.png`, `.qa/shots/caio2/02-busca.png`, `.qa/shots/caio2/31-ajuda.png`
- **Frequência:** sempre

### [P3] Estilo do mascote quase não muda nada
- **Onde:** Configurações › Abrir (Estúdio) › Personalidade do mascote
- **Passos:**
  1. Paleta Onda.
  2. Mascote "Pediu pôr do sol" ("Doce e criativo").
- **Esperado:** o mascote assume o estilo escolhido.
- **Aconteceu:**
  - O corpo continua da cor da paleta (azul) e só o cachecol muda (`components/pediu-mascot.tsx:75`).
  - As descrições prometem mais do que isso.
- **Evidência:** `.qa/shots/caio/31-folha-onda-mascote-sunset.png`. "Pediu pôr do sol" marcado com o mascote azul.
- **Frequência:** sempre

### [P3] Cartões claros no modo escuro (Estúdio e aviso da sacola)
- **Onde:** Estúdio (paletas) e o aviso "foi para a sacola"
- **Passos:**
  1. Abrir o Estúdio no escuro.
  2. Adicionar um item à sacola.
- **Esperado:** superfícies escuras.
- **Aconteceu:** os três cartões de paleta e o aviso são brancos ou pastel e ofuscam à noite. O texto dentro deles é legível.
- **Evidência:** `.qa/shots/caio/26-folha-personalizar.png`, `.qa/shots/caio2/09-apos-adicionar.png`
- **Frequência:** sempre

### [P3] Botões da tela do PIX encostados nas bordas
- **Onde:** Aguardando pagamento (após Confirmar pedido)
- **Passos:** confirmar um pedido com PIX.
- **Esperado:** botões com margem lateral, como no resto do app.
- **Aconteceu:** "Acompanhar pedido" e "Voltar ao início" vão de borda a borda, com os cantos cortados.
- **Evidência:** `.qa/shots/caio2/17-pedido-enviado.png`
- **Frequência:** sempre

### [P3] Status divergente: "Pedido recebido" × "Aguardando PIX"
- **Onde:** Acompanhar pedido e Meus pedidos
- **Passos:**
  1. Fazer um pedido com PIX sem pagar.
  2. Abrir Acompanhar pedido.
- **Esperado:** dizer que aguarda o pagamento.
- **Aconteceu:** "AGORA · Pedido recebido" em destaque, enquanto a lista diz "Aguardando PIX".
- **Evidência:** `.qa/shots/caio2/20-acompanhar.png`, `19-meus-pedidos.png`
- **Frequência:** sempre

### [P3] Textos e pequenos polimentos
- **Onde:** Checkout, Busca, Notificações, Configurações, Perfil de visitante, Estúdio no claro
- **Passos:** usar essas telas normalmente.
- **Esperado:** textos que combinam com o contexto, padrões que respeitam a escolha da pessoa e alvos de toque de 48 dp.
- **Aconteceu:**
  - **Checkout:** num pedido de restaurante aparece "Compras de mercado entram na rota Pediu Entregas…".
  - **Busca:** o Início mostra a categoria Pizza, mas a busca "pizza" não acha nada.
  - **Notificações:** "Ofertas e novidades" já vem ligado.
  - **Configurações:** "Aparência" abre "Configurações" e a troca de tema fica num botão "Abrir" pequeno.
  - **Visitante:** não tem acesso à aparência.
  - **Estúdio no claro:** a legenda do cartão de prévia tem 2,36:1.
  - **Alvos pequenos:**
    - X de limpar a busca: 18×18
    - Restaurar personalização: 37 de altura
    - Botões de Meus pedidos: 40 de altura
    - Voltar e botões do tour: 44 de altura
- **Evidência:** `.qa/shots/caio2/14-checkout.png`, `02-busca.png`, `23-sino.png`; `.qa/shots/caio/23-aparencia.png`, `34-folha-claro-sunset.png`
- **Frequência:** sempre

## Reverificação de correções
- **P-01:** confirmado. Sacola e checkout legíveis no escuro · `.qa/shots/caio2/11-sacola.png`, `16-checkout-3.png`
- **P-02:** confirmado. A observação "sem cebola por favor" manteve os espaços · `.qa/shots/caio2/20-acompanhar.png`
- **P-03:** parcial. Os títulos estão legíveis, mas o texto das ilustrações não, e "ACOMPANHE" tem 1,52:1 (achado P2 acima) · `.qa/shots/caio/02-onboarding-2.png`
- **P-04:** confirmado no app; o onboarding ainda tem vermelho Clássico (achado acima) · `.qa/shots/caio2/16-checkout-3.png`
- **P-05:** confirmado nas telas do app; continuam claros os cartões de paleta do Estúdio e o aviso da sacola (P3) · `.qa/shots/caio2/14-checkout.png`
- **P-06:** confirmado. O texto diz que a paleta vai com a conta e o mascote fica no celular · `.qa/shots/caio/25-aparencia-3.png`
- **P-07:** confirmado. A opção Sistema segue o celular e fica salva ao reabrir · `.qa/shots/caio/38-folha-sistema-celular-claro.png`
- **P-08:** confirmado. A tela de localização fica escura · `.qa/shots/caio/05-pos-comecar.png`
- **P-09:** confirmado. O dock cabe com fonte 1,4× · `.qa/shots/caio2/29-home-fonte-grande.png`
- **P-10:** confirmado. A busca filtra ao digitar e Adicionar mostra "foi para a sacola" · `.qa/shots/caio2/02-busca.png`, `09-apos-adicionar.png`
- **P-11:** confirmado. Os exemplos ficam mais apagados que os valores · `.qa/shots/caio2/24-enderecos.png`
- **P-12:** confirmado. "Fechar" tem 48 dp e os cartões são anunciados como opção; o X de limpar a busca ainda está sem rótulo e com 18 px · `.qa/shots/caio/26-folha-personalizar.png`
- **P-13:** confirmado. Não aparece mais jargão · `.qa/shots/caio/23-aparencia.png`
- **R1-13:** confirmado · `.qa/shots/caio2/07-sem-opcao-obrigatoria.png`
- **R1-14:** confirmado. Voltar das Configurações leva ao Perfil (?tab=profile).
- **R1-36:** confirmado. O Pôr do sol continua depois do login · `.qa/shots/caio/20-apos-login.png`
- **R1-50:** continua parcial. Na web, o voltar na aba Perfil ainda sai do app; o resto (Continuar escolhendo e barra da sacola) está ok · `.qa/shots/caio2/11-sacola.png`

## Prontidão Google Play
- **Pré-lançamento:**
  - Cerca de 30 telas distintas auditadas (52 registros com repetições).
  - Alvos menores que 48 dp: 38 registros (6 controles distintos, listados acima).
  - Sem rótulo: 1 (X de limpar a busca).
  - Contraste: 73 registros. A maioria é a letra "p" decorativa no mascote ou no logo, que não conta. Os reais são os botões branco-sobre-rosa, os rótulos e ilustrações do onboarding e a legenda da prévia no claro.
  - Crashes: 0. Respostas 5xx: 0.
  - Só 401 do getMe quando ainda não havia login, o que é esperado.
  - A primeira abertura levou 12 s no bundle de desenvolvimento, como no R1-40.
- **Core app quality:**
  - **Voltar:** ok nas telas internas; na aba Perfil (web) sai do app, como no R1-50.
  - **Girar:** ok, a sacola fica inteira na paisagem.
  - **Segundo plano e reabrir:** ok, sacola, tema e modo continuam.
  - **Permissões:** ok, a localização é explicada antes de ser pedida.
- **Políticas:**
  - **Excluir conta:** Perfil › Excluir minha conta (pede a senha) e Segurança e privacidade › Exclusão assistida.
  - **Privacidade:** Perfil › Termos e privacidade › Termos de uso e Política de privacidade (LGPD), com o texto completo no app.
  - **Dados pedidos:** e-mail, senha, nome, endereço (CEP, rua, número, complemento, bairro, cidade, UF), destinatário e localização (opcional).
  - **Bens digitais:** nenhum visto (o cliente paga comida com PIX, dinheiro ou cartão na entrega).
  - **Denúncia de conteúdo:** não procurei na minha rota; vi só o botão de avaliar pedido.

## O que funcionou bem
- A troca de paleta muda o app inteiro na hora e a escolha continua depois de reabrir. A opção Sistema acompanha o celular.
- Loja, produto, sacola, checkout, pedidos, Clube, endereços e perfil estão legíveis no escuro, sem faixas brancas nas telas principais.
- A sacola sobrevive a fechar o app, girar e ir para segundo plano.
- As mensagens de erro (senha errada, opção obrigatória) são claras e gentis.
- A tela do PIX é honesta: diz que ainda não há QR Code.

```json
{"persona":"02-cliente-noturno-temas","completed":true,"rechecks":[{"id":"P-01","result":"confirmado"},{"id":"P-02","result":"confirmado"},{"id":"P-03","result":"voltou"},{"id":"P-04","result":"confirmado"},{"id":"P-05","result":"confirmado"},{"id":"P-06","result":"confirmado"},{"id":"P-07","result":"confirmado"},{"id":"P-08","result":"confirmado"},{"id":"P-09","result":"confirmado"},{"id":"P-10","result":"confirmado"},{"id":"P-11","result":"confirmado"},{"id":"P-12","result":"confirmado"},{"id":"P-13","result":"confirmado"},{"id":"R1-13","result":"confirmado"},{"id":"R1-14","result":"confirmado"},{"id":"R1-36","result":"confirmado"},{"id":"R1-50","result":"voltou"}],"findings":[{"severity":"P2","title":"Ilustrações do onboarding ilegíveis no escuro e com cores do Clássico","screen":"onboarding","area":"tema"},{"severity":"P2","title":"Com fonte grande, Termos de uso vira uma letra por linha","screen":"segurança e privacidade","area":"layout"},{"severity":"P2","title":"Botões rosa com texto branco abaixo do contraste no escuro","screen":"tour/busca/ajuda","area":"acessibilidade"},{"severity":"P3","title":"Estilo do mascote só muda o cachecol","screen":"estúdio","area":"tema"},{"severity":"P3","title":"Cartões claros no modo escuro (Estúdio e aviso da sacola)","screen":"estúdio/loja","area":"tema"},{"severity":"P3","title":"Botões da tela do PIX encostados nas bordas","screen":"pagamento PIX","area":"layout"},{"severity":"P3","title":"Status Pedido recebido x Aguardando PIX","screen":"acompanhar pedido","area":"texto"},{"severity":"P3","title":"Textos e pequenos polimentos (mercado no checkout, Pizza sem resultado, ofertas ligadas, alvos pequenos)","screen":"vários","area":"texto"}],"play":{"screens":30,"touchTarget":6,"contentLabel":1,"contrast":8,"crash":0,"backOk":false,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil > Excluir minha conta; Segurança e privacidade > Exclusão assistida","privacyPolicy":"Perfil > Termos e privacidade > Política de privacidade (LGPD)","digitalPurchases":[],"ugcReport":null,"dataCollected":["e-mail","senha","nome","endereço completo com CEP","destinatário","localização (opcional)"]}}
```