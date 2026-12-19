# QA com agentes — resumo (rodada-2)

11 relatórios lidos.
Missões completas: 10/11.

| Sev. | Achado | Área | Tela | Visto por |
|---|---|---|---|---|
| P1 | Sacola não avisa item esgotado; fechamento bloqueia sem dizer qual item | fluxo | sacola / finalizar pedido | 05-cliente-mercado-busca |
| P1 | Categoria Mercado no Início vazia, mas a Busca mostra um mercado | dados | início | 05-cliente-mercado-busca |
| P1 | Endereço sem destinatário mostra 'Confira a senha e tente de novo' | texto | Meus endereços | 09-cliente-conta-privacidade |
| P1 | Esqueci a senha sem saída: suporte sem link e exige login | fluxo | Esqueci a senha / Suporte | 09-cliente-conta-privacidade |
| P1 | Recusar cancela o pedido na hora, sem confirmação nem desfazer | fluxo | pedidos | 11-lojista-operacao |
| P1 | Loja aberta/fechada só vale após Salvar configurações no fim da página | fluxo | ajustes | 11-lojista-operacao |
| P1 | Cadastro em análise prende o motoboy: Voltar ao perfil e seta não fazem nada | fluxo | central-em-analise | 12-motoboy-novo |
| P1 | Após aprovado não dá para editar veículo, área, horários nem PIX | fluxo | conta-motoboy | 12-motoboy-novo |
| P1 | Fechar o app apaga o cadastro de motoboy em andamento | dados | cadastro-motoboy | 12-motoboy-novo |
| P1 | Recusar loja e suspender motoboy sem confirmação nem motivo | fluxo | /admin/stores, /admin/couriers | 14-admin |
| P2 | Botões da tela do PIX encostados nas bordas | layout | pagamento PIX, order/success | 02-cliente-noturno-temas, 07-cliente-tablet-desktop |
| P2 | Busca sem internet não avisa | erro | busca, central-motoboy | 05-cliente-mercado-busca, 12-motoboy-novo |
| P2 | Ilustrações do onboarding ilegíveis no escuro e com cores do Clássico | tema | onboarding | 02-cliente-noturno-temas |
| P2 | Com fonte grande, Termos de uso vira uma letra por linha | layout | segurança e privacidade | 02-cliente-noturno-temas |
| P2 | Botões rosa com texto branco abaixo do contraste no escuro | acessibilidade | tour/busca/ajuda | 02-cliente-noturno-temas |
| P2 | Sugestões do assistente não fazem nada sem IA, nem o que o app já sabe | fluxo | assistente | 03-cliente-assistente |
| P2 | Sem internet o chat fica mudo, perde a 2ª mensagem e culpa o assistente | erro | assistente | 03-cliente-assistente |
| P2 | Texto 'Ele reage quando…' com contraste 2,11 no Estúdio (claro) | acessibilidade | aparência/estúdio | 03-cliente-assistente |
| P2 | Cupom aplicado some sem aviso ao sair do checkout ou recarregar | fluxo | checkout | 04-cliente-cupons |
| P2 | Cupom inválido some com a conferência e mostra 'Atualizar cotação'; botão vira Remover | texto | checkout | 04-cliente-cupons |
| P2 | Campo 'Até (R$)' do filtro de preço fica fora da tela | layout | busca/preço | 05-cliente-mercado-busca |
| P2 | Busca não acha palavra sem acento | fluxo | busca | 05-cliente-mercado-busca |
| P2 | Item de outra loja: bloqueia sem oferecer trocar a sacola | fluxo | produto | 05-cliente-mercado-busca |
| P2 | Opções escolhidas não são anunciadas como selecionadas | acessibilidade | produto/checkout/cadastro | 06-cliente-acessibilidade |
| P2 | Apresentação com fonte grande esconde o texto de cada página | layout | onboarding | 06-cliente-acessibilidade |
| P2 | Entregar em no topo da home não faz nada no web | fluxo | home | 06-cliente-acessibilidade |
| P2 | Adicionar endereço fica apagado sem dizer o que falta | fluxo | endereços | 06-cliente-acessibilidade |
| P2 | Textos cortados ou quebrados no meio com fonte grande | layout | home/pagamentos/endereços | 06-cliente-acessibilidade |
| P2 | Botões de gorjeta estreitos | acessibilidade | checkout | 06-cliente-acessibilidade |
| P2 | Dica da home: Pular sobre as bolinhas e Próximo com contraste baixo | acessibilidade | home | 06-cliente-acessibilidade |
| P2 | Folha do prato translúcida e com largura total em tablet/desktop | layout | início/folha do prato | 07-cliente-tablet-desktop |
| P2 | Desktop não permite trocar endereço pelo topo (só aviso de GPS com ícone de sucesso) | fluxo | início | 07-cliente-tablet-desktop |
| P2 | Offline no checkout fica em 'Criando pedido...' sem aviso de conexão (R1-16 voltou) | erro | checkout | 08-cliente-impaciente |
| P2 | Recarregar o checkout volta para PIX e zera a gorjeta sem avisar | fluxo | checkout | 08-cliente-impaciente |
| P2 | Confirmação de cancelar não diz qual pedido; lista muda de ordem | fluxo | meus pedidos | 08-cliente-impaciente |
| P2 | Exportação de dados em JSON cru e sem o telefone | play-policy | Termos e privacidade | 09-cliente-conta-privacidade |
| P2 | Telefone não pode ser visto nem editado em Dados pessoais | dados | Dados pessoais | 09-cliente-conta-privacidade |
| P2 | Salvar nome e trocar e-mail sem retorno (e-mail não enviado em silêncio) | fluxo | Dados pessoais | 09-cliente-conta-privacidade |
| P2 | Switches e checkbox sem estado para o TalkBack | acessibilidade | Pagamentos/Notificações/Criar conta | 09-cliente-conta-privacidade |
| P2 | Folhas Novo produto e Registrar venda claras e ilegíveis no modo escuro | tema | cardápio / registrar venda | 11-lojista-operacao |
| P2 | Estúdio de anúncios com cartões brancos e nome ilegível no escuro | tema | anúncios | 11-lojista-operacao |
| P2 | Total do fiado ilegível em Meus clientes | tema | clientes | 11-lojista-operacao |
| P2 | Aba Cardápio não edita preço; edição escondida em Minha conta | fluxo | cardápio | 11-lojista-operacao |
| P2 | Voltar com Novo produto aberto perde o rascunho e sai do Cardápio | fluxo | cardápio | 11-lojista-operacao |
| P2 | Pedidos sem aviso de sem internet | erro | pedidos | 11-lojista-operacao |
| P2 | Painel não indica loja fechada | fluxo | painel | 11-lojista-operacao |
| P2 | Cancelamento automático sem motivo para o lojista; PIX não pago aparece como cancelado | texto | pedidos | 11-lojista-operacao |
| P2 | Rótulo da aba ativa com contraste 1,8 | acessibilidade | menu inferior | 11-lojista-operacao |
| P2 | Nenhuma explicação de ganho por corrida ou taxas | texto | cadastro/assistente | 12-motoboy-novo |
| P2 | Salvar configurações de IA falha calado (400) com valor inválido ou vírgula | erro | /admin/intelligence | 14-admin |
| P2 | Auditoria não mostra a decisão nem quem fez; códigos em inglês | texto | /admin/audit | 14-admin |
| P2 | Pedidos sem detalhe; pagamentos sem valor e com CASH/CARD_DEBIT | dados | /admin/orders, /admin/payments | 14-admin |
| P2 | Lojista reprovado vê o tour 'Sua loja já está no mapa' | texto | lojista/início | 14-admin |
| P2 | Motoboys aprovados sem documentos enviados | dados | /admin/couriers | 14-admin |
| P2 | Chips de ação/filtro do admin com 30-34 px | acessibilidade | /admin/stores, orders, tips, support | 14-admin |
| P3 | Status Pedido recebido x Aguardando PIX | texto | acompanhar pedido | 02-cliente-noturno-temas, 07-cliente-tablet-desktop |
| P3 | Alvos de 44 a 45 dp | acessibilidade | várias, varias | 06-cliente-acessibilidade, 12-motoboy-novo |
| P3 | Estilo do mascote só muda o cachecol | tema | estúdio | 02-cliente-noturno-temas |
| P3 | Cartões claros no modo escuro (Estúdio e aviso da sacola) | tema | estúdio/loja | 02-cliente-noturno-temas |
| P3 | Textos e pequenos polimentos (mercado no checkout, Pizza sem resultado, ofertas ligadas, alvos pequenos) | texto | vários | 02-cliente-noturno-temas |
| P3 | Alvos <48dp no assistente (X 44, chips e campo 40) e na dica do Início | acessibilidade | assistente | 03-cliente-assistente |
| P3 | Microfone do assistente sem retorno nem explicação | fluxo | assistente | 03-cliente-assistente |
| P3 | Conversa se apaga ao fechar; assistente só no Início | fluxo | assistente | 03-cliente-assistente |
| P3 | Topo vermelho no onboarding com Oceano; cartões de paleta claros no escuro; termos Pendente | tema | apresentação/estúdio/privacidade | 03-cliente-assistente |
| P3 | Desconto não aparece no acompanhamento nem no painel do lojista | dados | acompanhar pedido | 04-cliente-cupons |
| P3 | Resgatar desabilitado sem dizer quantos pontos faltam | texto | clube | 04-cliente-cupons |
| P3 | Sem entrada para cupons/Clube no Perfil | fluxo | perfil | 04-cliente-cupons |
| P3 | Com letra grande, valores do checkout quebram em duas linhas | layout | checkout | 04-cliente-cupons |
| P3 | Botões −/+ do produto e Pular/Próximo do tour com 44 dp | acessibilidade | produto | 04-cliente-cupons |
| P3 | Copiar código falhou (incerto, navegador de teste) | erro | clube | 04-cliente-cupons |
| P3 | Pequenos problemas de texto e polimento na busca e no produto | texto | busca/produto | 05-cliente-mercado-busca |
| P3 | Áreas de toque de 44 a 46 dp; X da busca com 18 dp | acessibilidade | várias | 05-cliente-mercado-busca |
| P3 | Dados de exemplo da loja mercado sem itens de mercado | dados | loja mercado | 05-cliente-mercado-busca |
| P3 | Texto de mercado num pedido de lanche | texto | checkout | 06-cliente-acessibilidade |
| P3 | Polimento de layout com fonte grande | layout | várias | 06-cliente-acessibilidade |
| P3 | Itens do Perfil com nome falado sem pausa | acessibilidade | perfil | 06-cliente-acessibilidade |
| P3 | Prazo diferente entre home e loja | texto | loja | 06-cliente-acessibilidade |
| P3 | Reabrir o app no meio da apresentação volta para a página 1 | fluxo | onboarding | 06-cliente-acessibilidade |
| P3 | Larguras inconsistentes: abas em coluna estreita, outras telas esticadas; −/+ e pagamentos desalinhados | layout | login/loja/produto/checkout | 07-cliente-tablet-desktop |
| P3 | Enter não envia login no computador | fluxo | login | 07-cliente-tablet-desktop |
| P3 | Carrossel de pratos não rola com mouse e arraste vira clique | layout | início | 07-cliente-tablet-desktop |
| P3 | Cupom inválido desabilita Confirmar sem explicar perto; 'Atualizar cotação' é jargão | texto | checkout | 07-cliente-tablet-desktop |
| P3 | Polimento: vazio na apresentação, aviso cobre voltar, alvos 40-46px, contraste VENDA 4,02, sem pergunta de troco | acessibilidade | vários | 07-cliente-tablet-desktop |
| P3 | Cancelar offline sem retorno e executado depois sozinho | erro | meus pedidos | 08-cliente-impaciente |
| P3 | Acompanhar offline sem indicação de desatualizado | erro | acompanhar pedido | 08-cliente-impaciente |
| P3 | Opção do produto se perde após login | fluxo | produto | 08-cliente-impaciente |
| P3 | Botões de Meus pedidos com 40 dp e do tour/aviso com 44 dp | acessibilidade | meus pedidos | 08-cliente-impaciente |
| P3 | Checkout longo; sem tela de sucesso após toque triplo (incerto) | layout | checkout | 08-cliente-impaciente |
| P3 | Validações caladas (telefone, CEP, botão sem motivo, código de 7 dígitos) | texto | Cadastro/Endereços/Esqueci a senha | 09-cliente-conta-privacidade |
| P3 | Trocar senha aceita a mesma senha e não confirma a troca | fluxo | Trocar senha | 09-cliente-conta-privacidade |
| P3 | Ofertas e novidades ligado por padrão | play-policy | Notificações | 09-cliente-conta-privacidade |
| P3 | Dois caminhos de exclusão e nenhuma confirmação final | fluxo | Perfil/Privacidade | 09-cliente-conta-privacidade |
| P3 | Permite desligar todos os métodos de pagamento sem aviso | fluxo | Pagamentos | 09-cliente-conta-privacidade |
| P3 | Alvos de toque de 44-45 dp (tour, links de termos, Excluir minha conta) | acessibilidade | Tour/Cadastro/Perfil | 09-cliente-conta-privacidade |
| P3 | Vendas do painel demoram a incluir pedido entregue e não abrem relatório | dados | painel | 11-lojista-operacao |
| P3 | Tablet em coluna estreita, alvos <48dp e sem filtro de pedidos ativos | layout | pedidos / cardápio | 11-lojista-operacao |
| P3 | CNH 'somente números' aceita letras; placa minúscula | dados | cadastro-motoboy | 12-motoboy-novo |
| P3 | Arquivo não imagem gera erro JS sem mensagem (web) | erro | cadastro-motoboy | 12-motoboy-novo |
| P3 | 'Falta as fotos' e 'Fique online' quando já online | texto | cadastro/central | 12-motoboy-novo |
| P3 | Minha conta escondido sob o dock até rolar | layout | conta-motoboy | 12-motoboy-novo |
| P3 | Jargão e inglês em Gorjetas, Crédito e Acesso restrito | texto | /admin/tips, /admin/credit | 14-admin |
| P3 | Navegação do admin: painel escondido no Perfil, sem busca de usuários, Aprovar novamente em vermelho, sem uso de IA por loja | layout | /admin | 14-admin |

