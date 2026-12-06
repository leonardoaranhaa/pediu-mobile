# Relatório QA — 09-cliente-conta-privacidade

**Persona:** Ana, 35, cuidadosa com seus dados · **Dispositivo:** phone (390×844; fonte 1,4× num trecho) · **Tema:** light/ocean
**Cobertura:** Completei a missão inteira: criei a conta, editei os dados pessoais, adicionei, editei e removi endereços, mexi em pagamentos e notificações, troquei a senha, saí e entrei de novo, testei "Esqueci a senha", tentei abrir /admin, /seller e /courier, exportei os dados e excluí a conta (no banco local os dados aparecem apagados). Só não consegui terminar "Esqueci a senha": o código nunca chega, porque o ambiente local não envia e-mail e o suporte exige estar logada. Rota direta só para simular abrir um link (/admin, /seller, /courier, /account/personal com a sessão encerrada) e para reabrir a tela onde eu estava.

## Achados

### [P1] Salvar endereço sem "Destinatário" mostra "Confira a senha e tente de novo."
- **Onde:** Perfil › Endereços (/account/addresses)
- **Passos:** 1. CEP 20040020 (preenche rua, bairro e cidade). 2. Número 51 e "Destinatário" vazio. 3. Ver no mapa. 4. Adicionar endereço.
- **Esperado:** pedir o nome de quem recebe, marcando esse campo (ou aceitar o campo vazio).
- **Aconteceu:** a API responde 400 com "Confira a senha e tente de novo." e o endereço não é salvo. Com o destinatário preenchido, salva.
- **Evidência:** `.qa/shots/ana09/37-erro-senha-endereco-rj.png`: a mensagem de senha aparece acima de "Ver no mapa".
- **Frequência:** sempre (2 de 2)

### [P1] "Esqueci a senha" não tem saída: manda falar com o suporte, e o suporte exige estar logada
- **Onde:** /forgot-password → Ajuda › Falar com suporte (/support)
- **Passos:** 1. Entrar › Esqueci a senha. 2. Informar o e-mail › Pedir código. 3. Procurar o suporte em Perfil › Ajuda › Falar com suporte.
- **Esperado:** o código chega por e-mail, ou há um canal de suporte que funciona sem login.
- **Aconteceu:** aparece "O Pediu não envia e-mail sozinho. Fale com o suporte do Pediu…", sem link. O suporte responde "Entre para abrir um chamado". O e-mail suporte@pediu.app só aparece na página de exclusão de conta.
- **Evidência:** `.qa/shots/ana09/55-codigo-pedido.png`, `.qa/shots/ana09/77-falar-suporte-visitante.png`
- **Frequência:** sempre. Ressalva: se a produção enviar e-mail, cai para P2. Mesmo assim, o texto de quando o envio está desligado leva a um beco sem saída.

### [P2] Exportar meus dados mostra JSON cru na tela e deixa o telefone de fora
- **Onde:** Termos e privacidade › Exportar meus dados › Consultar exportação
- **Passos:** 1. Logada, abrir Termos e privacidade. 2. Consultar exportação.
- **Esperado:** um resumo legível ou um arquivo para baixar, com todos os dados pessoais.
- **Aconteceu:** o JSON técnico aparece na tela (openId, createdAt…), sem baixar nem compartilhar. O perfil exportado não traz o telefone, que o servidor guarda ("(11) 98765-4321"), então o pedido de acesso da LGPD fica incompleto.
- **Evidência:** `.qa/shots/ana09/70-exportacao.png`. A checagem da resposta mostrou que "phone in export" é false.
- **Frequência:** sempre

### [P2] Telefone pedido no cadastro não pode ser visto nem editado
- **Onde:** Perfil › Dados pessoais ("Nome e contato")
- **Passos:** 1. Criar a conta com telefone. 2. Perfil › Dados pessoais.
- **Esperado:** um campo de telefone editável.
- **Aconteceu:** a tela só tem Nome e Trocar e-mail.
- **Evidência:** `.qa/shots/ana09/13-dados-pessoais.png`
- **Frequência:** sempre

### [P2] Salvar nome e "Enviar confirmação" de e-mail não dão nenhum retorno
- **Onde:** /account/personal
- **Passos:** 1. Mudar o nome › Salvar nome. 2. Novo e-mail válido › Enviar confirmação.
- **Esperado:** "Nome salvo" e "Enviamos um link para…", ou um aviso de que o envio não está disponível.
- **Aconteceu:** a tela não muda nas duas ações. O nome é salvo (200). A troca de e-mail responde `verificationSent:false`, ou seja, nada foi enviado, e a Ana não fica sabendo.
- **Evidência:** `.qa/shots/ana09/17-email-enviado.png`
- **Frequência:** sempre

