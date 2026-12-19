# Relatório QA — 14-admin

**Persona:** Equipe Pediu, operação e suporte · **Dispositivo:** desktop 1280×800 com toque (também conferi no celular 390 px e em paisagem) · **Tema:** light/classic · **Commit testado:** `256b487`

**Cobertura:**
- **Concluído:**
  - Login, com uma senha errada antes de acertar.
  - Perfil → Painel do Pediu.
  - **Estabelecimentos:**
    - Toquei por engano no filtro "Aprovadas" e voltei para "Em análise".
    - Recusei uma loja. Primeiro escrevi um motivo curto demais e recebi o erro; depois completei o motivo.
    - Aprovei a outra loja.
  - **Entregadores:** abri a foto da CNH em tela cheia e aprovei o cadastro com documentos.
  - **Sem internet:** abri Entregadores e Usuários, depois voltei a conexão.
  - **Código de nova senha:** na confirmação, toquei primeiro em "Voltar" e depois gerei o código.
  - **Inteligência:** mudei o preço do crédito para R$ 0,50 e voltei para R$ 1,00.
  - **Auditoria:** conferi os registros.
  - **Denúncias:** retirei uma avaliação e mantive a outra.
  - **Suporte:** o chamado foi aberto pelo cliente u3, no celular. Respondi, reabri o app no meio e marquei como resolvido. O cliente viu o chamado como "Resolvido".
  - Cliente abrindo um link do admin.
  - Girar a tela e voltar no celular.
- **Fora do escopo desta rodada:** Pedidos, Pagamentos, Gorjetas e Crédito. Passei pelos números deles no painel, mas não abri essas telas, porque esta rodada era de reconferência.
- **Preparação (contraparte):** os dados de exemplo não têm cadastros em análise nem denúncias. Por isso, pela API local (`localhost:3000`), criei:
  - 2 lojas: Padaria Nova R4 e Lanchonete Teste R4;
  - 2 motoboys: Joana, com fotos, e Pedro, sem documentos;
  - 2 denúncias de avaliação: uma feita pelo lojista 1 e outra pelo cliente 1.
- **Rota direta:** usei para reabrir o app já no `/admin` entre os passos, e para o cliente abrir `/admin/users`, simulando um link recebido.
- **Ambiente:** o Metro subiu com o erro "Failed to get the SHA-1 … web.css". Reiniciei com `--clear`, como o roteiro manda.
- **Limite do teste:** no navegador, a confirmação do código de senha e das denúncias usa a janela nativa do navegador (`window.confirm`). O teste respondeu a essa janela como a pessoa faria.

## Achados

Nenhum achado novo nesta rodada. O único problema em aberto é o resto do R2-102 (abaixo, em Reverificação), que já está rastreado.

## Reverificação de correções
- **R3-15: confirmado.**
  - O painel mostra "Estabelecimentos · 2 em análise · 7 lojas".
  - A lista mostra "2 lojas esperando análise" em vermelho, tem filtros Todas / Em análise (2) / Aprovadas / Recusadas e põe as lojas em análise primeiro.
  - Loja em análise mostra "Aberta" em cinza, com o aviso "Fora do app até ser aprovada".
  - Prints: `.qa/shots/14-admin/03-painel-topo.png`, `.qa/shots/14-admin/05-lojas-topo.png`
- **R3-16: confirmado.**
  - As miniaturas têm legenda (Foto da CNH, Foto do veículo, Selfie) e rótulo para o leitor de tela ("Foto da CNH de Joana Entregadora R4").
  - Tocar abre a foto em tela cheia, com título, abas e "Fechar foto" de 48 dp. O voltar fecha a foto e continua em Entregadores.
  - Prints: `.qa/shots/14-admin/12-cnh-tela-cheia.png`, `.qa/shots/14-admin/13-apos-fechar-foto.png`
- **R3-17: confirmado.**
  - Sem internet, Entregadores e Usuários mostram "Sem conexão" com "Tentar de novo".
  - Se a lista já estava carregada, ela continua na tela com o aviso "pode estar desatualizada".
  - A lista volta sozinha quando a internet volta.
  - Prints: `.qa/shots/14-admin/15-offline-entregadores.png`, `.qa/shots/14-admin/16-offline-usuarios.png`
- **R3-18: confirmado.**
  - Antes de gerar, a confirmação pergunta "Gerar código para …?" e orienta a responder só para o e-mail da conta. Ela tem "Voltar".
  - O código mostra o e-mail, "vale até 14:51" e "Mande só para …".
  - A Auditoria registra "Código de nova senha gerado para Cliente 4 (e-mail) · Por Admin Simulação".
  - Prints: `.qa/shots/14-admin/19-codigo-gerado.png`, `.qa/shots/14-admin/20-auditoria.png`
- **R3-19: confirmado.**
  - O cartão diz "Avaliação de Cliente 2 · Loja Simulada 1".
  - A confirmação pergunta "Retirar a avaliação de Cliente 2 sobre Loja Simulada 1?".
  - Os rótulos dos botões são diferentes em cada cartão.
  - O painel mostra "2 aguardando" e o topo diz "PAINEL DO PEDIU".
  - Prints: `.qa/shots/14-admin/22-denuncias.png`, `.qa/shots/14-admin/27-denuncias-todas.png`
