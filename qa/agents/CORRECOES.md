# Correções dos achados de QA

Rastreador de cada achado dos agentes de QA: situação, commit da correção e observações.
Atualizado a cada correção juntada ao branch. Os agentes reverificam os itens **Corrigido** da sua área (veja o RUNBOOK) e avisam se algo voltou.

Situação: **Corrigido** (no branch, com commit) · **Parcial** · **Voltou (R2)** (estava corrigido e a rodada 2 viu o problema de novo) · **Em andamento (onda 2)** (agente trabalhando) · **Pendente**.

Rodada 2: 33 corrigidos, 0 parciais, 0 voltaram, 0 em andamento, 70 pendentes, de 103. Rodada 1: 46 corrigidos, 0 parciais, 6 voltaram, 0 em andamento, 0 pendentes, de 52. Piloto: 12 corrigidos, 0 parciais, 1 voltaram, 0 em andamento, 0 pendentes, de 13.

## Rodada 2 (11 personas: 02–09, 11, 12, 14, sobre a versão corrigida)

Relatórios completos em `qa/reports/rodada-2/` (um por persona + `SUMMARY.md`). Frentes de correção: A lojista · B motoboy · C conta · D checkout/busca · E tema · F acessibilidade · G assistente/offline · H tablet/desktop · I política Play · J admin.

