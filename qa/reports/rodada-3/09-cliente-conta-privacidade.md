# Relatório QA — 09-cliente-conta-privacidade

**Persona:** Ana, 35, cuidadosa com seus dados · **Dispositivo:** phone (390×844; um trecho com fonte 1,4×) · **Tema:** light/ocean
**Cobertura:** Fiz a missão inteira com uma conta nova (ana.r3.qa09@exemplo.test): criei a conta errando e corrigindo, editei nome e telefone (inclusive removendo), adicionei 4 endereços, editei 1 e removi 2, mexi em pagamentos e notificações, troquei a senha (conferindo que outro aparelho foi desconectado), saí e entrei de novo, testei Esqueci a senha, tentei /admin, /seller e /courier, exportei e baixei meus dados e excluí a conta. Também criei e excluí uma segunda conta descartável (ana.r3b.qa09) para testar girar, segundo plano, reabrir e fonte grande. Não toquei nas contas semeadas.
**Limitação do ambiente:** o sandbox bloqueia BrasilAPI, ViaCEP, Nominatim e unpkg (Leaflet). Para chegar a salvar endereços, simulei essas respostas no navegador do teste (`page.route`, em `.qa/09-cliente-conta-privacidade/mock.cjs`), sem mexer no app. Por isso o mapa aparece cinza nos prints e o console mostra `L is not defined`. Rota direta só para simular abrir um link (/admin, /seller, /courier, /admin/users, /account/personal sem sessão, /forgot-password).

## Achados

### [P1] Endereço novo é salvo com o ponto no mapa do endereço anterior
- **Onde:** Perfil › Endereços (/account/addresses)
- **Passos:** 1. Adicionar um endereço completo, tocar em Ver no mapa e depois em Adicionar endereço (ex.: "Mãe", CEP 20040020, Rio). 2. Sem sair da tela, preencher outro endereço em outra cidade (ex.: "Academia", CEP 01310100, Av. Paulista 900, São Paulo). 3. Tocar em Adicionar endereço **sem** tocar em Ver no mapa.
- **Esperado:** pedir "Falta marcar o ponto no mapa", como acontece no primeiro endereço, ou recalcular o ponto pelo CEP novo.
- **Aconteceu:** salva sem reclamar. A requisição `addresses.create` da Academia (São Paulo) vai com `latitude -22.9043, longitude -43.1771`, que é o ponto do endereço do Rio. Depois de salvar o mapa continua com o ponto antigo e a dica "Falta só marcar o ponto no mapa" não aparece. No código, `resetForm()` limpa os campos mas não o `pin`, e trocar o CEP também não limpa. "Cancelar edição" tem o mesmo problema. A entrega, a taxa e o caminho do motoboy usam esse ponto.
- **Evidência:** `.qa/shots/ana09r3/30-quarto-sem-mapa.png` (formulário aceito sem pedir o mapa) e a saída de `passo-19.cjs`, com os dois `addresses.create` mostrando o mesmo par de coordenadas.
- **Frequência:** sempre (2 de 2: depois de criar e depois de editar)

### [P2] Voltar de Endereços, Dados pessoais ou Aparência cai no Início, não no Perfil (R1-14 voltou)
- **Onde:** Perfil › Endereços / Dados pessoais / Aparência
- **Passos:** 1. Abrir o app e tocar em Perfil (URL `/?tab=profile`). 2. Tocar em Endereços. 3. Tocar na seta do topo, ou usar o voltar do Android.
- **Esperado:** voltar para o Perfil.
- **Aconteceu:** abre o Início (`/`, aba Início marcada), e a Ana precisa tocar em Perfil de novo a cada tela.
- **Evidência:** `.qa/shots/ana09r3/55-seta-enderecos.png` (Início depois da seta de Endereços), `.qa/shots/ana09r3/56-back-dados.png`
- **Frequência:** sempre (seta e voltar, nas 3 telas, em 5 tentativas)

### [P2] "Endereço salvo" e "Endereço atualizado" nunca aparecem: o formulário só esvazia
- **Onde:** Perfil › Endereços
- **Passos:** 1. Preencher um endereço › Ver no mapa › Adicionar endereço. 2. Ou editar um endereço › Salvar endereço.
- **Esperado:** a confirmação no lugar, prevista na correção ("Endereço salvo. Ele já aparece em Endereços salvos.").
- **Aconteceu:** nenhuma mensagem. O texto não está na página (`innerText` sem "Endereço salvo" nem "Endereço atualizado"). A lista fica abaixo da dobra, então parece que nada foi salvo. Causa provável: o formulário vazio volta com Identificação = "Casa", então `hasFormChanges` fica verdadeiro e o aviso fica escondido.
- **Evidência:** `.qa/shots/ana09r3/26-endereco-salvo.png` (formulário vazio, sem aviso), `.qa/shots/ana09r3/32-apos-editar.png`
- **Frequência:** sempre (3 de 3 ao salvar, 1 de 1 ao editar)

