# Relatório QA — 03-cliente-assistente

**Persona:** Bia, 31, prefere pedir conversando · **Dispositivo:** phone (390×844; também em paisagem e com letra 1,4×) · **Tema:** claro e escuro / ocean (Onda local)
**Cobertura:** Usei o assistente "Fale com o Pediu" como visitante e já logada, no claro, no escuro, em paisagem, com letra grande e sem internet. Toquei em todas as sugestões, digitei mensagens (errei e corrigi), usei o Enter e o microfone, fechei e reabri a conversa, girei a tela, mandei o app para segundo plano e reabri, e usei o voltar do Android. Também passei pelo login (errei a senha antes), Perfil, Ajuda, Falar com suporte, Termos/Política de privacidade, Aparência/Estúdio e a área de Excluir conta (vi o formulário, não excluí).
- **O que não deu para testar:** um pedido de verdade feito pelo assistente. Sem chave de IA isso não é possível, como o runbook já previa.
- **Ajustes de ambiente:** o `qa-stack.sh` falhou no bundle web ("Failed to get the SHA-1 … react-native-css-interop/.cache/web.css"). Reiniciei o Metro com o comando do enunciado e funcionou.
- **Atalhos fora do gesto:** usei uma rota direta uma vez, `/?tab=profile`, só no passo 14, para voltar ao Perfil.

## Achados

### [P2] Sugestões do assistente não fazem nada sem IA, nem o que o app já sabe
- **Onde:** assistente (mascote no Início), visitante e logada
- **Passos:**
  1. Tocar no mascote.
  2. Tocar em "Buscar pizza" ou "Doces perto de mim" (como visitante), ou em "Ver meus pedidos" ou "O que tem na sacola?" (logada).
- **Esperado:** Sem IA, o assistente deveria pelo menos levar à busca, a Meus pedidos ou à sacola. Os dados já estão no app, e o motoboy já recebe resposta assim (R1-48). A mensagem de abertura ainda promete "Posso buscar lojas e produtos" e "Eu monto a sacola com você".
- **Aconteceu:** Toda sugestão responde "O assistente não está disponível agora. Você pode continuar pelo aplicativo.", sem botão ou link para continuar.
- **Evidência:** `.qa/shots/bia/05-05a-chip-pizza.png`, `.qa/shots/bia/13-08b-chips.png` (três sugestões e três respostas iguais de indisponível)
- **Frequência:** sempre

### [P2] Sem internet, o chat fica mudo e perde a segunda mensagem
- **Onde:** assistente, modo avião
- **Passos:**
  1. Abrir o assistente.
  2. Ficar sem internet.
  3. Enviar "oi, tá aí?" e esperar 35 s.
  4. Enviar "e agora?".
  5. Voltar a ter internet.
- **Esperado:** Um "digitando…" ou "Sem conexão", como o checkout já faz (R1-16). A segunda mensagem deveria ficar na fila ou continuar escrita no campo.
- **Aconteceu:** Em 35 s não apareceu nenhum indicador nem aviso. A segunda mensagem sumiu: não virou balão e o campo ficou vazio. Quando a internet voltou, a resposta culpou o assistente ("não está disponível") e não a conexão.
- **Evidência:** `.qa/shots/bia/35-17a-offline-35s.png` (só o balão "oi, tá aí?", sem resposta), `.qa/shots/bia/36-17b-volta-online.png` (sem o "e agora?")
- **Frequência:** sempre (2 de 2)

### [P2] Texto quase ilegível no cartão "Preview vivo" (modo claro)
- **Onde:** Perfil › Aparência › Abrir (Estúdio do Pediu)
- **Passos:**
  1. Modo claro, paleta Onda local.
  2. Abrir o Estúdio.
- **Esperado:** Contraste de pelo menos 4,5:1.
- **Aconteceu:** "Ele reage quando você escolhe seus itens." tem contraste 2,11 sobre o cartão escuro. No modo escuro o texto fica legível.
- **Evidência:** `.qa/shots/bia/29-14a-personalizar.png` (o texto pequeno do cartão azul-escuro quase some)
- **Frequência:** sempre

