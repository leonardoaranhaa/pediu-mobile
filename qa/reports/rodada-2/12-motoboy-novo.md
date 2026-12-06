# Relatório QA — 12-motoboy-novo

**Persona:** Kelvin, 23, quer começar a entregar · **Dispositivo:** small-phone (360×740) · **Tema:** light/sunset
**Cobertura:** Fiz a missão quase toda: criei a conta de motoboy, enviei os documentos e as 3 fotos, aprovei como admin em outra janela, vi a central se atualizar sozinha e fiquei online com a permissão de localização. Também testei girar a tela, segundo plano, fechar e reabrir, letra grande, ficar sem internet, o assistente e o perfil (Excluir conta, Privacidade). **Não consegui configurar veículo, área, horários e PIX depois da aprovação:** não há tela de edição. Esses dados só entram no cadastro inicial (achado 2). Rotas diretas usadas: `/admin/couriers` (a mesma tela a que cheguei antes tocando em Perfil → Painel do Pediu → Entregadores) e a reabertura em `/courier`, que simula tocar no ícone do app. Não testei o modo escuro, porque a persona usa o claro.

## Achados

### [P1] Cadastro em análise prende o motoboy: "Voltar ao perfil" e a seta não fazem nada
- **Onde:** Central do entregador, em análise (`/courier`)
- **Passos:** 1. Criar a conta de motoboy e enviar para análise. 2. Fechar e reabrir o app. 3. Tocar em "Voltar ao perfil" ou na seta de voltar.
- **Esperado:** abrir o Perfil, com Sair da conta, Excluir conta e Termos.
- **Aconteceu:** nada acontece (console: "The action 'GO_BACK' was not handled by any navigator"; o botão usa `router.back()` sem histórico). Enquanto está em análise, o motoboy não tem como sair da conta, excluir a conta nem ler a privacidade.
- **Evidência:** `.qa/shots/kelvin/21-13-voltar-ao-perfil-nada.png`: a tela continua em "Seu cadastro está em análise" depois dos dois toques.
- **Frequência:** sempre (depois de reabrir o app)

### [P1] Depois de aprovado, não dá para mudar veículo, área, horários nem PIX
- **Onde:** aba Conta do motoboy, Minha conta e Dados pessoais
- **Passos:** 1. Já aprovado, abrir a aba Conta. 2. Tocar e segurar nos dados. 3. Abrir Minha conta e depois Dados pessoais.
- **Esperado:** poder editar veículo, placa, área, horários e chave PIX (é parte da missão).
- **Aconteceu:** a aba Conta só mostra Veículo, Placa, PIX e Área, e os horários nem aparecem. Dados pessoais só muda o nome e o e-mail. Não existe outro caminho.
- **Evidência:** `.qa/shots/kelvin/24-17-Conta.png` (dados só para ler) e `.qa/shots/kelvin/29-21-dados-pessoais.png`
- **Frequência:** sempre

### [P1] Fechar o app no meio do cadastro de motoboy apaga tudo
- **Onde:** Cadastro de motoboy (`/courier`, antes de enviar)
- **Passos:** 1. Escolher Moto e preencher CNH, placa, PIX, área e horário. 2. Enviar a foto da CNH. 3. Fechar e reabrir o app.
- **Esperado:** voltar com o que já foi preenchido, como ficou o cadastro da loja depois do R1-06.
- **Aconteceu:** tudo volta vazio, o veículo volta para Bicicleta e a foto some. Só o telefone fica. Girar a tela e ir para segundo plano não perdem nada.
- **Evidência:** `.qa/shots/kelvin/15-10-cnh-enviada.png` (antes) e `.qa/shots/kelvin/17-10-reaberto.png` (depois, vazio)
- **Frequência:** sempre

### [P2] Sem internet, a central continua "Online" sem aviso, e "Ficar offline" não responde
- **Onde:** Central do entregador, online e sem corrida
- **Passos:** 1. Ficar online. 2. Cortar a internet e esperar 15 s. 3. Tocar em "Ficar offline". 4. Voltar a internet.
- **Esperado:** um aviso de sem conexão, e o toque recusado com explicação.
- **Aconteceu:** nenhum aviso aparece, o selo continua "Online" e o toque fica sem resposta. Quando a internet volta, ele fica offline sozinho. O texto "Sem internet…" existe no código, mas não apareceu fora de uma corrida.
- **Evidência:** `.qa/shots/kelvin/38-25-sem-internet.png` e `.qa/shots/kelvin/39-25-sem-internet-toque.png`
- **Frequência:** sempre (web)

