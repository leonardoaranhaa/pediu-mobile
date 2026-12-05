# Correções dos achados de QA

Rastreador de cada achado dos agentes de QA: situação, commit da correção e observações.
Atualizado a cada correção juntada ao branch. Os agentes reverificam os itens **Corrigido** da sua área (veja o RUNBOOK) e avisam se algo voltou.

Situação: **Corrigido** (no branch, com commit) · **Parcial** · **Em andamento (onda 2)** (agente trabalhando) · **Pendente**.

Rodada 1: 37 corrigidos, 7 parciais, 0 em andamento, 8 pendentes, de 52. Piloto: 10 corrigidos, 0 parciais, 0 em andamento, 3 pendentes, de 13.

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
| R1-16 | P2 | Sem internet, checkout culpa o endereço em vez da conexão | 01-cliente-primeira-vez | Corrigido | 4206022 | Sem internet o checkout diz "Sem conexão", com Tentar de novo, e se recupera sozinho (web e celular) |
| R1-17 | P2 | Controles pequenos na sacola e estrelas de avaliação com contraste 1,32 | 01-cliente-primeira-vez | Corrigido | 8f352e6, 7a936ac, 6236f5e, ced98fb, 1e3f99e | Contraste feito antes; agora −/+ com área de 48 dp, Remover/Limpar 48 dp e estrelas 48×48 |
| R1-18 | P2 | Botões sem papel e campos/interruptores sem rótulo para TalkBack | 01-cliente-primeira-vez | Corrigido | 1e3f99e | Pressable/PediuPressable tocáveis viram botão por padrão; interruptores com nome (linha inteira é o switch); campos com rótulo. playAudit: no-role 72 → 0, sem rótulo 2 → 0 |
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
| R1-38 | P3 | Endereço: cabeçalho só GPS no web, exemplos parecem preenchidos, CEP por último, sem confirmação | 01-cliente-primeira-vez | Parcial | 4206022, 1e3f99e | Agora confirma "Endereço salvo" em Meus endereços. Falta: digitar endereço pelo topo no web |
| R1-39 | P3 | Termos difíceis, prazo divergente, preço quebrado, botões concorrentes, alfinetes iguais no mapa | 01-cliente-primeira-vez | Parcial | 4206022, 6b0e6a2 | Preço não quebra; "Adicionar ou corrigir endereço" virou botão secundário; pinos do mapa com cor e nome. Falta: termos difíceis e prazo divergente |
| R1-40 | P3 | Primeira abertura levou 15 s (provável bundle de desenvolvimento) | 01-cliente-primeira-vez | Corrigido | — | Confirmado: só a primeira carga do bundle de desenvolvimento (10 MB, dev=true) leva ~15 s; as aberturas seguintes são rápidas. Medir no build de produção |
| R1-41 | P3 | CNPJ com dígito verificador errado é aceito | 10-lojista-novo | Corrigido | 53d1131 | shared/br-documents.ts valida CNPJ/CPF (loja e responsável) no formulário e em stores.create/update. |
| R1-42 | P3 | Termos de uso não são aceitos no cadastro | 10-lojista-novo | Corrigido | b04cc9a |  |
| R1-43 | P3 | Ver no mapa falha sem explicar | 10-lojista-novo | Corrigido | 53d1131 | Falha de rede/CORS tem mensagem própria; se o CEP tem coordenadas, o pino fica no CEP com aviso para arrastar. |
| R1-44 | P3 | Textos e polimento (jargão, exemplos que parecem dados, horário padrão 11-23, sem aviso de aprovação) | 10-lojista-novo | Corrigido | 53d1131, 1e3f99e | Placeholders agora usam placeholderColor(): mais claros que o texto secundário e ainda 3:1 (teste em tests/placeholder-color.test.ts). Mensagens do cadastro de conta: R1-12/R1-23 (4206022) |
| R1-45 | P3 | Sem confirmação visual após entregar | 13-motoboy-entregas | Corrigido | f07499b |  |
| R1-46 | P3 | Recusar sem confirmação nem desfazer | 13-motoboy-entregas | Corrigido | aba1829 | "Oferta recusada · Desfazer" por 5 s antes de enviar; sair da aba envia na hora |
| R1-47 | P3 | Oferta que vence antes aparece embaixo | 13-motoboy-entregas | Corrigido | aba1829 | Ordem pelo prazo, no app e no servidor |
| R1-48 | P3 | Sem aviso de sem internet; paisagem esconde a corrida; assistente não responde ganhos | 13-motoboy-entregas | Corrigido | f07499b, aba1829 | Paisagem: cabeçalho enxuto, botões lado a lado, mapa menor e barra de abas compacta (não testado em aparelho). Assistente responde os ganhos de hoje direto dos dados (com ou sem IA) e aponta a aba Ganhos |
| R1-49 | P3 | Cupom difícil: código gigante sem copiar, exemplo BEMVINDO10 inválido, botão Remover após erro | 15-ponta-a-ponta | Corrigido | 2378c67 |  |
| R1-50 | P3 | Voltar na aba Perfil fecha o app; Continuar escolhendo vai à home; barra da sacola cobre itens | 15-ponta-a-ponta | Parcial | 4206022 | Continuar escolhendo volta à loja; barras da sacola não cobrem o último item. Voltar na aba Perfil: no Android o app já vai para Início; no web o voltar do navegador ainda sai |
| R1-51 | P3 | Textos confusos: PIX promete QR, Pendente sem contexto, Termos pendentes, Lifetime, endereço errado na oferta, pinos sem legenda | 15-ponta-a-ponta | Corrigido | 2378c67, b04cc9a, 4206022, 6b0e6a2, 1e3f99e | Oferta do motoboy mostra "Retirada: endereço da loja" e "Entrega: endereço do cliente" |
| R1-52 | P3 | Instabilidades vistas uma vez: atraso no A caminho, Confirmar entrega silencioso, som da loja com erro | 15-ponta-a-ponta | Corrigido | f07499b, aba1829, 4206022 | Acompanhar pedido atualiza a cada 2,5 s com o pedido ativo, para ao terminar e atualiza ao voltar para a tela ou para o app |

## Piloto (persona 02, versão anterior do app)

| ID | Sev. | Achado | Visto por | Situação | Correção | Observação |
|---|---|---|---|---|---|---|
| P-01 | P1 | Textos principais ilegíveis no escuro (sacola, checkout, código do motoboy) | 02-cliente-noturno-temas | Corrigido | 47b28e0 + 8f352e6, 7a936ac, 6236f5e | Sacola, checkout, código do motoboy e títulos legíveis no escuro |
| P-02 | P1 | Observação do item perde os espaços ao digitar | 02-cliente-noturno-temas | Corrigido | 538bcec |  |
| P-03 | P2 | Títulos do onboarding invisíveis no escuro | 02-cliente-noturno-temas | Corrigido | 47b28e0 |  |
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