### [P3] Alvos de toque do assistente abaixo de 48 dp
- **Onde:** assistente; também a dica do Início e o card "Avaliar pedido"
- **Passos:**
  1. Abrir o assistente.
  2. Rodar o playAudit.
- **Esperado:** Áreas de toque de 48×48 dp.
- **Aconteceu:**
  - "Fechar assistente" tem 44×44.
  - As sugestões têm 40 de altura.
  - O campo "Mensagem para o assistente" tem 40 de altura.
  - "Pular" e "Próximo" da dica 1 de 6 têm 44 de altura.
  - "Avaliar pedido" tem 324×40.
- **Evidência:** `.qa/shots/bia/04-04-mascote-visitante.png`, `.qa/shots/bia/02-02-apos-pular.png`
- **Frequência:** sempre

### [P3] Microfone do assistente não dá nenhum retorno
- **Onde:** assistente, botão "Falar com o assistente"
- **Passos:**
  1. Abrir o assistente.
  2. Tocar no microfone.
- **Esperado:** Uma explicação antes de pedir a permissão do microfone, ou um aviso de que a voz não está disponível.
- **Aconteceu:** Nada visível. Não há como saber se é limitação da web headless; vale conferir no Android.
- **Evidência:** `.qa/shots/bia/14-08c-mic.png`
- **Frequência:** uma vez (só testei uma vez)

### [P3] Conversa se apaga ao fechar e reabrir o assistente (incerto se é intencional)
- **Onde:** assistente
- **Passos:**
  1. Enviar "oi pediu".
  2. Tocar no X.
  3. Tocar de novo no mascote.
- **Aconteceu:** A conversa recomeça do zero. O rascunho sobrevive a girar a tela e ao segundo plano, mas não a fechar o chat. O assistente também só abre pelo mascote do Início; não existe na aba Pedidos nem na Ajuda.
- **Evidência:** `.qa/shots/bia/15-09a-reaberto.png`
- **Frequência:** sempre

### [P3] Polimento visual e de texto
- **Apresentação:** o topo do onboarding continua vermelho com o tema Oceano (`.qa/shots/bia/01-01-abertura.png`).
- **Estúdio no modo escuro:** os cartões de paleta continuam claros e chamativos (`.qa/shots/bia/30-15a-estudio-escuro.png`). Pode ser intencional, já que mostram como cada paleta fica, mas destoam do P-05.
- **Termos:** um cliente com pedidos já entregues vê os Termos e a Política como "Pendente" (`.qa/shots/bia/26-12c-termos.png`). Provavelmente é o dado de exemplo (seed), mas o app não pediu o aceite ao entrar.

## Reverificação de correções
- **R1-31: confirmado.** O voltar com o assistente aberto fechou só o assistente e fiquei no Início · `.qa/shots/bia/08-05c-apos-voltar.png`
- **R1-36: confirmado.** O tema Oceano continuou depois do login · `.qa/shots/bia/11-07b-logada.png`
- **R1-01: confirmado.** A Política de privacidade é legível dentro do app (Perfil › Termos e privacidade), e excluir conta e sair estão no Perfil · `.qa/shots/bia/27-13a-politica.png`
- **R1-14: confirmado.** Voltar da Ajuda e do Suporte cai no Perfil (`?tab=profile`), não no Início · `.qa/shots/bia/22-11a-ajuda.png`
- **R1-16 (área do assistente): voltou em outra tela.** No checkout o aviso de "Sem conexão" foi corrigido, mas no assistente a falta de internet é tratada como "assistente indisponível". Está no achado P2 acima · `.qa/shots/bia/36-17b-volta-online.png`
- **R1-18: confirmado.** Os controles do assistente têm rótulo e papel de botão; o playAudit não acusou nenhum controle sem rótulo · `.qa/shots/bia/12-08a-assistente-logada.png`
- **R1-50 (Parcial): sem mudança.** Na web, o voltar na aba Perfil ficou no Perfil (não saiu nem foi para o Início).
- **P-12: confirmado na folha do Estúdio** ("Fechar" com rótulo) · `.qa/shots/bia/29-14a-personalizar.png`. Mas o X da folha do assistente ("Fechar assistente") tem 44×44, abaixo dos 48 dp prometidos para o X da folha.