### [P2] "Exportar meus dados" promete "um arquivo com tudo", mas deixa dados de fora
- **Onde:** Termos e privacidade › Exportar meus dados › Baixar arquivo (JSON)
- **Passos:** 1. Desligar "Push no dispositivo" em Notificações. 2. Ver meus dados › Baixar arquivo (JSON).
- **Esperado:** o arquivo traz tudo o que o Pediu guarda sobre a pessoa (direito de acesso da LGPD).
- **Aconteceu:** o arquivo traz perfil (com telefone), endereços, pedidos, avisos, consentimentos, chamados, pagamentos e cadastro de entregador. **Não traz** as preferências de notificação, que o servidor guarda (o meu "push desligado" não aparece). Pelo código da exportação (`server/db.ts`), também ficam de fora pontos e histórico do Clube (`loyaltyAccounts`/`loyaltyLedger`), cupons usados, avaliações de pedido, mensagens do chat do pedido, mensagens dentro dos chamados e as preferências da conta. Como a conta era nova e não tinha pedidos, só conferi no arquivo a falta das preferências de notificação. O resto vem da leitura do código.
- **Evidência:** `.qa/09-cliente-conta-privacidade/export-pediu-meus-dados-2026-12-12.json` e `.qa/shots/ana09r3/48-export-topo-resumo.png`
- **Frequência:** sempre

### [P3] Trocar senha mostra o erro anterior depois de corrigido
- **Onde:** Perfil › Trocar senha
- **Passos:** 1. Senha atual errada › Salvar ("A senha atual não confere."). 2. Corrigir a senha atual e pôr nova = atual.
- **Aconteceu:** aparecem juntos "A nova senha precisa ser diferente da atual." e o antigo "A senha atual não confere.", que já não vale.
- **Evidência:** `.qa/shots/ana09r3/41-mesma-senha.png`
- **Frequência:** sempre

### [P3] "Pedir a troca ao suporte" (e-mail) abre o chamado em branco
- **Onde:** Dados pessoais › E-mail › Pedir a troca ao suporte
- **Aconteceu:** abre /support com Assunto e Mensagem vazios, e a Ana precisa explicar do zero que quer trocar o e-mail.
- **Evidência:** `.qa/shots/ana09r3/17-suporte-email.png`
- **Frequência:** sempre

### [P3] Excluir conta pede "Excluir sua conta?" antes de conferir a senha
- **Onde:** Perfil › Excluir minha conta
- **Aconteceu:** com a senha errada, a Ana confirma a exclusão e só então vê "A senha atual não confere.". O texto também fala em "senha atual", palavra de troca de senha.
- **Evidência:** `.qa/shots/ana09r3/65-excluir-senha-errada-aceita.png`
- **Frequência:** sempre

### [P3] Reabrir o app perde o endereço que estava sendo digitado
- **Onde:** Endereços (segunda conta)
- **Aconteceu:** girar e ir para o segundo plano mantêm tudo. Fechar e reabrir volta na tela de Endereços, mas com o formulário vazio e sem aviso.
- **Evidência:** `.qa/shots/ana09r3b/02-endereco-reaberto.png`
- **Frequência:** sempre (1 de 1)

### [P3] Com fonte grande, o exemplo do telefone fica cortado
- **Onde:** Dados pessoais, fonte 1,4×
- **Aconteceu:** o exemplo do campo aparece como "Com DDD, ex.: (11) 98765-", cortado.
- **Evidência:** `.qa/shots/ana09r3b/03-dados-fonte-grande.png`
- **Frequência:** sempre

### [P3] (incerto, ambiente) O mapa depende do unpkg e, sem ele, fica cinza com erro de JavaScript
- **Onde:** Endereços
- **Aconteceu:** sem o Leaflet do unpkg (bloqueado aqui), o mapa fica cinza sem mensagem e a página registra `pageerror: L is not defined`. No celular de verdade, com internet ruim, é provável que aconteça a mesma coisa. Se o pacote do app empacotar o Leaflet, isso some.
- **Evidência:** `.qa/shots/ana09r3/24-mapa.png`
- **Frequência:** sempre neste ambiente