| ID | Sev. | Achado | Visto por | Situação | Correção | Observação |
|---|---|---|---|---|---|---|
| R2-01 | P1 | Sacola não avisa item esgotado; fechamento bloqueia sem dizer qual item (sacola / finalizar pedido) | 05 | Corrigido | 576595c, 12495a6 | A sacola marca o item esgotado e trava o Continuar dizendo qual é; o fechamento lista o item com "Tirar da sacola". |
| R2-02 | P1 | Categoria Mercado no Início vazia, mas a Busca mostra um mercado (início) | 05 | Pendente | | Frente D checkout/busca |
| R2-03 | P1 | Endereço sem destinatário mostra 'Confira a senha e tente de novo' (Meus endereços) | 09 | Corrigido | a552918, 754727a | O erro de validação nomeia o campo e o formulário marca "Informe o nome de quem recebe." |
| R2-04 | P1 | Esqueci a senha sem saída: suporte sem link e exige login (Esqueci a senha / Suporte) | 09 | Corrigido | a552918, 95d76dc | Esqueci a senha e o suporte sem login oferecem o e-mail do suporte, que manda o código gerado pelo admin. |
| R2-05 | P1 | Recusar cancela o pedido na hora, sem confirmação nem desfazer (pedidos) | 11 | Corrigido | 9997a16, ec1562a | "Recusar" abre uma folha que pede o motivo e confirmação; o cliente recebe o motivo no aviso e no pedido. |
| R2-06 | P1 | Loja aberta/fechada só vale após Salvar configurações no fim da página (ajustes) | 11 | Corrigido | ec1562a | O interruptor salva no toque, com aviso "Loja fechada/aberta"; não depende mais de "Salvar configurações". |
| R2-07 | P1 | Cadastro em análise prende o motoboy: Voltar ao perfil e seta não fazem nada (central-em-analise) | 12 | Corrigido | 1b3e647 | A seta e "Voltar ao perfil" abrem o Perfil mesmo sem histórico, e a tela em análise ganhou "Sair da conta". |
| R2-08 | P1 | Após aprovado não dá para editar veículo, área, horários nem PIX (conta-motoboy) | 12 | Corrigido | 79359f4, 1b3e647, 28dd6b7 | Conta tem "Editar dados de entrega": PIX, área, horários e telefone salvam na hora; trocar veículo ou placa pede foto nova, avisa antes e volta para análise (offline até aprovar). |
| R2-09 | P1 | Fechar o app apaga o cadastro de motoboy em andamento (cadastro-motoboy) | 12 | Corrigido | 1b3e647 | O cadastro guarda um rascunho por conta neste celular e volta com "Continuamos de onde você parou"; as fotos dos documentos não ficam guardadas e o aviso pede para escolher de novo. |
| R2-10 | P1 | Recusar loja e suspender motoboy sem confirmação nem motivo (/admin/stores, /admin/couriers) | 14 | Corrigido | 54be1f8, c7f3e75 | Recusar loja e suspender ou recusar motoboy pedem confirmação e motivo; o servidor exige o motivo e o lojista e o motoboy o leem no app. |
| R2-11 | P2 | Botões da tela do PIX encostados nas bordas (pagamento PIX, order/success) | 02, 07 | Corrigido | d5b7916 | Os botões da tela de confirmação/PIX têm a margem lateral da página e 48 dp. |
| R2-12 | P2 | Busca sem internet não avisa (busca, central-motoboy) | 05, 12 | Pendente | | Frente D checkout/busca |
| R2-13 | P2 | Ilustrações do onboarding ilegíveis no escuro e com cores do Clássico (onboarding) | 02 | Pendente | | Frente E tema |
| R2-14 | P2 | Com fonte grande, Termos de uso vira uma letra por linha (segurança e privacidade) | 02 | Pendente | | Frente D checkout/busca |
| R2-15 | P2 | Botões rosa com texto branco abaixo do contraste no escuro (tour/busca/ajuda) | 02 | Pendente | | Frente E tema |
| R2-16 | P2 | Sugestões do assistente não fazem nada sem IA, nem o que o app já sabe (assistente) | 03 | Corrigido | d59ceda, d395355, 984fa4e | Sem IA, as sugestões e perguntas simples (perto, pedidos, repetir último pedido, sacola, cupons, busca) respondem com os dados do app, com aviso de que o assistente inteligente está desligado e link para a tela certa. |
| R2-17 | P2 | Sem internet o chat fica mudo, perde a 2ª mensagem e culpa o assistente (assistente) | 03 | Corrigido | d395355 | Sem internet aparece "Sem conexão", cada mensagem fica como "Não enviada" com "Enviar de novo", o campo guarda o texto e há um "Pensando…" na espera. |
| R2-18 | P2 | Texto 'Ele reage quando…' com contraste 2,11 no Estúdio (claro) (aparência/estúdio) | 03 | Pendente | | Frente F acessibilidade |
| R2-19 | P2 | Cupom aplicado some sem aviso ao sair do checkout ou recarregar (checkout) | 04 | Corrigido | 12495a6 | Cupom, pagamento e gorjeta ficam salvos por loja (1 dia) e voltam ao sair do checkout ou recarregar; cupom recusado mostra o motivo. |
| R2-20 | P2 | Cupom inválido some com a conferência e mostra 'Atualizar cotação'; botão vira Remover (checkout) | 04 | Corrigido | 576595c, 12495a6 | Cupom recusado não apaga a conferência: o motivo fica sob o campo, o botão segue "Aplicar" e não existe mais "Atualizar cotação". |
| R2-21 | P2 | Campo 'Até (R$)' do filtro de preço fica fora da tela (busca/preço) | 05 | Pendente | | Frente D checkout/busca |
| R2-22 | P2 | Busca não acha palavra sem acento (busca) | 05 | Pendente | | Frente D checkout/busca |
| R2-23 | P2 | Item de outra loja: bloqueia sem oferecer trocar a sacola (produto) | 05 | Pendente | | Frente D checkout/busca |
| R2-24 | P2 | Opções escolhidas não são anunciadas como selecionadas (produto/checkout/cadastro) | 06 | Pendente | | Frente F acessibilidade |
| R2-25 | P2 | Apresentação com fonte grande esconde o texto de cada página (onboarding) | 06 | Pendente | | Frente F acessibilidade |
| R2-26 | P2 | Entregar em no topo da home não faz nada no web (home) | 06 | Pendente | | Frente F acessibilidade |
| R2-27 | P2 | Adicionar endereço fica apagado sem dizer o que falta (endereços) | 06 | Pendente | | Frente F acessibilidade |
| R2-28 | P2 | Textos cortados ou quebrados no meio com fonte grande (home/pagamentos/endereços) | 06 | Pendente | | Frente F acessibilidade |
| R2-29 | P2 | Botões de gorjeta estreitos (checkout) | 06 | Pendente | | Frente F acessibilidade |
| R2-30 | P2 | Dica da home: Pular sobre as bolinhas e Próximo com contraste baixo (home) | 06 | Pendente | | Frente F acessibilidade |
| R2-31 | P2 | Folha do prato translúcida e com largura total em tablet/desktop (início/folha do prato) | 07 | Pendente | | Frente H tablet/desktop |
| R2-32 | P2 | Desktop não permite trocar endereço pelo topo (só aviso de GPS com ícone de sucesso) (início) | 07 | Pendente | | Frente H tablet/desktop |
| R2-33 | P2 | Offline no checkout fica em 'Criando pedido...' sem aviso de conexão (R1-16 voltou) (checkout) | 08 | Corrigido | 12495a6, 3a59dcd | Sem internet o Confirmar avisa na hora que o pedido não foi enviado; nada fica preso em "Criando pedido..." nem sai sozinho depois. |
| R2-34 | P2 | Recarregar o checkout volta para PIX e zera a gorjeta sem avisar (checkout) | 08 | Corrigido | 12495a6 | Recarregar o checkout mantém pagamento, gorjeta, troco e cupom escolhidos. |
| R2-35 | P2 | Confirmação de cancelar não diz qual pedido; lista muda de ordem (meus pedidos) | 08 | Corrigido | 576595c, 23c27df | A pergunta diz "Cancelar o pedido #8 da Loja X?" e a lista fica na ordem em que os pedidos foram feitos. |
| R2-36 | P2 | Exportação de dados em JSON cru e sem o telefone (Termos e privacidade) | 09 | Corrigido | a552918, 810f406 | Exportação mostra um resumo legível com telefone e baixa (web) ou compartilha (celular) o arquivo JSON. |
| R2-37 | P2 | Telefone não pode ser visto nem editado em Dados pessoais (Dados pessoais) | 09 | Corrigido | a552918, 95d76dc | Dados pessoais mostra, edita e remove o telefone, com DDD validado. |
| R2-38 | P2 | Salvar nome e trocar e-mail sem retorno (e-mail não enviado em silêncio) (Dados pessoais) | 09 | Corrigido | a552918, 95d76dc | Salvar nome e telefone confirma na tela; sem envio de e-mail ligado, a tela diz isso e leva ao suporte. |
| R2-39 | P2 | Switches e checkbox sem estado para o TalkBack (Pagamentos/Notificações/Criar conta) | 09 | Corrigido | 95d76dc | Switches e a caixa "Li e aceito" expõem aria-checked no web e accessibilityState no celular. |
| R2-40 | P2 | Folhas Novo produto e Registrar venda claras e ilegíveis no modo escuro (cardápio / registrar venda) | 11 | Corrigido | ec1562a | As folhas usam a superfície do tema (card) no claro e no escuro. |
| R2-41 | P2 | Estúdio de anúncios com cartões brancos e nome ilegível no escuro (anúncios) | 11 | Corrigido | ec1562a | Cartões, chips e textos do estúdio seguem o tema; chips com 48 dp. |
| R2-42 | P2 | Total do fiado ilegível em Meus clientes (clientes) | 11 | Corrigido | ec1562a | Total do fiado sobre o fundo suave do tema, legível no escuro; "+" com rótulo e 48 dp; aviso de que quem pede pelo app fica em Pedidos. |
| R2-43 | P2 | Aba Cardápio não edita preço; edição escondida em Minha conta (cardápio) | 11 | Corrigido | ec1562a | Tocar no produto da aba Cardápio abre a edição completa (preço, foto, opções); interruptor e Arquivar com 48 dp. |
| R2-44 | P2 | Voltar com Novo produto aberto perde o rascunho e sai do Cardápio (cardápio) | 11 | Corrigido | ec1562a | Voltar fecha só a folha (Novo produto e Registrar venda) e o rascunho fica guardado. |
| R2-45 | P2 | Pedidos sem aviso de sem internet (pedidos) | 11 | Corrigido | ec1562a, f4cb93f | Faixa "Sem conexão com a internet" em Início e Pedidos do lojista, como no checkout. |
| R2-46 | P2 | Painel não indica loja fechada (painel) | 11 | Corrigido | ec1562a | Painel mostra selo "Loja fechada/pausada" e um cartão com "Abrir a loja agora". |
| R2-47 | P2 | Cancelamento automático sem motivo para o lojista; PIX não pago aparece como cancelado (pedidos) | 11 | Corrigido | 9997a16, ec1562a | Cancelado mostra o motivo ao lojista (prazo, cliente, recusa); PIX não pago não chega mais à loja. |
| R2-48 | P2 | Rótulo da aba ativa com contraste 1,8 (menu inferior) | 11 | Corrigido | ec1562a, f7dcd42 | Aba ativa usa a cor sobre o destaque do tema; abas inativas e o contador também ficaram legíveis. |
| R2-49 | P2 | Nenhuma explicação de ganho por corrida ou taxas (cadastro/assistente) | 12 | Corrigido | a7b737a, 1b3e647 | Cadastro, tela em análise e Ganhos explicam a regra do código (100% da taxa de entrega da loja e da gorjeta, valor mostrado em cada oferta), e o assistente responde isso mesmo sem IA. |
| R2-50 | P2 | Salvar configurações de IA falha calado (400) com valor inválido ou vírgula (/admin/intelligence) | 14 | Corrigido | 54be1f8, 5d29d4f | Os campos vêm com o valor salvo, aceitam "0,50", mostram o erro embaixo do campo e avisam "Salvo". |
| R2-51 | P2 | Auditoria não mostra a decisão nem quem fez; códigos em inglês (/admin/audit) | 14 | Corrigido | 54be1f8, ad485a6 | A auditoria diz a decisão, a loja ou o motoboy, quem fez e o motivo, em português e do mais novo para o mais antigo. |
| R2-52 | P2 | Pedidos sem detalhe; pagamentos sem valor e com CASH/CARD_DEBIT (/admin/orders, /admin/payments) | 14 | Corrigido | 54be1f8, ad485a6 | Tocar no pedido abre itens, loja, cliente, entregador e pagamento; pagamentos mostram valor e forma em português. |
| R2-53 | P2 | Lojista reprovado vê o tour 'Sua loja já está no mapa' (lojista/início) | 14 | Corrigido | c7f3e75 | O tour do lojista só aparece para loja aprovada; a loja recusada vê só o aviso com o motivo. |
| R2-54 | P2 | Motoboys aprovados sem documentos enviados (/admin/couriers) | 14 | Corrigido | 54be1f8, c7f3e75, 903c582 | O servidor recusa aprovar motoboy sem documentos, salvo confirmação explícita do admin, que fica na auditoria. |
| R2-55 | P2 | Chips de ação/filtro do admin com 30-34 px (/admin/stores, orders, tips, support) | 14 | Corrigido | c7f3e75, ad485a6, 5c9a0c8 | Chips de ação e filtro do admin (lojas, entregadores, pedidos, gorjetas, suporte) têm 48 dp. |
| R2-56 | P3 | Status Pedido recebido x Aguardando PIX (acompanhar pedido) | 02, 07 | Corrigido | 576595c, d5b7916, 23c27df | Acompanhar, Meus pedidos e /orders dizem "Aguardando PIX" enquanto o PIX não é pago. |
| R2-57 | P3 | Alvos de 44 a 45 dp (várias, varias) | 06, 12 | Pendente | | Frente F acessibilidade |
| R2-58 | P3 | Estilo do mascote só muda o cachecol (estúdio) | 02 | Pendente | | Frente E tema |
| R2-59 | P3 | Cartões claros no modo escuro (Estúdio e aviso da sacola) (estúdio/loja) | 02 | Pendente | | Frente E tema |
| R2-60 | P3 | Textos e pequenos polimentos (mercado no checkout, Pizza sem resultado, ofertas ligadas, alvos pequenos) (vários) | 02 | Pendente | | Frente D checkout/busca |
| R2-61 | P3 | Alvos <48dp no assistente (X 44, chips e campo 40) e na dica do Início (assistente) | 03 | Corrigido | d395355, 8f6f15f | X, sugestões, campo, links, Confirmar e "Enviar de novo" têm 48 dp, assim como "Avaliar pedido"; a dica do Início já tinha 48 dp desde 95d76dc. |
| R2-62 | P3 | Microfone do assistente sem retorno nem explicação (assistente) | 03 | Corrigido | d395355 | O microfone mostra "Ouvindo…", avisa antes de pedir a permissão e explica permissão negada, falta de microfone ou "voz indisponível" sem IA ou sem internet. |
| R2-63 | P3 | Conversa se apaga ao fechar; assistente só no Início (assistente) | 03 | Corrigido | d395355, 8f6f15f | A última conversa fica no celular por conta (30 mensagens, 7 dias, apagada ao sair, com "Começar nova conversa") e Ajuda e suporte ganhou "Perguntar ao assistente". |
| R2-64 | P3 | Topo vermelho no onboarding com Oceano; cartões de paleta claros no escuro; termos Pendente (apresentação/estúdio/privacidade) | 03 | Pendente | | Frente E tema |
| R2-65 | P3 | Desconto não aparece no acompanhamento nem no painel do lojista (acompanhar pedido) | 04 | Corrigido | d5b7916, 23c27df | O acompanhamento lista itens, entrega, gorjeta, desconto do cupom e total; o cartão do lojista mostra a linha do cupom. |
| R2-66 | P3 | Resgatar desabilitado sem dizer quantos pontos faltam (clube) | 04 | Corrigido | a242b43 | Abaixo do Resgatar aparece "Faltam N pts para o resgate". |
| R2-67 | P3 | Sem entrada para cupons/Clube no Perfil (perfil) | 04 | Corrigido | a242b43 | O Perfil ganhou "Clube Pediu" e "Cupons e vantagens". |
| R2-68 | P3 | Com letra grande, valores do checkout quebram em duas linhas (checkout) | 04 | Corrigido | 12495a6, d5b7916 | Valores com espaço inseparável e sem encolher, então "R$ 23,00" não quebra; verificar visualmente com letra 1,4×. |
| R2-69 | P3 | Botões −/+ do produto e Pular/Próximo do tour com 44 dp (produto) | 04 | Pendente | | Frente F acessibilidade |
| R2-70 | P3 | Copiar código falhou (incerto, navegador de teste) (clube) | 04 | Corrigido | a242b43 | A cópia tenta a área de transferência e o comando de cópia; se o navegador recusar, explica ao lado como copiar à mão (confirmar em aparelho). |
| R2-71 | P3 | Pequenos problemas de texto e polimento na busca e no produto (busca/produto) | 05 | Pendente | | Frente D checkout/busca |
| R2-72 | P3 | Áreas de toque de 44 a 46 dp; X da busca com 18 dp (várias) | 05 | Pendente | | Frente F acessibilidade |
| R2-73 | P3 | Dados de exemplo da loja mercado sem itens de mercado (loja mercado) | 05 | Pendente | | Frente D checkout/busca |
| R2-74 | P3 | Texto de mercado num pedido de lanche (checkout) | 06 | Pendente | | Frente F acessibilidade |
| R2-75 | P3 | Polimento de layout com fonte grande (várias) | 06 | Pendente | | Frente F acessibilidade |
| R2-76 | P3 | Itens do Perfil com nome falado sem pausa (perfil) | 06 | Pendente | | Frente F acessibilidade |
| R2-77 | P3 | Prazo diferente entre home e loja (loja) | 06 | Pendente | | Frente F acessibilidade |
| R2-78 | P3 | Reabrir o app no meio da apresentação volta para a página 1 (onboarding) | 06 | Pendente | | Frente F acessibilidade |
| R2-79 | P3 | Larguras inconsistentes: abas em coluna estreita, outras telas esticadas; −/+ e pagamentos desalinhados (login/loja/produto/checkout) | 07 | Pendente | | Frente H tablet/desktop |
| R2-80 | P3 | Enter não envia login no computador (login) | 07 | Pendente | | Frente H tablet/desktop |
| R2-81 | P3 | Carrossel de pratos não rola com mouse e arraste vira clique (início) | 07 | Pendente | | Frente H tablet/desktop |
| R2-82 | P3 | Cupom inválido desabilita Confirmar sem explicar perto; 'Atualizar cotação' é jargão (checkout) | 07 | Corrigido | 12495a6 | Logo acima do Confirmar aparece o motivo do bloqueio, e o cupom recusado avisa que o pedido sai sem desconto. |
| R2-83 | P3 | Polimento: vazio na apresentação, aviso cobre voltar, alvos 40-46px, contraste VENDA 4,02, sem pergunta de troco (vários) | 07 | Pendente | | Frente F acessibilidade |
| R2-84 | P3 | Cancelar offline sem retorno e executado depois sozinho (meus pedidos) | 08 | Corrigido | d5b7916, 23c27df | Sem internet o cancelar avisa que o pedido não foi cancelado, e nada fica pendente para depois. |
| R2-85 | P3 | Acompanhar offline sem indicação de desatualizado (acompanhar pedido) | 08 | Corrigido | d5b7916 | Sem internet o acompanhamento mostra que o status pode estar desatualizado e mantém o último status na tela. |
| R2-86 | P3 | Opção do produto se perde após login (produto) | 08 | Pendente | | Frente D checkout/busca |
| R2-87 | P3 | Botões de Meus pedidos com 40 dp e do tour/aviso com 44 dp (meus pedidos) | 08 | Pendente | | Frente F acessibilidade |
| R2-88 | P3 | Checkout longo; sem tela de sucesso após toque triplo (incerto) (checkout) | 08 | Corrigido | 12495a6, d5b7916 | Um toque = um pedido e só o primeiro sucesso abre a confirmação, cujos botões esperam 0,7 s; as regras de cancelamento ficam recolhidas para encurtar a tela. |
| R2-89 | P3 | Validações caladas (telefone, CEP, botão sem motivo, código de 7 dígitos) (Cadastro/Endereços/Esqueci a senha) | 09 | Corrigido | 754727a, 95d76dc, 6e99964 | Telefone, CEP, código e campos do endereço dizem o que falta, e os botões explicam em vez de ficarem apagados. |
| R2-90 | P3 | Trocar senha aceita a mesma senha e não confirma a troca (Trocar senha) | 09 | Corrigido | a552918, 754727a | A mesma senha é recusada no app e no servidor, e a troca termina em "Senha alterada". |
| R2-91 | P3 | Ofertas e novidades ligado por padrão (Notificações) | 09 | Corrigido | a552918 | Ofertas começam desligadas só para quem nunca escolheu; preferências salvas não mudam. |
| R2-92 | P3 | Dois caminhos de exclusão e nenhuma confirmação final (Perfil/Privacidade) | 09 | Corrigido | 810f406, 6e99964 | Um só botão de exclusão (Perfil e Privacidade), vermelho e com Cancelar, termina em "Conta excluída"; a assistida virou alternativa explicada. |
| R2-93 | P3 | Permite desligar todos os métodos de pagamento sem aviso (Pagamentos) | 09 | Corrigido | a552918, 754727a | A última forma de pagamento não desliga, com aviso no app e recusa no servidor. |
| R2-94 | P3 | Alvos de toque de 44-45 dp (tour, links de termos, Excluir minha conta) (Tour/Cadastro/Perfil) | 09 | Corrigido | 95d76dc, 810f406 | Pular/Próximo do tour, links dos termos e "Excluir minha conta" têm 48 dp. |
| R2-95 | P3 | Vendas do painel demoram a incluir pedido entregue e não abrem relatório (painel) | 11 | Corrigido | ec1562a, f4cb93f | O total atualiza quando uma entrega termina e abre a lista de vendas. |
| R2-96 | P3 | Tablet em coluna estreita, alvos <48dp e sem filtro de pedidos ativos (pedidos / cardápio) | 11 | Corrigido | ec1562a, f7dcd42 | Painel do lojista usa até 760 px no tablet, alvos de 48 dp, "+" com rótulo e filtro Em andamento/Encerrados. |
| R2-97 | P3 | CNH 'somente números' aceita letras; placa minúscula (cadastro-motoboy) | 12 | Corrigido | 61b9821, 28dd6b7 | A CNH aceita só 11 números e avisa quando letras ficam de fora; a placa vira maiúscula e precisa do formato ABC1D23 ou ABC1234. |
| R2-98 | P3 | Arquivo não imagem gera erro JS sem mensagem (web) (cadastro-motoboy) | 12 | Corrigido | 61b9821 | No web um arquivo que não é imagem mostra "Esse arquivo não é uma foto..." em vez do erro de JavaScript. |
| R2-99 | P3 | 'Falta as fotos' e 'Fique online' quando já online (cadastro/central) | 12 | Corrigido | 61b9821, 1b3e647 | "Faltam as fotos" com o verbo certo, e online a caixa vazia diz que as ofertas aparecem ali assim que uma loja chamar. |
| R2-100 | P3 | Minha conta escondido sob o dock até rolar (conta-motoboy) | 12 | Corrigido | 1b3e647 | Os números de radar e total ficam só em Ofertas, e em 360×740 "Minha conta" aparece acima da barra de abas sem rolar. |
| R2-101 | P3 | Jargão e inglês em Gorjetas, Crédito e Acesso restrito (/admin/tips, /admin/credit) | 14 | Corrigido | 5c9a0c8 | Gorjetas, Crédito, Suporte e Acesso restrito sem jargão nem inglês, com nomes no lugar de números. |
| R2-102 | P3 | Navegação do admin: painel escondido no Perfil, sem busca de usuários, Aprovar novamente em vermelho, sem uso de IA por loja (/admin) | 14 | Parcial | c7f3e75, 5d29d4f, 5c9a0c8 | Feito: Perfil abre o painel, busca de usuários, "Aprovar novamente" em verde e uso de IA por loja; falta levar o admin direto ao painel ao entrar e guardar o rascunho do suporte ao fechar o app. |
| R2-103 | P1 | Nenhuma forma de denunciar/ocultar avaliação ou conteúdo de outro usuário (política de UGC do Google Play) | todas | Pendente | | Frente I política Play |