- **R3-20: confirmado.** A loja recusada mostra "Motivo informado: …". Print: `.qa/shots/14-admin/09-recusadas-motivo.png`
- **R3-21: confirmado.**
  - A auditoria registra "Configuração de IA: preço do crédito de R$ 1,00 para R$ 0,50" e a volta.
  - Os nomes saem sem "Loja Loja".
  - Print: `.qa/shots/14-admin/21-auditoria-ia.png`
- **R3-22: confirmado.**
  - A primeira resposta da equipe passa o chamado para "Em atendimento".
  - A tela explica "Ao responder, o chamado passa para Em atendimento".
  - No lugar da bolinha vermelha aparece "Aberto abaixo".
  - Depois de "Resolvido", o cliente vê o chamado como "Resolvido".
  - Prints: `.qa/shots/14-admin/25-suporte-respondido.png`, `.qa/shots/cliente-u3-r4/05-cliente-resolvido.png`
- **R3-23: confirmado.**
  - O painel tem o botão Voltar (48 dp).
  - Os cartões de números e as listas ocupam a mesma largura (20 a 1260 px).
  - O volume de gorjetas aparece como "R$ 4,00".
  - Prints: `.qa/shots/14-admin/03-painel-topo.png`, `.qa/shots/14-admin/04-painel-baixo.png`
- **R2-102: parcial, sem mudança.**
  - O admin ainda cai na Home de cliente depois do login.
  - O rascunho da resposta do suporte some ao ir para segundo plano e reabrir o app.
  - Prints: `.qa/shots/14-admin/02-apos-login.png`, `.qa/shots/14-admin/24-suporte-apos-reabrir.png`

**Resumo:** 10 itens reconferidos · 9 confirmados · 1 parcial (R2-102) · 0 voltaram.

## Prontidão Google Play
- **Pré-lançamento:** 11 telas auditadas (incluindo a foto em tela cheia e Estabelecimentos no celular). Resultado: 0 alvos menores que 48 dp, 0 controles sem rótulo, 0 problemas de contraste, 0 crashes, 0 erros 5xx.
  - O único erro no console foi o 401 do `getMe` antes do login, que é esperado.
- **Core app quality:**
  - **Voltar:** ok. A foto fecha e a tela fica em Entregadores; Estabelecimentos volta para o Painel.
  - **Girar:** ok. Estabelecimentos em paisagem manteve a tela e o filtro.
  - **Segundo plano / reabrir:** volta na mesma tela, mas perde o rascunho do suporte (R2-102).
  - **Permissões:** nenhuma é pedida no admin.
- **Políticas:**
  - **Excluir conta:** não conferi nesta rodada. Na rodada 3 ficava em Perfil › Excluir minha conta.
  - **Privacidade:** Perfil › Termos e privacidade.
  - **Dados que o admin vê:** nome, e-mail, número da conta, CNH (número e foto), placa, foto do veículo, selfie, telefone do motoboy e mensagens de suporte.
  - **Bens digitais:** preço do crédito de IA dos lojistas, já rastreado no R1-03.
  - **Denúncia de conteúdo:** Admin › Denúncias, com retirar, manter e voltar a mostrar.

## O que funcionou bem
- O painel agora diz o que está esperando: lojas em análise, entregadores em análise e denúncias aguardando.
- Recusar pede motivo dentro do próprio cartão, avisa quando o motivo é curto, e o motivo aparece no cartão da loja e na auditoria.
- A conferência de documentos do motoboy ficou possível: as fotos têm legenda e abrem grandes.
- Sem internet, a tela não mente mais: diz "Sem conexão" e se recupera sozinha.
- O código de senha ficou seguro de operar: tem confirmação, mostra para quem é e até quando vale, e entra na auditoria.
- O suporte funciona de ponta a ponta com a situação certa: Aberto → Em atendimento → Resolvido, e o cliente vê o mesmo.
- O cliente que abre um link do admin vê só "Acesso restrito".

```json
{"persona":"14-admin","completed":true,"rechecks":[{"id":"R3-15","result":"confirmado"},{"id":"R3-16","result":"confirmado"},{"id":"R3-17","result":"confirmado"},{"id":"R3-18","result":"confirmado"},{"id":"R3-19","result":"confirmado"},{"id":"R3-20","result":"confirmado"},{"id":"R3-21","result":"confirmado"},{"id":"R3-22","result":"confirmado"},{"id":"R3-23","result":"confirmado"},{"id":"R2-102","result":"parcial"}],"findings":[],"play":{"screens":11,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":false,"deleteAccount":"Perfil › Excluir minha conta (rodada 3; não reconferido)","privacyPolicy":"Perfil › Termos e privacidade","digitalPurchases":["créditos de IA do lojista (configuração no admin; já rastreado em R1-03)"],"ugcReport":"Admin › Denúncias","dataCollected":["nome","e-mail","telefone","CNH (número e foto)","placa","foto do veículo","selfie","mensagens de suporte"]}}
```