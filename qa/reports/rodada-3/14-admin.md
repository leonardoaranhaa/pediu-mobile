# Relatório QA — 14-admin

**Persona:** Equipe Pediu, operação e suporte · **Dispositivo:** desktop 1280×800, com toque (também conferi no celular 390 px e em paisagem) · **Tema:** light/classic
**Cobertura:**
- **Concluído:**
  - Entrei como admin. Errei a senha uma vez e corrigi.
  - Abri o painel pelo Perfil e passei por todas as telas do /admin: usuários, entregadores, estabelecimentos, pedidos (com detalhe), gorjetas, pagamentos, crédito/fiado, suporte, denúncias, auditoria e inteligência.
  - **Aprovei e recusei cadastros novos:** aprovei uma loja e recusei outra com motivo. Aprovei um motoboy com documentos, tentei aprovar um sem documentos e recusei esse com motivo. Suspendi um motoboy e aprovei de novo.
  - Gerei código de nova senha. Retirei uma avaliação denunciada e mantive outra.
  - Respondi e resolvi um chamado aberto por um cliente na janela dele (u3), e o cliente viu o chamado como Resolvido.
  - Cliente e lojista tentaram abrir links do admin, pelo app e direto na API: os dois foram bloqueados.
  - Testei sem internet, recarregar, voltar e girar.
- **Preparação (contraparte):** os dados de exemplo não têm cadastros em análise nem denúncias. Por isso criei, pela API local (`localhost:3000`, como a outra ponta faria no app):
  - 2 lojas novas (Padaria Nova QA, Lanchonete Teste QA);
  - 2 motoboys (Joana, com documentos; Pedro, sem documentos);
  - 1 avaliação denunciada pelo lojista e 1 pelo cliente.
  - O chamado de suporte foi aberto pela tela do cliente.
- **Rota direta:** usei só para o cliente e o lojista abrirem links `/admin/...`, simulando um link recebido.
- **Ambiente:** em um momento a API recusou conexão (`ERR_CONNECTION_REFUSED`) e voltou sozinha em segundos. `qa-stack.sh status` mostrou api/web up. Rodaram outras personas ao mesmo tempo (ex.: conta "Ana Ribeiro Souza", da 09, aparece em Usuários).

## Achados

### [P2] Lojas esperando aprovação ficam escondidas: sem contador no painel e no fim da lista
- **Onde:** /admin (painel) e /admin/stores
- **Passos:** 1. Duas lojas novas se cadastram. 2. Admin abre o Painel do Pediu. 3. Toca em Estabelecimentos.
- **Esperado:** o painel mostrar "2 em análise", como faz em Entregadores. A lista mostrar as lojas em análise primeiro, ou ter um filtro "Em análise".
- **Aconteceu:**
  - O cartão diz só "7 lojas · 0 Flash".
  - As duas lojas "Em análise" aparecem depois de todas as aprovadas. Precisei rolar a lista inteira.
  - A lista não tem filtro nem paginação. Com dezenas de lojas, um cadastro novo pode ficar dias sem ser visto.
  - Loja em análise e loja recusada também aparecem com o chip verde "Aberta", o que confunde.
- **Evidência:**
  - `.qa/shots/14-admin/10-painel-baixo.png`: cartão Estabelecimentos sem contagem de lojas em análise.
  - `.qa/shots/14-admin/12-lojas-pendentes.png`: lojas #6 e #7 "Em análise" só no fim da lista, com "Aberta" em verde.
- **Frequência:** sempre

### [P2] Fotos dos documentos do motoboy não abrem e não dizem qual é qual
- **Onde:** /admin/couriers
- **Passos:** 1. Entregadores. 2. Cadastro "Joana Entregadora", que enviou CNH, foto do veículo e selfie. 3. Tocar numa foto.
- **Esperado:** abrir a foto em tamanho grande, com o nome do documento, porque a própria tela pede para conferir a CNH, o veículo e a foto antes de aprovar.
- **Aconteceu:**
  - São três miniaturas de 72 px, sem legenda nem texto para leitor de tela.
  - Tocar nelas não faz nada.
  - Não dá para ler o número nem o rosto da CNH. A aprovação fica "no escuro".