## Rodada 1 (personas 01, 10, 13, 15)

| ID | Sev. | Achado | Visto por | Situação | Correção | Observação |
|---|---|---|---|---|---|---|
| R1-01 | P0 | Política de privacidade e termos não podem ser lidos no app; consentimento nunca pedido | 01-cliente-primeira-vez | Corrigido | b04cc9a | Falta preencher dados da empresa em shared/legal.ts e revisão jurídica |
| R1-02 | P0 | Cupom do Clube sempre inválido (maiúsc./minúsc.) e pontos descontados | 15-ponta-a-ponta | Corrigido | 2378c67 | Vale para cupons já emitidos assim que o servidor for publicado |
| R1-03 | P1 | Compra de créditos de anúncio por PIX no código (bem digital fora do Play Billing) | 10-lojista-novo, 15-ponta-a-ponta | Corrigido | b04cc9a | Escondido na interface nativa; o servidor ainda venderia se chamado direto |
| R1-04 | P1 | No web, Sair da conta não faz nada (Alert.alert); excluir conta e cancelar pedido pelo mesmo caminho | 01-cliente-primeira-vez | Corrigido | 4870e3a, c4ee4f3 |  |
| R1-05 | P1 | Fechar o app no meio do cadastro deixa lojista em painel sem loja e sem caminho de volta | 10-lojista-novo | Corrigido | f07499b |  |
| R1-06 | P1 | Cadastro da loja em 8 passos perde tudo ao fechar o app | 10-lojista-novo | Corrigido | f07499b |  |
| R1-07 | P1 | Modo escuro: valor da oferta, nome da loja e ganhos ilegíveis | 13-motoboy-entregas | Corrigido | 8f352e6, 7a936ac, 6236f5e | Oferta, corrida, ganhos e card "no total" legíveis no escuro; playAudit: 0 falhas reais de contraste em 29 telas, 3 temas × claro/escuro |
| R1-08 | P1 | Confirmar entrega não faz nada e não explica o que falta (código/pagamento) | 13-motoboy-entregas | Corrigido | f07499b |  |
| R1-09 | P1 | Modo escuro esconde nome/preço da loja, status do pedido e ganho da oferta | 15-ponta-a-ponta | Corrigido | 8f352e6, 7a936ac, 6236f5e | Loja, acompanhamento e oferta usam as cores do tema no escuro |
| R1-10 | P1 | Loja mostra 'Chamar motoboy' com motoboy já em rota; chegada na loja não aparece | 15-ponta-a-ponta | Corrigido | f07499b |  |
| R1-11 | P2 | Apresentação promete chat com o entregador que não existe para o cliente | 01-cliente-primeira-vez | Corrigido | 4206022 | Apresentação fala em atualizações e no caminho da entrega no mapa; não promete chat |
| R1-12 | P2 | Cadastro: botão apagado sem dizer o que está errado (e-mail sem @) | 01-cliente-primeira-vez | Corrigido | 4206022 | Mensagem em cada campo (falta o @, faltam N caracteres) e o botão continua tocável, dizendo o que falta |
| R1-13 | P2 | Adicionar sem escolha obrigatória não avisa nada | 01-cliente-primeira-vez | Corrigido | 4206022 | Adicionar sem a escolha obrigatória contorna o grupo em vermelho, rola até ele e avisa acima do botão |
| R1-14 | P2 | Voltar de telas do Perfil cai no Início; voltar do formulário pula escolha do papel | 01-cliente-primeira-vez | Corrigido | 4206022 | Aba guardada no endereço (?tab=): voltar de Endereços/Aparência cai no Perfil; o formulário do cadastro abre como tela própria e o voltar retorna à escolha do papel |
| R1-15 | P2 | Fonte grande corta a aba Perfil e espreme o cupom | 01-cliente-primeira-vez | Corrigido | 1e3f99e | Dock do cliente divide a largura, encolhe o rótulo e vai de ponta a ponta antes de cortar "Perfil"; campo de cupom passa o botão para baixo com letra grande. playAudit 1,4×: 0 alvos pequenos |
| R1-16 | P2 | Sem internet, checkout culpa o endereço em vez da conexão | 01-cliente-primeira-vez | Corrigido | 4206022, 12495a6 | Sem internet o checkout diz "Sem conexão", com Tentar de novo, e se recupera sozinho (web e celular); rodada 2: voltou/parcial (visto por 03, 08); rodada 2: corrigido de novo (12495a6): o Confirmar offline avisa na hora e não enfileira o pedido |
| R1-17 | P2 | Controles pequenos na sacola e estrelas de avaliação com contraste 1,32 | 01-cliente-primeira-vez | Corrigido | 8f352e6, 7a936ac, 6236f5e, ced98fb, 1e3f99e | Contraste feito antes; agora −/+ com área de 48 dp, Remover/Limpar 48 dp e estrelas 48×48 |
| R1-18 | P2 | Botões sem papel e campos/interruptores sem rótulo para TalkBack | 01-cliente-primeira-vez | Voltou (R2) | 1e3f99e | Pressable/PediuPressable tocáveis viram botão por padrão; interruptores com nome (linha inteira é o switch); campos com rótulo. playAudit: no-role 72 → 0, sem rótulo 2 → 0; rodada 2: voltou/parcial (visto por 06) |
| R1-19 | P2 | Horário aceita e salva 25:00 | 10-lojista-novo | Corrigido | 53d1131 | Editor marca o campo e diz o dia errado (00:00 a 23:59); Ajustes não salva; servidor recusa (stores.update). |
| R1-20 | P2 | Foto do produto não aparece no catálogo do lojista (mostra 🍰) | 10-lojista-novo | Corrigido | 53d1131 | A lista do painel / não repassava imageData para a linha do catálogo; agora mostra a miniatura. |
| R1-21 | P2 | Sem controle de estoque para restaurante, embora a dica prometa | 10-lojista-novo | Corrigido | 53d1131 | Não há tela de estoque para nenhum tipo de loja (só a API). Dica do tour corrigida para "Preço, foto e disponibilidade"; tela de estoque fica como melhoria. |
| R1-22 | P2 | Loja em análise mostra botão verde Aberta | 10-lojista-novo | Corrigido | 53d1131 | Pílula mostra "Em análise" (ou "Não aprovada") e não alterna; Ajustes explica que a loja só aparece após aprovação. |
| R1-23 | P2 | E-mail inválido só desabilita o botão, sem mensagem | 10-lojista-novo | Corrigido | 4206022 | O passo da conta é o mesmo para cliente, lojista e motoboy: com marina.qa10@lojinha aparece "Confira o final do e-mail, depois do @" (conferido no lojista) |
| R1-24 | P2 | Letra grande corta valores, aba Ajustes e campos de horário | 10-lojista-novo | Corrigido | 1e3f99e | Valor de vendas quebra linha no web em vez de "R$ 0,..."; dock do lojista sem corte (ícones só em tela muito estreita, com nome falado); campos de horário flexíveis |
| R1-25 | P2 | Campos de cadastro sem rótulo acessível | 10-lojista-novo | Corrigido | 1e3f99e | Field liga o rótulo ao campo; campos soltos do cadastro de produto/loja, busca e endereço ganharam rótulo; "+" e ações do catálogo com nome |
| R1-26 | P2 | Lojista vê 'Procurando motoboy' após corrida aceita; Chamar de novo falha calado | 13-motoboy-entregas | Corrigido | f07499b |  |
| R1-27 | P2 | Oferta expira sem aviso, Aceitar ativo em 0:00 | 13-motoboy-entregas | Corrigido | aba1829 | Em 0:00 o Aceitar desliga e o card diz "Oferta expirada" (ou o motivo do servidor, ex.: outro entregador aceitou) por 4 s. Se a oferta some antes do prazo sem resposta do servidor, diz "Esta corrida não está mais disponível" (o app não sabe se foi outro motoboy ou a loja) |
| R1-28 | P2 | Mapa captura o gesto de rolar na corrida | 13-motoboy-entregas | Corrigido | aba1829 | O mapa da corrida ignora toques até tocar em "Mover mapa" (web e nativo); o mapa do cliente não mudou |
| R1-29 | P2 | Código digitado e botões de pagamento com contraste ruim no escuro | 13-motoboy-entregas | Corrigido | 8f352e6, 7a936ac, 6236f5e | Código digitado claro no escuro; "Dinheiro recebido" amarelo com texto escuro |
| R1-30 | P2 | Etiqueta Offline branca sobre branco | 13-motoboy-entregas | Corrigido | 8f352e6, 7a936ac, 6236f5e | Etiqueta Online/Offline com fundo e texto do tema |
| R1-31 | P2 | Voltar do Android com assistente aberto fecha o app | 13-motoboy-entregas | Corrigido | aba1829 | Voltar fecha só o assistente: BackHandler no Android, entrada no histórico + Esc na web; vale também para cliente e loja |
| R1-32 | P2 | Botões do motoboy sem papel de botão para TalkBack | 13-motoboy-entregas | Corrigido | 1e3f99e | Aceitar, Recusar, online/offline, Cheguei, Confirmar etc. anunciados como botão; abas do motoboy com papel de aba |
| R1-33 | P2 | Letra grande quebra nome e barra cobre cards | 13-motoboy-entregas | Corrigido | 1e3f99e | Cabeçalho empilha o selo Online sob o nome; métricas quebram em linhas; dock cabe e a rolagem termina acima dele |
| R1-34 | P2 | Cancelar em Meus pedidos sem confirmação | 15-ponta-a-ponta | Corrigido | 4870e3a |  |
| R1-35 | P2 | Outros textos ilegíveis no escuro (produto, sacola, checkout, ganhos, código) | 15-ponta-a-ponta | Corrigido | 8f352e6, 7a936ac, 6236f5e | Produto, sacola, checkout, ganhos e código; playAudit: 0 falhas reais de contraste em 29 telas, 3 temas × claro/escuro |
| R1-36 | P2 | Tema Oceano volta para Clássico após login | 15-ponta-a-ponta | Corrigido | 4206022 | No primeiro login neste aparelho, a paleta escolhida como visitante vai para a conta nova ou ainda no padrão (salva no servidor) |
| R1-37 | P2 | Acessibilidade: estrelas 31x36, interruptores/senha sem rótulo, contraste do Continuar, opção obrigatória sem aviso | 15-ponta-a-ponta | Corrigido | 8f352e6, 7a936ac, 6236f5e, 1e3f99e | Rótulos dos interruptores e da senha, estrelas 48×48 com "Nota N de 5"; opção obrigatória já avisa (R1-13); contraste feito antes |
| R1-38 | P3 | Endereço: cabeçalho só GPS no web, exemplos parecem preenchidos, CEP por último, sem confirmação | 01-cliente-primeira-vez | Voltou (R2) | 4206022, 1e3f99e | Agora confirma "Endereço salvo" em Meus endereços. Falta: digitar endereço pelo topo no web; rodada 2: voltou/parcial (visto por 06, 07) |
| R1-39 | P3 | Termos difíceis, prazo divergente, preço quebrado, botões concorrentes, alfinetes iguais no mapa | 01-cliente-primeira-vez | Voltou (R2) | 4206022, 6b0e6a2 | Preço não quebra; "Adicionar ou corrigir endereço" virou botão secundário; pinos do mapa com cor e nome. Falta: termos difíceis e prazo divergente; rodada 2: voltou/parcial (visto por 04, 06) |
| R1-40 | P3 | Primeira abertura levou 15 s (provável bundle de desenvolvimento) | 01-cliente-primeira-vez | Corrigido | — | Confirmado: só a primeira carga do bundle de desenvolvimento (10 MB, dev=true) leva ~15 s; as aberturas seguintes são rápidas. Medir no build de produção |
| R1-41 | P3 | CNPJ com dígito verificador errado é aceito | 10-lojista-novo | Corrigido | 53d1131 | shared/br-documents.ts valida CNPJ/CPF (loja e responsável) no formulário e em stores.create/update. |
| R1-42 | P3 | Termos de uso não são aceitos no cadastro | 10-lojista-novo | Corrigido | b04cc9a |  |
| R1-43 | P3 | Ver no mapa falha sem explicar | 10-lojista-novo | Corrigido | 53d1131 | Falha de rede/CORS tem mensagem própria; se o CEP tem coordenadas, o pino fica no CEP com aviso para arrastar. |
| R1-44 | P3 | Textos e polimento (jargão, exemplos que parecem dados, horário padrão 11-23, sem aviso de aprovação) | 10-lojista-novo | Corrigido | 53d1131, 1e3f99e | Placeholders agora usam placeholderColor(): mais claros que o texto secundário e ainda 3:1 (teste em tests/placeholder-color.test.ts). Mensagens do cadastro de conta: R1-12/R1-23 (4206022) |
| R1-45 | P3 | Sem confirmação visual após entregar | 13-motoboy-entregas | Corrigido | f07499b |  |
| R1-46 | P3 | Recusar sem confirmação nem desfazer | 13-motoboy-entregas | Corrigido | aba1829 | "Oferta recusada · Desfazer" por 5 s antes de enviar; sair da aba envia na hora |
| R1-47 | P3 | Oferta que vence antes aparece embaixo | 13-motoboy-entregas | Corrigido | aba1829 | Ordem pelo prazo, no app e no servidor |
| R1-48 | P3 | Sem aviso de sem internet; paisagem esconde a corrida; assistente não responde ganhos | 13-motoboy-entregas | Corrigido | f07499b, aba1829, 1b3e647 | Sem conexão o selo vira "Sem internet" com um aviso; "Ficar online" é recusado com explicação e "Ficar offline" avisa que vale quando a conexão voltar. |
| R1-49 | P3 | Cupom difícil: código gigante sem copiar, exemplo BEMVINDO10 inválido, botão Remover após erro | 15-ponta-a-ponta | Corrigido | 2378c67, 12495a6, a242b43 | ; rodada 2: voltou/parcial (visto por 04); rodada 2: após erro o botão segue "Aplicar" com o motivo junto ao campo, e a cópia tem alternativa visível |
| R1-50 | P3 | Voltar na aba Perfil fecha o app; Continuar escolhendo vai à home; barra da sacola cobre itens | 15-ponta-a-ponta | Voltou (R2) | 4206022 | Continuar escolhendo volta à loja; barras da sacola não cobrem o último item. Voltar na aba Perfil: no Android o app já vai para Início; no web o voltar do navegador ainda sai; rodada 2: voltou/parcial (visto por 02, 07) |
| R1-51 | P3 | Textos confusos: PIX promete QR, Pendente sem contexto, Termos pendentes, Lifetime, endereço errado na oferta, pinos sem legenda | 15-ponta-a-ponta | Corrigido | 2378c67, b04cc9a, 4206022, 6b0e6a2, 1e3f99e | Oferta do motoboy mostra "Retirada: endereço da loja" e "Entrega: endereço do cliente" |
| R1-52 | P3 | Instabilidades vistas uma vez: atraso no A caminho, Confirmar entrega silencioso, som da loja com erro | 15-ponta-a-ponta | Corrigido | f07499b, aba1829, 4206022 | Acompanhar pedido atualiza a cada 2,5 s com o pedido ativo, para ao terminar e atualiza ao voltar para a tela ou para o app |