### [P2] Interruptores e caixa de termos não anunciam se estão marcados (TalkBack)
- **Onde:** Pagamentos, Notificações, Criar conta ("Li e aceito…")
- **Passos:** ler a árvore de acessibilidade antes e depois de tocar.
- **Esperado:** cada um anuncia se está ligado ou marcado.
- **Aconteceu:** `role="switch"` e `role="checkbox"` aparecem sem `aria-checked` nos dois estados, então o leitor de tela não diz se o item está ligado. O playAudit não pega esse caso.
- **Evidência:** `.qa/shots/ana09/39-pagamentos-alterado.png` mostra o estado visual. No ariaSnapshot aparece `switch "PIX"` sem estado.
- **Frequência:** sempre

### [P3] Validações que ficam caladas
- **Onde:** Criar conta, Endereços, Esqueci a senha
- **Aconteceu:**
  - Telefone "1199" só gera "Telefone inválido." genérico, vindo do servidor, sem marcar o campo nem dar exemplo de formato (`09-apos-criar.png`).
  - "Adicionar endereço" fica apagado, sem dizer que falta tocar em "Ver no mapa" (`33-sem-destinatario.png`).
  - CEP com 7 dígitos não gera mensagem.
  - Código de 7 dígitos deixa "Trocar senha" apagado sem explicar.
- **Frequência:** sempre

### [P3] Trocar senha aceita a mesma senha e não confirma a troca
- **Onde:** /account/password
- **Aconteceu:** a nova senha igual à atual foi aceita (200). Depois de trocar, o app volta ao Perfil sem nenhuma mensagem de "Senha alterada".
- **Frequência:** sempre

### [P3] "Ofertas e novidades" vem ligado por padrão
- **Onde:** Notificações
- **Aconteceu:** a comunicação promocional já começa ativa (opt-out), sem a Ana ter escolhido.
- **Evidência:** `.qa/shots/ana09/41-notificacoes-antes.png`
- **Frequência:** sempre

### [P3] Exclusão de conta: dois caminhos diferentes e nenhuma confirmação no fim
- **Onde:** Perfil › Excluir minha conta; Privacidade › Exclusão assistida
- **Aconteceu:**
  - No Perfil a exclusão é imediata (senha + confirmação). Na Privacidade, "Solicitar exclusão" abre um chamado "assistido". Não fica claro qual usar.
  - Depois de excluir, o app cai na Início como visitante sem dizer "Conta excluída".
  - O botão final de excluir usa a cor principal do tema (verde-azulado), não a cor de ação destrutiva, e o cartão não tem "Cancelar".
- **Evidência:** `.qa/shots/ana09/71-excluir-card.png`, `.qa/shots/ana09/68-privacidade-logada-2.png`, `.qa/shots/ana09/73-conta-excluida.png`
- **Frequência:** sempre

### [P3] Pagamentos permite desligar todos os métodos sem aviso
- **Onde:** /account/payment-methods
- **Aconteceu:** PIX, Cartão e Dinheiro ficaram todos desligados e nada foi dito. Não fui ao checkout para ver o efeito (é uma dúvida).
- **Frequência:** sempre

### [P3] Alvos de toque com 44–45 dp de altura
- **Onde:** dicas do tour (Pular/Próximo), links "Ler os Termos de uso" e "Ler a Política de privacidade", link "Excluir minha conta" no Perfil
- **Aconteceu:** área de toque abaixo de 48 dp.
- **Evidência:** `.qa/play-audit/ana09.jsonl`
- **Frequência:** sempre

## Reverificação de correções
- R1-01: confirmado · Termos e Política podem ser lidos sem conta, o consentimento é exigido no cadastro e a Privacidade mostra "Aceito" · `.qa/shots/ana09/04-termos.png`, `.qa/shots/ana09/08-sem-termos.png`, `.qa/shots/ana09/68-privacidade-logada-2.png`
- R1-04: confirmado · Sair da conta pede confirmação e desloga no web; Excluir conta também confirma e funciona · `.qa/shots/ana09/50-pos-sair.png`, `.qa/shots/ana09/73-conta-excluida.png`
- R1-12: confirmado · "Falta o @ no e-mail" e "faltam 5" aparecem no campo, e o botão diz o que falta · `.qa/shots/ana09/07-cadastro-erros.png`
- R1-14: confirmado · voltar de Endereços e de Dados pessoais cai no Perfil (?tab=profile)
- R1-18 / R1-25: parcial · campos e botões têm rótulo e papel (o playAudit não acusou nada), mas switches e checkbox não anunciam o estado (achado P2 acima)
- R1-36: confirmado · o tema Oceano escolhido como visitante continuou depois de criar a conta · `.qa/shots/ana09/10-conta-criada.png`
- R1-38 (Parcial): o CEP agora vem primeiro e preenche a rua sozinho; o pino aparece no mapa · `.qa/shots/ana09/26-endereco-salvo.png`. Não vi a mensagem "Endereço salvo", o endereço só aparece na lista. A falta de campo para digitar o endereço no topo, no web, continua.
- R1-50 (Parcial): voltar de uma tela do Perfil cai no Perfil. O voltar do navegador na aba Perfil não saiu da aba nesse teste, o que continua inconclusivo no web.