- **Evidência:** `.qa/shots/14-admin/20-entregadores.png` (três quadrados de 72 px sob a Joana) e `.qa/shots/14-admin/24-foto-doc.png` (nada abriu depois do toque).
- **Frequência:** sempre

### [P2] Sem conexão (ou com a API fora), as listas do admin dizem que não há nada
- **Onde:** /admin/couriers, /admin/users (o mesmo padrão aparece nas outras listas)
- **Passos:** 1. Painel aberto. 2. Perder a internet. 3. Tocar em Entregadores e depois em Usuários.
- **Esperado:** aviso "Sem conexão / não foi possível carregar" com "Tentar de novo".
- **Aconteceu:**
  - Entregadores mostra "Nenhum cadastro encontrado".
  - Usuários mostra "Nenhum usuário ainda — Quando houver cadastros, eles aparecem aqui".
  - Quem opera acha que não tem nada para aprovar.
  - O mesmo aconteceu uma vez de verdade, quando a API recusou a conexão por alguns segundos.
  - Quando a internet volta, a lista se recupera sozinha.
  - Entregadores não trata erro de carregamento em nenhum caso. Usuários, Lojas e Pedidos têm mensagem de erro, mas sem internet a consulta fica pausada e cai no estado vazio.
- **Evidência:** `.qa/shots/14-admin/56-offline-entregadores.png`, `.qa/shots/14-admin/57-offline-usuarios.png`, `.qa/shots/14-admin/18-entregadores.png` (vez em que a API caiu).
- **Frequência:** sempre (sem internet); uma vez (API fora)

### [P2] Código de nova senha não fica na auditoria e a tela não pede para conferir quem pediu
- **Onde:** /admin/users → "Código de nova senha"; /admin/audit
- **Passos:** 1. Usuários. 2. Digitar o e-mail de um cliente. 3. Gerar código. 4. Abrir Auditoria.
- **Esperado:**
  - Gerar um código que dá acesso à conta de outra pessoa ficar na Auditoria, com quem gerou e para qual conta.
  - A tela orientar a mandar o código só para o e-mail da própria conta.
- **Aconteceu:**
  - O código de 8 dígitos aparece na hora, sem confirmação, sem dizer para quem é nem até que horas vale.
  - A Auditoria registra lojas, motoboys, chamados e IA, mas não o código. O servidor guarda quem criou, mas isso não aparece em lugar nenhum.
  - Com o "Esqueci a senha" agora levando ao suporte por e-mail (R2-04), alguém pode se passar pelo dono da conta e pedir o código. É incerto se o processo do suporte já cobre isso fora do app.
- **Evidência:** `.qa/shots/14-admin/36-codigo-gerado.png` (código "29732490" solto, sem legenda) e `.qa/shots/14-admin/44-admin-audit.png` (nenhuma linha de código de senha).
- **Frequência:** sempre

### [P3] Denúncias: nome cortado no aviso e no leitor de tela; painel sem contagem
- **Onde:** /admin/reports
- **Aconteceu:**
  - O cartão diz "Avaliação de Cliente 1" e "Avaliação de Cliente 5".
  - A confirmação pergunta "Retirar a avaliação de Cliente?".
  - Os rótulos dos botões são "Retirar avaliação de Cliente" nos dois cartões, então o leitor de tela não distingue um do outro.
  - O cartão Denúncias do painel não mostra quantas estão aguardando: as outras áreas mostram.
  - O cabeçalho diz "OPERAÇÃO" e as outras telas dizem "PAINEL DO PEDIU".
  - Retirar e manter funcionam: a avaliação retirada some da página da loja.