## Reverificação de correções
- R2-03: confirmado · sem destinatário aparece "Informe o nome de quem recebe." no campo e "Confira os campos marcados acima." · `.qa/shots/ana09r3/24-mapa.png`, `.qa/shots/ana09r3/25-sem-destinatario.png`
- R2-04: confirmado · Esqueci a senha mostra "Escrever para o suporte" e o e-mail suporte@pediu.app sem login. O código errado tem mensagem clara. A abertura do app de e-mail (mailto) não dá para conferir no navegador sem tela · `.qa/shots/ana09r3-esqueci/01-esqueci.png`, `.qa/shots/ana09r3-esqueci/03-codigo-errado.png`
- R2-36 (exportação de dados): confirmado · resumo legível com telefone, e "Baixar arquivo (JSON)" baixou `pediu-meus-dados-2026-12-12.json` com o telefone. A falta de outros dados virou o achado P2 acima · `.qa/shots/ana09r3/48-export-topo-resumo.png`
- R2-37: confirmado · o telefone aparece, é editado, validado e removido ("Remover telefone", "Telefone removido.") · `.qa/shots/ana09r3/14-tel-salvo.png`, `.qa/shots/ana09r3/16-tel-removido.png`
- R2-38: confirmado · "Nome salvo." e "Telefone salvo.", e o e-mail explica que a troca é pelo suporte · `.qa/shots/ana09r3/14-tel-salvo.png`
- R2-39: confirmado na área do cliente · a caixa "Li e aceito" vai de aria-checked false para true. Os interruptores de Pagamentos (PIX/Cartão/Dinheiro) e de Notificações (4) mudam aria-checked a cada toque e mantêm o estado depois de recarregar · `.qa/shots/ana09r3/35-pagamentos.png`, `.qa/shots/ana09r3/38-notificacoes.png`
- R2-89: confirmado · telefone ("faltam 4 números (ex.: …)"), CEP ("O CEP tem 8 números (falta 1)"), código ("falta 1") e o botão de Criar conta explicam o que falta · `.qa/shots/ana09r3/07-form-erros.png`, `.qa/shots/ana09r3/19-cep-7.png`
- R2-90: confirmado · a mesma senha é recusada e a troca termina em "Senha alterada". O outro aparelho foi desconectado (a API responde 401) · `.qa/shots/ana09r3/42-senha-alterada.png`, `.qa/shots/ana09r3-outro/01-outro-aparelho-apos-troca.png`
- R2-91: confirmado · "Ofertas e novidades" começa desligado · `.qa/shots/ana09r3/38-notificacoes.png`
- R2-92: confirmado · um botão só (Perfil, e o mesmo citado na Privacidade), vermelho (rgb 200,30,30), com Cancelar, confirmação e o aviso final "Conta excluída". Depois a senha não entra mais · `.qa/shots/ana09r3/62-excluir-card-inteiro.png`, `.qa/shots/ana09r3/67-login-apos-excluir.png`
- R2-93: confirmado · a última forma de pagamento não desliga e aparece "Deixe pelo menos uma forma de pagamento ligada para conseguir pedir." · `.qa/shots/ana09r3/37-ultimo-pagamento.png`
- R2-94: confirmado · links dos termos com 132×48 e 180×48, Sair e Excluir com 48 dp. O playAudit não acusou alvo pequeno em nenhuma das 20 telas
- R1-01: confirmado · termos e privacidade podem ser lidos, o aceite é obrigatório ("Para continuar, marque…") e a Privacidade mostra "Aceito v1.0" · `.qa/shots/ana09r3/08-sem-aceite.png`, `.qa/shots/ana09r3/44-privacidade.png`
- R1-04: confirmado · Sair pede confirmação e desconecta no web. /account/personal sem sessão pede "Entre para editar seus dados" · `.qa/shots/ana09r3/50-apos-sair.png`, `.qa/shots/ana09r3/52-link-dados-deslogada.png`
- R1-12: confirmado · as mensagens por campo aparecem · `.qa/shots/ana09r3/07-form-erros.png`
- R1-14: **voltou**: a seta e o voltar de Endereços, Dados pessoais e Aparência caem no Início (achado P2 acima) · `.qa/shots/ana09r3/55-seta-enderecos.png`
- R1-36: confirmado · o tema Oceano continuou depois de criar a conta · `.qa/shots/ana09r3/09-apos-criar.png`
- R1-38 (Parcial): parcial · o CEP preenche rua, bairro e cidade (com o serviço simulado), mas o aviso "Endereço salvo" não aparece (achado P2 acima)