### [P2] Nenhum lugar explica quanto o motoboy ganha por corrida nem as taxas
- **Onde:** cadastro, central em análise, Ganhos e assistente
- **Passos:** 1. Ler o cadastro e a central. 2. Perguntar ao assistente: "Quanto eu ganho por corrida? O Pediu cobra taxa?"
- **Esperado:** uma explicação simples do valor por corrida e de taxa ou repasse.
- **Aconteceu:** nenhuma tela fala disso. O assistente responde só "Ainda não há ganho registrado hoje…".
- **Evidência:** `.qa/shots/kelvin/34-23-assistente-resposta.png`
- **Frequência:** sempre

### [P3] Campo da CNH diz "Somente números" mas aceita letras
- **Onde:** Cadastro de motoboy
- **Passos:** digitar `1234abc5678` no campo NÚMERO DA CNH.
- **Esperado:** recusar ou filtrar as letras e avisar.
- **Aconteceu:** o valor é aceito e não entra em "Faltam…". A placa também fica em minúsculas (`abc1d23`).
- **Evidência:** saída do passo-09 (`CNH valor: 1234abc5678`) e `.qa/shots/kelvin/13-09-preenchido.png`
- **Frequência:** sempre

### [P3] Escolher um arquivo que não é imagem dá erro de JavaScript e não diz nada (web)
- **Onde:** Cadastro de motoboy, "Foto da CNH"
- **Passos:** tocar em "Foto da CNH" e escolher um `.txt`.
- **Aconteceu:** erro não tratado do expo-image-picker ("Unsupported file type"). A pessoa não vê nenhuma mensagem. No Android o seletor já filtra só imagens.
- **Evidência:** `.qa/shots/kelvin/14-09-upload-txt.png` (painel de erro de desenvolvimento)
- **Frequência:** sempre (web)

### [P3] Textos: "Falta as fotos." e "Fique online" quando já está online
- **Onde:** Cadastro de motoboy e caixa de Ofertas da central
- **Aconteceu:** o certo seria "Faltam as fotos". Já online, a caixa vazia continua dizendo "Fique online, com a localização ligada…".
- **Evidência:** `.qa/shots/kelvin/15-10-cnh-enviada.png` e `.qa/shots/kelvin/32-22-online.png`
- **Frequência:** sempre

### [P3] "Minha conta" fica atrás da barra de abas até rolar
- **Onde:** aba Conta do motoboy
- **Aconteceu:** ao abrir a aba, o botão está sob o dock e o toque cai na barra. Rolando, ele aparece e funciona.
- **Evidência:** `.qa/shots/kelvin/26-19-minha-conta.png`
- **Frequência:** sempre (360×740)

### [P3] Polimento: entrada e análise
- O Perfil do visitante não convida a ser entregador (só se descobre em Criar conta).
- A central em análise não diz quanto tempo a aprovação costuma levar.
- O admin vê as 3 fotos sem legenda (qual é a CNH?) e não vê área nem horários.
- No assistente, os chips e o campo têm 40 dp e o "Fechar assistente" tem 44 dp. Na dica do tour, Pular e Próximo têm 44 dp.
- **Evidência:** `.qa/shots/kelvin/33-23-assistente.png` e `.qa/shots/admin12/04-15-admin-motoboys.png`

## Reverificação de correções
- R1-12 / R1-23 (mensagem de e-mail inválido): **confirmado**. "Confira o final do e-mail, depois do @ (ex.: @gmail.com)." e o botão continua tocável · `.qa/shots/kelvin/07-06-email-errado.png`
- R1-14 (voltar do formulário volta à escolha do papel): **confirmado** · `.qa/shots/kelvin/05-05-voltar-escolha.png`
- R1-42 / R1-01 (termos aceitos no cadastro, privacidade legível): **confirmado**. Sem marcar, aparece "Para continuar, marque que você leu e aceita…", e a política abre e volta sem perder os campos · `.qa/shots/kelvin/08-07-privacidade.png`
- R1-04 (excluir conta e sair no web): **confirmado** para o motoboy aprovado. Excluir abre um cartão explicativo e Sair aparece no Perfil · `.qa/shots/kelvin/30-21-excluir.png`. Ressalva: com o cadastro em análise, o Perfil não é alcançável (achado P1).
- R1-18 / R1-25 / R1-32 (rótulos e papéis): **confirmado**. playAudit sem no-role e sem content-label em 20 telas. O checkbox de termos tem `role=checkbox` com rótulo.
- R1-30 (etiqueta Online/Offline): **confirmado** no claro · `.qa/shots/kelvin/32-22-online.png`
- R1-31 (voltar com o assistente aberto): **confirmado**. O voltar fecha só o assistente e fica em `/courier`.
- R1-33 (letra grande na central): **confirmado**. O selo vai para baixo do nome, os valores quebram em linha e não há alvo pequeno · `.qa/shots/kelvin/35-24-letra-grande.png`
- R1-48 (aviso de sem internet): **voltou fora de corrida**. Sem aviso na central online (achado P2). Não testei durante uma corrida.
- R1-40 (primeira abertura lenta): **igual**. 13 s na primeira carga do bundle de desenvolvimento, as seguintes rápidas.