- **Evidência:** `.qa/shots/14-admin/52-denuncias-lista.png`, `.qa/shots/14-admin/55-denuncias-todas.png`
- **Frequência:** sempre

### [P3] Estabelecimentos não mostra o motivo da recusa (Entregadores mostra)
- **Onde:** /admin/stores
- **Aconteceu:**
  - Depois de recusar a Lanchonete com motivo, o cartão mostra só "Recusada" e "Aprovar novamente".
  - Em Entregadores, o cartão mostra "Motivo informado: …".
  - Para lembrar o motivo, é preciso abrir a Auditoria.
- **Evidência:** `.qa/shots/14-admin/16-apos-recusar.png` vs `.qa/shots/14-admin/27-pedro-recusado.png`
- **Frequência:** sempre

### [P3] Auditoria: "Loja Loja Simulada 5" e mudança de IA sem dizer o que mudou
- **Onde:** /admin/audit
- **Aconteceu:**
  - O nome da loja sai duplicado quando ela já se chama "Loja …".
  - Mudei o preço do crédito de R$ 1,00 para R$ 0,50 e voltei. A auditoria registra só "Configuração de IA #1 alterada", sem o valor antigo nem o novo.
- **Evidência:** `.qa/shots/14-admin/44-admin-audit.png`
- **Frequência:** sempre

### [P3] Suporte: responder não muda a situação e a bolinha vermelha continua depois de resolvido
- **Onde:** /admin/support
- **Aconteceu:**
  - Depois de enviar a resposta, o chamado continua "Aberto". Tive de tocar em "Resolvido".
  - O ponto vermelho ao lado do chamado continua igual depois de resolvido. Não está claro o que ele indica (incerto).
- **Evidência:** `.qa/shots/14-admin/32-suporte-resolvido.png`
- **Frequência:** sempre

### [P3] Polimentos do painel
- **No desktop:**
  - O índice do painel não tem botão voltar (fica um espaço vazio à esquerda do título).
  - Os cartões de números terminam cerca de 40 px antes da borda direita das outras listas.
- **Em toda tela:** o cartão "Volume de gorjetas" diz "R$ 5", e a tela de gorjetas diz "R$ 5,00".
- **Usuários:** o código gerado não diz para qual e-mail é nem até que horas vale ("vale 30 minutos" fica só no texto acima).
- **Evidência:** `.qa/shots/14-admin/09-painel.png`, `.qa/shots/14-admin/42-admin-tips.png`
- **Frequência:** sempre