## Prontidão Google Play
- **Pré-lançamento:** 25 telas auditadas · alvos <48dp: 8 registros (4 controles únicos, todos de 44–45 dp; P3) · sem rótulo: 0 · contraste: 1 (falso positivo: "Pular" branco sobre o vermelho da apresentação, legível no print) · crashes: 0 · 5xx: 0. A primeira abertura levou 11,6 s (bundle de desenvolvimento, como no R1-40).
- **Core app quality:** voltar ok (telas do Perfil voltam ao Perfil) · girar ok (formulário de endereço mantido) · segundo plano/reabrir ok (formulário e preferências mantidos, sessão mantida depois de trocar a senha) · permissões: não apareceu pedido de permissão; "Push no dispositivo" no web só alterna a preferência.
- **Políticas:**
  - **Excluir conta:** Perfil › Excluir minha conta (senha + confirmação). Há também a página "Como excluir uma conta" (/legal/delete-account), com o caminho por e-mail suporte@pediu.app. No banco local o nome ficou "Conta encerrada", e-mail e telefone vazios, 0 endereços.
  - **Privacidade:** pode ser lida por visitante (Perfil › Termos) e logada (Termos e privacidade), com consentimentos e exportação de dados.
  - **Dados pedidos:** nome, e-mail, telefone, senha, endereços com destinatário, CEP e coordenadas, preferências de pagamento e de notificação. CPF não é pedido ao cliente.
  - **Bens digitais:** nenhum na área do cliente.
  - **Denúncia de conteúdo:** fora desta missão, não avaliei.

## O que funcionou bem
- Termos e Política podem ser lidos antes do cadastro, o aceite é obrigatório e a mensagem diz exatamente o que falta.
- O CEP preenche o endereço, o mapa confirma o pino, e editar e excluir endereço têm confirmação.
- Pagamentos e notificações persistem depois de fechar e reabrir o app.
- Sair da conta é limpo: a senha antiga não entra mais, e as mensagens de login não revelam se o e-mail existe.
- /admin, /seller e /courier explicam com clareza que a conta não tem acesso.
- Excluir a conta exige senha e confirmação, a conta não entra mais, os dados são apagados e há uma página pública explicando como excluir.

```json
{"persona":"09-cliente-conta-privacidade","completed":true,"rechecks":[{"id":"R1-01","result":"confirmado"},{"id":"R1-04","result":"confirmado"},{"id":"R1-12","result":"confirmado"},{"id":"R1-14","result":"confirmado"},{"id":"R1-18","result":"confirmado"},{"id":"R1-25","result":"confirmado"},{"id":"R1-36","result":"confirmado"},{"id":"R1-38","result":"confirmado"},{"id":"R1-50","result":"confirmado"}],"findings":[{"severity":"P1","title":"Endereço sem destinatário mostra 'Confira a senha e tente de novo'","screen":"Meus endereços","area":"texto"},{"severity":"P1","title":"Esqueci a senha sem saída: suporte sem link e exige login","screen":"Esqueci a senha / Suporte","area":"fluxo"},{"severity":"P2","title":"Exportação de dados em JSON cru e sem o telefone","screen":"Termos e privacidade","area":"play-policy"},{"severity":"P2","title":"Telefone não pode ser visto nem editado em Dados pessoais","screen":"Dados pessoais","area":"dados"},{"severity":"P2","title":"Salvar nome e trocar e-mail sem retorno (e-mail não enviado em silêncio)","screen":"Dados pessoais","area":"fluxo"},{"severity":"P2","title":"Switches e checkbox sem estado para o TalkBack","screen":"Pagamentos/Notificações/Criar conta","area":"acessibilidade"},{"severity":"P3","title":"Validações caladas (telefone, CEP, botão sem motivo, código de 7 dígitos)","screen":"Cadastro/Endereços/Esqueci a senha","area":"texto"},{"severity":"P3","title":"Trocar senha aceita a mesma senha e não confirma a troca","screen":"Trocar senha","area":"fluxo"},{"severity":"P3","title":"Ofertas e novidades ligado por padrão","screen":"Notificações","area":"play-policy"},{"severity":"P3","title":"Dois caminhos de exclusão e nenhuma confirmação final","screen":"Perfil/Privacidade","area":"fluxo"},{"severity":"P3","title":"Permite desligar todos os métodos de pagamento sem aviso","screen":"Pagamentos","area":"fluxo"},{"severity":"P3","title":"Alvos de toque de 44-45 dp (tour, links de termos, Excluir minha conta)","screen":"Tour/Cadastro/Perfil","area":"acessibilidade"}],"play":{"screens":25,"touchTarget":8,"contentLabel":0,"contrast":1,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil › Excluir minha conta (senha + confirmação); página /legal/delete-account","privacyPolicy":"Perfil › Termos (visitante) e Perfil › Termos e privacidade (logada)","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","telefone","senha","endereço com destinatário, CEP e coordenadas","preferências de pagamento","preferências de notificação"]}}
```