## Prontidão Google Play
- **Pré-lançamento:** 20 telas auditadas · alvos <48dp: 0 · sem rótulo: 0 · contraste: 1 (falso positivo: "Pular" branco sobre o topo azul da apresentação, legível no print) · crashes: 1 (`L is not defined`, vem do Leaflet bloqueado no ambiente; veja o P3 incerto) · 5xx: 0. Os únicos 4xx foram os esperados (senha errada, rota admin com 403).
- **Core app quality:** voltar com problema (telas do Perfil voltam ao Início, R1-14) · girar ok (formulário de endereço mantido) · segundo plano ok · reabrir parcial (sessão e tela mantidas, formulário de endereço perdido) · permissões ok (nenhum pedido de permissão apareceu nesta jornada)
- **Políticas:**
  - **Excluir conta:** Perfil › Excluir minha conta (senha, confirmação, Cancelar, "Conta excluída"), também indicado em Termos e privacidade, com "Pedir exclusão assistida" e a página "Como excluir sua conta".
  - **Privacidade:** Perfil › Termos (visitante) e Perfil › Termos e privacidade (logada), com versões e data.
  - **Dados pedidos:** nome, e-mail, telefone (opcional), senha, endereços com destinatário, CEP e coordenadas, preferências de pagamento e de notificação. CPF não é pedido.
  - **Bens digitais:** nenhum nesta área.
  - **Denúncia de conteúdo:** fora desta missão.
  - **Admin/lojista/motoboy como cliente:** /admin e /admin/users mostram "Acesso restrito". /seller e /courier dizem que a conta não é desse papel. A API admin responde 403.

## O que funcionou bem
- Criar conta guia campo a campo, com exemplo de formato, e não deixa passar sem aceitar os termos.
- Dados pessoais confirma cada ação e o telefone pode ser editado ou removido.
- Pagamentos e Notificações guardam a escolha e anunciam o estado ao leitor de tela.
- Trocar senha derruba as outras sessões, como o texto promete, e confirma no fim.
- A exclusão é clara, reversível até o último toque e definitiva depois.
- A exportação ficou legível e baixa um arquivo.

```json
{"persona":"09-cliente-conta-privacidade","completed":true,"rechecks":[{"id":"R2-03","result":"confirmado"},{"id":"R2-04","result":"confirmado"},{"id":"R2-36","result":"confirmado"},{"id":"R2-37","result":"confirmado"},{"id":"R2-38","result":"confirmado"},{"id":"R2-39","result":"confirmado"},{"id":"R2-89","result":"confirmado"},{"id":"R2-90","result":"confirmado"},{"id":"R2-91","result":"confirmado"},{"id":"R2-92","result":"confirmado"},{"id":"R2-93","result":"confirmado"},{"id":"R2-94","result":"confirmado"},{"id":"R1-01","result":"confirmado"},{"id":"R1-04","result":"confirmado"},{"id":"R1-12","result":"confirmado"},{"id":"R1-14","result":"voltou"},{"id":"R1-36","result":"confirmado"},{"id":"R1-38","result":"parcial"}],"findings":[{"severity":"P1","title":"Endereço novo é salvo com o ponto no mapa do endereço anterior","screen":"Meus endereços","area":"dados"},{"severity":"P2","title":"Voltar de Endereços/Dados pessoais/Aparência cai no Início (R1-14 voltou)","screen":"Perfil","area":"fluxo"},{"severity":"P2","title":"'Endereço salvo'/'Endereço atualizado' nunca aparecem","screen":"Meus endereços","area":"fluxo"},{"severity":"P2","title":"Exportação omite preferências de notificação, Clube, cupons, avaliações, chat e mensagens de chamados","screen":"Termos e privacidade","area":"play-policy"},{"severity":"P3","title":"Trocar senha mantém erro anterior após corrigir","screen":"Trocar senha","area":"texto"},{"severity":"P3","title":"Pedir troca de e-mail abre chamado em branco","screen":"Dados pessoais","area":"fluxo"},{"severity":"P3","title":"Excluir conta confirma antes de checar a senha","screen":"Perfil","area":"fluxo"},{"severity":"P3","title":"Reabrir o app perde o endereço em digitação","screen":"Meus endereços","area":"fluxo"},{"severity":"P3","title":"Fonte grande corta o exemplo do telefone","screen":"Dados pessoais","area":"layout"},{"severity":"P3","title":"Mapa depende do unpkg; sem ele fica cinza com erro de JS (incerto)","screen":"Meus endereços","area":"erro"}],"play":{"screens":20,"touchTarget":0,"contentLabel":0,"contrast":1,"crash":1,"backOk":false,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil › Excluir minha conta (senha + confirmação + Cancelar); citado em Termos e privacidade; /legal/delete-account","privacyPolicy":"Perfil › Termos (visitante) e Perfil › Termos e privacidade (logada)","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","telefone (opcional)","senha","endereço com destinatário, CEP e coordenadas","preferências de pagamento","preferências de notificação"]}}
```