## Reverificação de correções
- R2-04: confirmado (lado do admin): gerar código responde "Não encontramos uma conta com esse e-mail" para e-mail inexistente e mostra o código para e-mail válido · `.qa/shots/14-admin/35-codigo-inexistente.png`, `.qa/shots/14-admin/36-codigo-gerado.png`
- R2-10: confirmado. Recusar loja, recusar motoboy e suspender motoboy pedem confirmação dentro do cartão, com "Cancelar" e motivo obrigatório ("pelo menos 5 letras"). O lojista recusado lê o motivo no app · `.qa/shots/14-admin/14-recusar-sem-motivo.png`, `.qa/shots/14-admin/28-motoboy3-suspenso.png`, `.qa/shots/lojista-recusado-r3/01-lojista-recusado.png`
- R2-50: confirmado. Os campos vêm com o valor salvo. "-5" mostra o erro no campo, "0,50" salva com "Salvo. A nova configuração já vale." e o limite "abc" mostra erro. Os valores voltam iguais depois de reabrir · `.qa/shots/14-admin/48-ia-negativo.png`, `.qa/shots/14-admin/49-ia-050.png`, `.qa/shots/14-admin/50-ia-limite-abc.png`
- R2-51: confirmado. Em português, com a decisão, o nome da loja ou do motoboy, "Por Admin Simulação", o motivo e do mais novo para o mais antigo · `.qa/shots/14-admin/44-admin-audit.png`
- R2-52: confirmado. O pedido #4 abre com itens, observação, loja, cliente, endereço, entregador e pagamento; 84 + 18 + 21 + 3 = R$ 126,00. Pagamentos mostram valor, forma em português e o total de R$ 252,00, que bate com a soma · `.qa/shots/14-admin/38-pedido-4.png`, `.qa/shots/14-admin/40-pagamentos.png`
- R2-53: confirmado. O lojista recusado vê só o aviso com o motivo, sem o tour "Sua loja já está no mapa" · `.qa/shots/lojista-recusado-r3/01-lojista-recusado.png`
- R2-54: confirmado. Aprovar sem documentos abre a confirmação "Aprovar … sem documentos? Falta: …". Pela API, sem a confirmação, o servidor responde 412 "ainda não enviou todos os documentos". A aprovação confirmada fica na auditoria como "aprovado sem documentos" · `.qa/shots/14-admin/20-entregadores.png`, `.qa/shots/14-admin/44-admin-audit.png`
- R2-55: confirmado. Todos os chips de ação e filtro medem 48 dp de altura em lojas, entregadores, pedidos, gorjetas, suporte e denúncias. A auditoria do Play não acusou alvo pequeno · `.qa/shots/14-admin/11-lojas.png`, `.qa/shots/14-admin/42-admin-tips.png`
- R2-101: confirmado. Gorjetas, Crédito, Suporte e Acesso restrito sem jargão nem inglês, com nomes no lugar de números ("Cliente 4", "para Motoboy 3") · `.qa/shots/14-admin/42-admin-tips.png`, `.qa/shots/14-admin/43-admin-credit.png`, `.qa/shots/cliente-u3-r3/05-cliente-admin-link.png`
- R2-102: parcial, sem mudança desde a rodada 2.
  - **Confirmado:** Perfil abre o painel, busca de usuários (nome, e-mail, número, e "Nada com 'Joanna'" para busca errada), "Aprovar novamente" em verde, bloco "Uso de IA por loja (30 dias)".
  - **Continua faltando:** o admin ainda cai na Home de cliente ao entrar, e o rascunho da resposta do suporte some ao fechar e reabrir o app.
  - **Evidência:** `.qa/shots/14-admin/05-apos-login.png`, `.qa/shots/14-admin/31-suporte-apos-reabrir.png`, `.qa/shots/14-admin/16-apos-recusar.png`
- R2-103: confirmado (lado do admin). Admin › Denúncias lista as denúncias do lojista e do cliente com o motivo. Retirar e manter pedem confirmação. A avaliação retirada some da página pública da loja e o filtro "Todas" mostra "Avaliação retirada / Voltar a mostrar" · `.qa/shots/14-admin/52-denuncias-lista.png`, `.qa/shots/14-admin/55-denuncias-todas.png`

**Resumo:** 11 itens reconferidos · 10 confirmados · 1 parcial (R2-102) · 0 voltaram.

## Prontidão Google Play
- **Pré-lançamento:** 18 telas auditadas, contando o painel no celular · alvos <48dp: 0 · sem rótulo: 0 · sem papel: 0 · contraste: 0 · crashes: 0 · 5xx: 0.
  - O único "erro" foi a abertura lenta da primeira carga (21 s, bundle de desenvolvimento).
- **Core app quality:**
  - **Voltar:** ok. Tela → painel → Perfil.
  - **Girar:** ok. Estabelecimentos em paisagem no celular manteve a tela.
  - **Segundo plano/reabrir:** ok nas telas. Reabrir mantém a rota e os valores salvos, mas o rascunho da resposta do suporte se perde (R2-102).
  - **Permissões:** nenhuma pedida no admin.
  - **Problema:** sem conexão, as listas aparecem como vazias (achado P2).