## Prontidão Google Play
- **Pré-lançamento:** 21 telas auditadas · alvos <48dp: 10 (8 reais, de 40 a 45 dp: chips do assistente, tour e links de Termos de 44 dp; o "Excluir minha conta" de 45 no tablet) · sem rótulo: 0 · contraste: 1 (falso: "Pular" branco sobre foto vermelha) · crashes: 0 no audit (1 erro JS ao enviar um .txt, só no web)
- **Core app quality:** voltar com problema (mortos na central em análise; o resto ok) · girar ok · segundo plano ok · fechar e reabrir com problema (cadastro de motoboy perdido) · permissões ok (localização pedida só em "Ficar online", com explicação e "Agora não")
- **Políticas:** excluir conta em Perfil → "Excluir minha conta" (inalcançável enquanto em análise) · privacidade no link do cadastro e em Perfil → Termos e privacidade · dados pedidos: nome, e-mail, telefone, senha, tipo de veículo, número da CNH, placa, chave PIX, área, dias e horários, foto da CNH, foto do veículo, selfie e localização (só online) · bens digitais: nenhum visto no fluxo do motoboy · denúncia de conteúdo: não se aplica ao motoboy (sem conteúdo de usuários na jornada)

## O que funcionou bem
- A aprovação do admin apareceu sozinha na central do motoboy em cerca de 3 s.
- A explicação antes da permissão de localização é clara e tem "Agora não".
- As mensagens de campo no cadastro dizem exatamente o que falta ("Faltam a placa e as fotos").
- Girar a tela e ir para segundo plano não perdem os dados; ler a política no meio do cadastro também não.
- Cada foto adicionada mostra "… adicionada" e uma miniatura.
- O admin aprova em um toque, com miniaturas e dados da CNH e da placa.

```json
{"persona":"12-motoboy-novo","completed":false,"rechecks":[{"id":"R1-12","result":"confirmado"},{"id":"R1-23","result":"confirmado"},{"id":"R1-14","result":"confirmado"},{"id":"R1-42","result":"confirmado"},{"id":"R1-01","result":"confirmado"},{"id":"R1-04","result":"confirmado"},{"id":"R1-18","result":"confirmado"},{"id":"R1-25","result":"confirmado"},{"id":"R1-32","result":"confirmado"},{"id":"R1-30","result":"confirmado"},{"id":"R1-31","result":"confirmado"},{"id":"R1-33","result":"confirmado"},{"id":"R1-48","result":"voltou"},{"id":"R1-40","result":"confirmado"}],"findings":[{"severity":"P1","title":"Cadastro em análise prende o motoboy: Voltar ao perfil e seta não fazem nada","screen":"central-em-analise","area":"fluxo"},{"severity":"P1","title":"Após aprovado não dá para editar veículo, área, horários nem PIX","screen":"conta-motoboy","area":"fluxo"},{"severity":"P1","title":"Fechar o app apaga o cadastro de motoboy em andamento","screen":"cadastro-motoboy","area":"dados"},{"severity":"P2","title":"Sem internet a central segue Online sem aviso e Ficar offline não responde","screen":"central-motoboy","area":"erro"},{"severity":"P2","title":"Nenhuma explicação de ganho por corrida ou taxas","screen":"cadastro/assistente","area":"texto"},{"severity":"P3","title":"CNH 'somente números' aceita letras; placa minúscula","screen":"cadastro-motoboy","area":"dados"},{"severity":"P3","title":"Arquivo não imagem gera erro JS sem mensagem (web)","screen":"cadastro-motoboy","area":"erro"},{"severity":"P3","title":"'Falta as fotos' e 'Fique online' quando já online","screen":"cadastro/central","area":"texto"},{"severity":"P3","title":"Minha conta escondido sob o dock até rolar","screen":"conta-motoboy","area":"layout"},{"severity":"P3","title":"Polimento: convite a entregador, prazo da análise, fotos sem legenda no admin, alvos de 40-44dp","screen":"varias","area":"acessibilidade"}],"play":{"screens":21,"touchTarget":10,"contentLabel":0,"contrast":1,"crash":0,"backOk":false,"rotateOk":true,"resumeOk":false,"deleteAccount":"Perfil > Excluir minha conta (inalcançável com cadastro em análise)","privacyPolicy":"Cadastro (link) e Perfil > Termos e privacidade","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","telefone","senha","tipo de veículo","número da CNH","placa","chave PIX","área de atuação","dias e horários","foto da CNH","foto do veículo","selfie","localização (só online)"]}}
```