Contagem por severidade: P0 0 · P1 10 · P2 45 · P3 47

## Prontidão Google Play

- **Pré-lançamento** (257 telas auditadas): alvos < 48dp 213 · sem rótulo 3 · contraste 36 · crashes 0
- **Voltar do Android** com problema: 02-cliente-noturno-temas, 07-cliente-tablet-desktop, 11-lojista-operacao, 12-motoboy-novo
- **Girar a tela** perdeu estado: nenhuma
- **Segundo plano / reabrir** perdeu estado: 12-motoboy-novo
- **Excluir conta no app:** Perfil > Excluir minha conta; Segurança e privacidade > Exclusão assistida; Perfil › Excluir minha conta (com senha); Perfil > Excluir minha conta; Perfil → Excluir minha conta (pede senha); Perfil › Excluir minha conta (senha + confirmação); página /legal/delete-account; Ajustes → Minha conta → Excluir minha conta; Perfil > Excluir minha conta (inalcançável com cadastro em análise)
- **Política de privacidade no app:** Perfil > Termos e privacidade > Política de privacidade (LGPD); Perfil › Termos e privacidade › Política de privacidade (LGPD); Perfil > Termos e privacidade; Perfil > Termos e privacidade; cadastro; Perfil → Termos e privacidade → Política de privacidade (LGPD); Perfil > Termos e privacidade (/account/privacy); Perfil › Termos (visitante) e Perfil › Termos e privacidade (logada); Ajustes → Minha conta → Termos e privacidade; Cadastro (link) e Perfil > Termos e privacidade; Perfil → Termos e privacidade (/account/privacy)
- **Denunciar conteúdo de usuário:** **não encontrado por nenhuma persona**
- **Compras de bens digitais** (exigem Google Play Billing): nenhuma
- **Dados pedidos** (conferir com Segurança dos dados): e-mail, senha, nome, endereço completo com CEP, destinatário, localização (opcional), telefone, endereço, ponto no mapa, localização durante pedido, mensagens ao assistente, voz (microfone), chamados de suporte, endereço com CEP, endereço de entrega, telefone (política), endereço com ponto no mapa, localização durante pedido (política), forma de pagamento/troco, avaliações, troco (opcional), endereço com destinatário, CEP e coordenadas, preferências de pagamento, preferências de notificação, telefone/WhatsApp, CEP e endereço da loja, localização da loja no mapa, chave PIX, CNPJ, dados do responsável, fotos de produto, tipo de veículo, número da CNH, placa, área de atuação, dias e horários, foto da CNH, foto do veículo, selfie, localização (só online), texto livre do chamado de suporte, CNH e veículo do motoboy (visto pelo admin)

## Reverificação de correções (qa/agents/CORRECOES.md)

105 reverificações · 93 confirmadas · 12 voltaram
- **P-03 voltou** (visto por 02-cliente-noturno-temas)
- **R1-50 voltou** (visto por 02-cliente-noturno-temas)
- **R1-16 voltou** (visto por 03-cliente-assistente)
- **R1-49 voltou** (visto por 04-cliente-cupons)
- **R1-39 voltou** (visto por 04-cliente-cupons)
- **R1-18 voltou** (visto por 06-cliente-acessibilidade)
- **R1-38 voltou** (visto por 06-cliente-acessibilidade)
- **R1-39 voltou** (visto por 06-cliente-acessibilidade)
- **R1-38 voltou** (visto por 07-cliente-tablet-desktop)
- **R1-50 voltou** (visto por 07-cliente-tablet-desktop)
- **R1-16 voltou** (visto por 08-cliente-impaciente)
- **R1-48 voltou** (visto por 12-motoboy-novo)

Detalhes, passos e prints estão no relatório de cada persona nesta pasta.