- **Políticas:**
  - **Excluir conta:** Perfil › "Excluir minha conta" (aparece também para o admin).
  - **Privacidade:** Perfil › Termos e privacidade.
  - **Dados que o admin vê:** nome, e-mail e número da conta; endereço de entrega no pedido; CNH (número e foto), placa, foto do veículo, selfie e telefone do motoboy; mensagens de suporte.
  - **Bens digitais:** a tela de Inteligência configura o preço do "crédito" de IA dos lojistas (PIX dos créditos: "falta configurar"). Já rastreado no R1-03; nada novo vendido pelo admin.
  - **Denúncia de conteúdo:** Admin › Denúncias (retirar, manter, voltar a mostrar).

## O que funcionou bem
- Recusar e suspender agora pedem confirmação e motivo dentro do próprio cartão, com "Cancelar". O motivo chega ao lojista.
- Aprovar motoboy sem documentos avisa o que falta e fica marcado na auditoria. O servidor também barra.
- A auditoria virou uma ferramenta de verdade: quem, o quê, sobre quem e por quê.
- Os números batem: itens + entrega = total do pedido; soma dos pagamentos = "R$ 252,00 pagos".
- O suporte funciona de ponta a ponta: o cliente abre, o admin responde e resolve, o cliente vê "Resolvido" e o contador do painel volta a 0.
- Cliente e lojista não entram no admin, nem pelo link (tela "Acesso restrito") nem pela API (FORBIDDEN).
- Inteligência aceita vírgula, explica o erro no campo e confirma "Salvo".

```json
{"persona":"14-admin","completed":true,"rechecks":[{"id":"R2-04","result":"confirmado"},{"id":"R2-10","result":"confirmado"},{"id":"R2-50","result":"confirmado"},{"id":"R2-51","result":"confirmado"},{"id":"R2-52","result":"confirmado"},{"id":"R2-53","result":"confirmado"},{"id":"R2-54","result":"confirmado"},{"id":"R2-55","result":"confirmado"},{"id":"R2-101","result":"confirmado"},{"id":"R2-102","result":"parcial"},{"id":"R2-103","result":"confirmado"}],"findings":[{"severity":"P2","title":"Lojas em análise sem contador no painel e no fim da lista, sem filtro","screen":"/admin/stores","area":"fluxo"},{"severity":"P2","title":"Fotos dos documentos do motoboy não abrem nem têm legenda","screen":"/admin/couriers","area":"fluxo"},{"severity":"P2","title":"Sem conexão/API fora, listas do admin dizem que não há cadastros","screen":"/admin/couriers, /admin/users","area":"erro"},{"severity":"P2","title":"Código de nova senha fora da auditoria e sem orientação de conferir identidade","screen":"/admin/users","area":"segurança"},{"severity":"P3","title":"Denúncias: nome cortado no aviso e no rótulo; painel sem contagem","screen":"/admin/reports","area":"acessibilidade"},{"severity":"P3","title":"Estabelecimentos não mostra o motivo da recusa","screen":"/admin/stores","area":"dados"},{"severity":"P3","title":"Auditoria: 'Loja Loja…' e mudança de IA sem valores","screen":"/admin/audit","area":"texto"},{"severity":"P3","title":"Suporte: responder não muda a situação; bolinha vermelha após resolvido","screen":"/admin/support","area":"fluxo"},{"severity":"P3","title":"Polimentos do painel (sem voltar, cartões desalinhados, R$ 5 vs R$ 5,00)","screen":"/admin","area":"layout"}],"play":{"screens":18,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil › Excluir minha conta","privacyPolicy":"Perfil › Termos e privacidade","digitalPurchases":["créditos de IA do lojista (configuração no admin; já rastreado em R1-03)"],"ugcReport":"Admin › Denúncias","dataCollected":["nome","e-mail","endereço de entrega","telefone","CNH (número e foto)","placa","foto do veículo","selfie","mensagens de suporte"]}}
```