## Prontidão Google Play
- **Pré-lançamento:** 18 telas auditadas.
  - Alvos menores que 48 dp: 31 ocorrências, cerca de 8 controles distintos, todos no achado P3.
  - Sem rótulo: 0.
  - Contraste: 15 alertas, 1 real ("Ele reage…"). Os outros são a letra "p" do mascote, o "Pular" branco sobre o vermelho e um texto sob a sombra da folha aberta.
  - Crashes: 0. Erros 5xx: 0.
  - Abertura lenta: 15,5 s, só na primeira carga do bundle de desenvolvimento (igual ao R1-40).
- **Core app quality:**
  - Voltar: ok (fecha o assistente, Ajuda volta ao Perfil). Na primeira tela, a web não permite verificar se fecha o app.
  - Girar: ok (rascunho e chat mantidos).
  - Segundo plano e reabrir: ok (rascunho mantido). Fechar e reabrir o app fecha o chat, o que é esperado.
  - Permissões: microfone sem explicação nem retorno (P3).
- **Políticas:**
  - Excluir conta: Perfil › fim da lista, "Excluir minha conta", com senha.
  - Privacidade: Perfil › Termos e privacidade › Política de privacidade (LGPD).
  - Dados pedidos: nome, e-mail, telefone, senha, endereço, ponto no mapa, localização durante pedido (segundo a política), mensagens ao assistente, voz (microfone) e chamados de suporte.
  - Bens digitais: nenhum visto.
  - Denúncia de conteúdo: não se aplica ao chat com o robô. Não verifiquei denúncia em avaliações.

## O que funcionou bem
- A mensagem de indisponibilidade é educada e nada trava, nem como visitante nem logada.
- O chat no escuro e com letra 1,4× ficou legível e bem montado, e em paisagem ficou bem distribuído.
- O voltar fecha só o assistente (R1-31) e o rascunho sobrevive a girar a tela e ao segundo plano.
- O login com senha errada mostra uma mensagem clara.
- O tema Oceano se mantém depois do login.
- A Ajuda tem cartões claros e um "Falar com suporte" de verdade.
- Excluir conta e a Política de privacidade são fáceis de achar.

```json
{"persona":"03-cliente-assistente","completed":true,"rechecks":[{"id":"R1-31","result":"confirmado"},{"id":"R1-36","result":"confirmado"},{"id":"R1-01","result":"confirmado"},{"id":"R1-14","result":"confirmado"},{"id":"R1-16","result":"voltou"},{"id":"R1-18","result":"confirmado"},{"id":"R1-50","result":"confirmado"},{"id":"P-12","result":"confirmado"}],"findings":[{"severity":"P2","title":"Sugestões do assistente não fazem nada sem IA, nem o que o app já sabe","screen":"assistente","area":"fluxo"},{"severity":"P2","title":"Sem internet o chat fica mudo, perde a 2ª mensagem e culpa o assistente","screen":"assistente","area":"erro"},{"severity":"P2","title":"Texto 'Ele reage quando…' com contraste 2,11 no Estúdio (claro)","screen":"aparência/estúdio","area":"acessibilidade"},{"severity":"P3","title":"Alvos <48dp no assistente (X 44, chips e campo 40) e na dica do Início","screen":"assistente","area":"acessibilidade"},{"severity":"P3","title":"Microfone do assistente sem retorno nem explicação","screen":"assistente","area":"fluxo"},{"severity":"P3","title":"Conversa se apaga ao fechar; assistente só no Início","screen":"assistente","area":"fluxo"},{"severity":"P3","title":"Topo vermelho no onboarding com Oceano; cartões de paleta claros no escuro; termos Pendente","screen":"apresentação/estúdio/privacidade","area":"tema"}],"play":{"screens":18,"touchTarget":31,"contentLabel":0,"contrast":1,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil › Excluir minha conta (com senha)","privacyPolicy":"Perfil › Termos e privacidade › Política de privacidade (LGPD)","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","telefone","senha","endereço","ponto no mapa","localização durante pedido","mensagens ao assistente","voz (microfone)","chamados de suporte"]}}
```