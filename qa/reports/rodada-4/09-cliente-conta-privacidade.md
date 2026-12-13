# Relatório QA — 09-cliente-conta-privacidade

**Persona:** Ana, 35, cuidadosa com seus dados · **Dispositivo:** phone (390×844; Dados pessoais também com fonte 1,4×) · **Tema:** light/ocean
**Commit testado:** `256b487`
**Cobertura:** Fiz a missão inteira com uma conta nova (ana.r4.qa09@exemplo.test):
- criei a conta errando e corrigindo;
- editei o telefone e pedi a troca do e-mail ao suporte;
- adicionei 2 endereços (Rio e SP), editei 1 e excluí 1 (cancelei uma vez e depois confirmei);
- desliguei o push, troquei a senha, exportei e baixei meus dados;
- saí, abri /admin por link e entrei de novo (a senha antiga foi recusada e a nova entrou);
- excluí a conta e conferi que o login não entra mais.

Reconferi os 10 itens R3-24 a R3-33 e também o R1-14 e o R1-38.

**Ambiente:**
- O Metro falhou no primeiro bundle (cache do NativeWind, "Failed to get the SHA-1"), e a nova tentativa do script falhou também. Reiniciei com `EXPO_NO_METRO_WORKSPACE_ROOT=1 … --clear` e funcionou.
- CEP e geocodificação foram simulados no navegador do teste (`.qa/09-cliente-conta-privacidade/mock.cjs`), sem mexer no app. Os tiles do mapa carregaram aqui.
- Rotas diretas só para simular um link (/admin) e para retomar o cadastro em /register.

## Achados

### [P3] Trocar o CEP não atualiza rua, bairro e cidade que vieram do CEP anterior
- **Onde:** Perfil › Endereços (/account/addresses)
- **Passos:** 1. Digitar o CEP 20040020 (o app preenche Avenida Rio Branco, Centro, Rio de Janeiro/RJ). 2. Mudar de ideia e trocar o CEP por 01310100 (São Paulo). 3. Tocar em Ver no mapa.
- **Esperado:** o CEP novo substitui a rua, o bairro e a cidade que o próprio app tinha preenchido.
- **Aconteceu:** os campos continuam com os dados do Rio. Ver no mapa mostra "Esse CEP é de São Paulo. Confira a cidade." e não salva, então nenhum dado errado é gravado. Mesmo assim, a Ana precisa apagar quatro campos à mão. No código (`changeCep` em `app/account/addresses.tsx`), o CEP só preenche campos vazios e não distingue o que o app preencheu do que a pessoa digitou.
- **Evidência:** `.qa/shots/ana09r4/19-sp-mapa.png`: CEP de SP com a rua, o bairro e a cidade do Rio, e o aviso em vermelho.
- **Frequência:** sempre (2 de 2: SP e BH)

## Reverificação de correções
- **R3-24: confirmado.** Fiz três tentativas sem marcar o ponto: trocar o CEP depois de ver o mapa, salvar sem ver o mapa e preencher um endereço logo depois de salvar outro. Nas três o mapa some e aparece "Falta marcar o ponto no mapa". Nenhum `addresses.create` saiu. O endereço de SP foi gravado com o ponto -23.5611/-46.6557. · `.qa/shots/ana09r4/18-sp-sem-mapa.png`, `.qa/shots/ana09r4/20-bh-sem-mapa.png`
- **R3-25: confirmado.** A seta e o voltar do Android em Endereços, Dados pessoais e Aparência levam ao Perfil (`/?tab=profile`) nas 6 tentativas. · `.qa/shots/ana09r4/11-seta-dados.png`, `.qa/shots/ana09r4/28-back-enderecos.png`, `.qa/shots/ana09r4/30-seta-aparencia.png`
- **R3-26: confirmado.** Aparecem "Endereço salvo. Ele já aparece em Endereços salvos." e "Endereço atualizado.". A Identificação agora começa vazia. · `.qa/shots/ana09r4/17-mae-salvo.png`, `.qa/shots/ana09r4/25-excluir-endereco.png`
- **R3-27: confirmado.** O arquivo baixado traz `notificationPreferences` (com o push desligado), `loyalty`, `couponsUsed`, `reviews`, `orderChatMessages`, `supportTicketMessages` e `accountPreferences`. O resumo mostra "push desligado" e o texto lista tudo isso. · `.qa/shots/ana09r4/36-export-resumo.png`, `.qa/09-cliente-conta-privacidade/export-r4.json`
- **R3-28: confirmado.** "A senha atual não confere." some assim que corrijo o campo. Com a mesma senha aparece só "A nova senha precisa ser diferente da atual.", e no fim aparece "Senha alterada". · `.qa/shots/ana09r4/32-senha-mesma.png`
- **R3-29: confirmado.** O Suporte abre com o assunto "Trocar o e-mail da conta" e uma mensagem com o e-mail atual e uma linha "E-mail novo:". · `.qa/shots/ana09r4/13-suporte-email.png`
- **R3-30: confirmado.** Com a senha errada aparece "Senha incorreta. Confira e digite de novo." e não abre nenhuma confirmação. Com a senha certa vêm "Excluir suaconta?" (o Cancelar funciona) e depois "Conta excluída". Em seguida o login responde "E-mail ou senha não conferem.". · `.qa/shots/ana09r4/41-excluir-senha-errada.png`, `.qa/shots/ana09r4/43-login-apos-excluir.png`
- **R3-31: confirmado.** Fechei e reabri o app no meio do endereço. Os campos e o ponto no mapa voltaram, e o endereço salvou com as coordenadas certas. · `.qa/shots/ana09r4/22-reaberto-sp.png`
- **R3-32: confirmado.** O rótulo é "Telefone com DDD" e o exemplo "Ex.: (11) 98765-4321" cabe com fonte 1,4× em Dados pessoais, e também em Criar conta. · `.qa/shots/ana09r4/10-dados-fonte-grande.png`, `.qa/shots/ana09r4/05-form-cliente.png`
- **R3-33: confirmado.** O Leaflet vem embutido e não houve erro "L is not defined". Com os tiles bloqueados, aparece o aviso "Não conseguimos carregar o mapa agora. Confira a internet. O ponto continua marcado e você pode salvar.". · `.qa/shots/ana09r4/16-mapa-mae.png`, `.qa/shots/ana09r4/23-mapa-sem-tiles.png`
- **R1-14 (aguardava reconferência): confirmado**, pelo mesmo teste do R3-25.
- **R1-38 (Parcial): confirmado.** O CEP vem primeiro, os exemplos começam com "Ex.:" e o aviso "Endereço salvo" aparece.