## Piloto (persona 02, versão anterior do app)

| ID | Sev. | Achado | Visto por | Situação | Correção | Observação |
|---|---|---|---|---|---|---|
| P-01 | P1 | Textos principais ilegíveis no escuro (sacola, checkout, código do motoboy) | 02-cliente-noturno-temas | Corrigido | 47b28e0 + 8f352e6, 7a936ac, 6236f5e | Sacola, checkout, código do motoboy e títulos legíveis no escuro |
| P-02 | P1 | Observação do item perde os espaços ao digitar | 02-cliente-noturno-temas | Corrigido | 538bcec |  |
| P-03 | P2 | Títulos do onboarding invisíveis no escuro | 02-cliente-noturno-temas | Voltou (R2) | 47b28e0 | ; rodada 2: voltou/parcial (visto por 02) |
| P-04 | P2 | Cores do Clássico vazam nos temas Pôr do sol/Onda | 02-cliente-noturno-temas | Corrigido | 8f352e6, 7a936ac, 6236f5e | Barra Ver sacola, preços, totais, PEDIDO #, botões e PIX seguem o tema; vermelho só para erro e ações destrutivas |
| P-05 | P2 | Cartões e campos brancos/creme no modo escuro | 02-cliente-noturno-temas | Corrigido | 8f352e6, 7a936ac, 6236f5e | Cartões, campos e caixas usam a superfície do tema no escuro |
| P-06 | P2 | Estilo do mascote não sincroniza com a conta apesar do texto prometer | 02-cliente-noturno-temas | Corrigido | 4206022 | Texto agora diz a verdade: a paleta vai com a conta, o mascote fica no celular. Salvar o mascote na conta pede coluna nova (migração), não feito |
| P-07 | P2 | Sem opção Sistema; Restaurar não volta a seguir o celular | 02-cliente-noturno-temas | Corrigido | 4206022 | Nova opção Sistema (segue o celular, padrão); Restaurar volta a ela e confirma na tela |
| P-08 | P2 | Tela de localização clara no meio do onboarding escuro | 02-cliente-noturno-temas | Corrigido | 47b28e0 |  |
| P-09 | P2 | Fonte grande: dock sai da tela e Clube corta o texto | 02-cliente-noturno-temas | Corrigido | 1e3f99e | Dock cabe com fonte 1,3–1,4× (rótulos menores ou ponta a ponta); cartão do Clube com foto menor e texto em 2 linhas |
| P-10 | P2 | Busca não filtra ao digitar; Adicionar sem retorno | 02-cliente-noturno-temas | Corrigido | 4206022 | Busca filtra ao digitar (0,35 s); vazio fala de produto; após Adicionar aparece a barra "foi para a sacola" com Ver sacola |
| P-11 | P2 | Placeholders de endereço parecem valores no escuro | 02-cliente-noturno-temas | Corrigido | 1e3f99e | Placeholders com cor própria do tema (placeholderColor), visivelmente mais apagados que valores no escuro |
| P-12 | P3 | Controles sem papel/rótulo acessível (X da folha, cartões, switches, campos) | 02-cliente-noturno-temas | Corrigido | 1e3f99e | X da folha "Fechar" 48 dp, cartões de tema/mascote como opção (radio) com estado, "Abrir" e "Ver sacola" como botão, switches com nome, campos com rótulo |
| P-13 | P3 | Jargão e textos (Identidade persistida, 'esse pedido' na busca) | 02-cliente-noturno-temas | Corrigido | 4206022 | "Identidade persistida" saiu; busca vazia fala de produto ou loja |

Relatórios completos (passos, prints) ficam em `.qa/reports/<rodada>/` na máquina do orquestrador; o resumo de cada rodada é gerado por `node qa/agents/consolidate.mjs`.