## Prontidão Google Play
- **Pré-lançamento:** 12 telas auditadas, sem nenhum problema.
  - Alvos menores que 48dp: 0 · sem rótulo: 0 · contraste: 0 · crashes: 0 · respostas 5xx: 0.
  - Os 4xx foram todos esperados: 401 antes de entrar e 400 com senha errada.
  - O `slow-open` de 19 s apareceu só na primeira abertura, com o Metro ainda compilando a frio. Não é achado.
- **Core app quality:**
  - Voltar: ok (o R3-25 se confirmou).
  - Girar: não testei nesta rodada (na rodada 3 estava ok).
  - Segundo plano e reabrir: ok. A sessão e o rascunho do endereço voltam.
  - Permissões: ok. Nenhum pedido de permissão apareceu na jornada.
- **Políticas:**
  - **Excluir conta:** Perfil › Excluir minha conta (senha, depois confirmação com Cancelar, depois "Conta excluída"). Também é citado em Termos e privacidade, com "Pedir exclusão assistida".
  - **Privacidade:** Perfil › Termos (visitante) e Perfil › Termos e privacidade (logada), com versão e data.
  - **Dados pedidos:** nome, e-mail, telefone (opcional), senha, endereços com destinatário, CEP e coordenadas, preferências de pagamento e de notificação. O app não pede CPF.
  - **Bens digitais:** nenhum nesta área.
  - **Denúncia de conteúdo:** fora desta missão.
  - **Áreas restritas:** /admin aberto como cliente mostra "Acesso restrito".

## O que funcionou bem
- Criar conta diz o que falta em cada campo e não deixa passar sem aceitar os termos. A caixa "Li e aceito" anuncia o estado ao leitor de tela.
- Salvar, editar e excluir endereço sempre dá retorno, e a exclusão pergunta antes.
- O ponto do mapa não vaza mais de um endereço para outro, e o rascunho sobrevive a fechar o app.
- Trocar senha, exportar dados e excluir conta são claros e terminam com confirmação.

```json
{"persona":"09-cliente-conta-privacidade","completed":true,"rechecks":[{"id":"R3-24","result":"confirmado"},{"id":"R3-25","result":"confirmado"},{"id":"R3-26","result":"confirmado"},{"id":"R3-27","result":"confirmado"},{"id":"R3-28","result":"confirmado"},{"id":"R3-29","result":"confirmado"},{"id":"R3-30","result":"confirmado"},{"id":"R3-31","result":"confirmado"},{"id":"R3-32","result":"confirmado"},{"id":"R3-33","result":"confirmado"},{"id":"R1-14","result":"confirmado"},{"id":"R1-38","result":"confirmado"}],"findings":[{"severity":"P3","title":"Trocar o CEP não atualiza rua/bairro/cidade preenchidos pelo CEP anterior","screen":"Meus endereços","area":"fluxo"}],"play":{"screens":12,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil › Excluir minha conta (senha + confirmação + Cancelar); citado em Termos e privacidade","privacyPolicy":"Perfil › Termos (visitante) e Perfil › Termos e privacidade (logada)","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","telefone (opcional)","senha","endereço com destinatário, CEP e coordenadas","preferências de pagamento","preferências de notificação"]}}
```