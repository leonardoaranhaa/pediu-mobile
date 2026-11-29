> **Plano de monetização inicial do Pediu, adotado em 29/11/2026.** O roteiro de implementação e o que já existe no código estão em `STATUS.md`, seção "Plano de monetização".

# Pediu: como ganhar dinheiro — pesquisa e avaliação refeitas (29/11/2026)

**Recomendação final:** o Pediu deve ganhar dinheiro principalmente com uma **comissão de 7% sobre os produtos, cobrada do lojista só a partir do 31º pedido do mês, com teto de R$ 199/mês por loja**, recebida automaticamente via **split do Mercado Pago** nos pedidos pagos online. O **cliente não paga taxa de serviço** no lançamento. O **motoboy fica com 100% da taxa de entrega e da gorjeta**. Os **anúncios com IA viram um produto à parte, vendido fora do app Android** (painel web do lojista, por PIX). A proposta anterior estava certa na maior parte da estrutura. Ela tinha, porém, três erros graves: o preço do modelo substituto da OpenAI, o fluxo de dinheiro sem split (risco regulatório e fiscal) e a ideia de vender créditos dentro do app Android sem Google Play Billing.

**Ações urgentes (nesta ordem):**
1. **Até 10/12/2026: trocar o gpt-5-mini.** A página oficial de descontinuação da OpenAI confirma o desligamento em **11/12/2026**, com substituto recomendado **gpt-6.1-terra**. [openai](https://developers.openai.com/api/docs/deprecations) Depois dessa data, as chamadas falham: o assistente, a voz e o texto dos anúncios param. [aidriftline](https://aidriftline.com/blog/openai-gpt-5-o3-retirement/)
2. **Antes de cobrar qualquer comissão: ligar o split do Mercado Pago** (OAuth por loja + `marketplace_fee`). Hoje o PIX cai na conta da plataforma e é repassado depois. Isso é o desenho que mais expõe o Pediu a regras do Banco Central e a imposto sobre o valor total. [aurumlegacy](https://www.aurumlegacy.com.br/blog/gateway-split-payment-marketplace)
3. **Gravar o campo `usage` de toda chamada de IA** numa tabela de uso, com custo em reais por loja e por usuário, e configurar orçamento e alerta no painel da OpenAI.
4. **Tirar do app Android a compra de créditos de IA por PIX** antes de publicar na Play Store. Vender pelo painel web do lojista ou implementar Google Play Billing.
5. **Abrir ME (não MEI) em janeiro de 2027**, antes do fim do piloto grátis (31/01/2027). Intermediação não cabe no MEI. [vhsys](https://ajuda.vhsys.com.br/ferramentas/consulta-cnae/7490-1-04) [contabilidade](https://contabilidade.com/blog/cnae-7490104-atividades-de-intermediacao-e-agenciamento-de-servicos-e-negocios-em-geral-exceto-imobiliarios-simples-nacional-fator-r-e-abertura-de-empresa/)

---

## TL;DR

- **Quem paga o quê:** lojista paga 7% sobre produtos acima de 30 pedidos/mês (teto R$ 199), mais a tarifa do PIX do Mercado Pago (0,99%) descontada no split; cliente paga só a taxa de entrega, que vai 100% ao motoboy; lojista que quiser IA paga um plano de R$ 19,90 ou R$ 39,90 por 30 dias, fora do app Android.
- **Números que mudaram:** o gpt-6.1-terra custa US$ 1/US$ 5 por milhão de tokens (não US$ 0,50/2,50, que é o preço de Batch); mesmo assim, o anúncio completo custa ~R$ 0,29 e o planejamento com R$ 0,40 continua válido; com custos fixos agora cotados, a cidade de 6.700 habitantes empata (~R$ 6/mês) e o negócio só se paga a partir de ~34 lojas ativas com 80 pedidos.
- **Riscos que exigem ação agora:** desligamento do gpt-5-mini em 11/12/2026; repasse manual de dinheiro de terceiros (resolver com split); venda de bens digitais dentro do app Android sem Google Play Billing; MEI não permitido para intermediação (CNAE 7490-1/04).

---

## 1. Resumo executivo: o modelo recomendado

| Quem | Paga o quê | Quanto | Quando |
|---|---|---|---|
| Lojista | Comissão sobre produtos (sem taxa de entrega e gorjeta) | 7% a partir do 31º pedido do mês, teto R$ 199/mês | Após o piloto grátis (até 31/01/2027 ou 90 dias da ativação da loja, o que vier depois) |
| Lojista | Tarifa do PIX online | 0,99% (Mercado Pago), descontada no split | Sempre que o pedido for pago online |
| Lojista (opcional) | Plano de anúncios IA | R$ 19,90 (20 anúncios) ou R$ 39,90 (50) por 30 dias; avulso R$ 14,90 (10) | Quando quiser; 5 anúncios grátis uma vez |
| Cliente | Taxa de entrega | Piso de R$ 8 até 4 km + R$ 1,50/km (cidades de 5–15 mil); R$ 10 até 4 km + R$ 2,50/km (Bauru e cidade de ~320 mil) | Em todo pedido entregue por motoboy do Pediu |
| Cliente | Taxa de serviço / assinatura | Nenhuma | Reavaliar só na cidade de ~320 mil |
| Motoboy | Nada para o Pediu | Fica com 100% da entrega e da gorjeta | Sempre |

**Por que esse modelo:** o lojista do interior compara o Pediu com duas coisas: o iFood (15,2% por pedido no Plano Básico — 12% de comissão + 3,2% de pagamento online, segundo o blog de parceiros do iFood, que mostra R$ 15,20 de taxas num pedido de R$ 100) e "não pagar nada" no WhatsApp. A franquia de 30 pedidos grátis tira o medo de começar. Os 7% custam menos da metade do iFood Básico. O teto de R$ 199 protege a loja que mais vende, e essa é a loja que mais pode levar clientes para o app.

---

## 2. Concorrentes: o que cobram (fatos com fonte e data)

### 2.1 Lojista

| Plataforma | Comissão | Pagamento online | Mensalidade | Fonte e data |
|---|---|---|---|---|
| iFood Básico (loja entrega) | 12% | 3,2% (o FAQ da mesma página cita 3,5%) | R$ 110 se faturar > R$ 1.800/mês | Página de planos do iFood, lida por glutoes.com (28/09/2026) e capturama.com.br (02/10/2026) [glutoes](https://glutoes.com/ifood-para-restaurantes) [capturama](https://capturama.com.br/taxas-do-ifood-como-funcionam-e-quem-paga/) [cordilheiraads](https://cordilheiraads.com.br/taxa-do-ifood/) |
| iFood Entrega (iFood entrega) | 23% | 3,2% ou 3,5% | R$ 150 nas mesmas condições | Idem |
| iFood: lojas pequenas | 0% de comissão "por tempo limitado" para quem faz menos de 30 pedidos/mês | — | — | FAQ da página de planos, segundo glutoes.com (28/09/2026) [glutoes](https://glutoes.com/ifood-para-restaurantes) |
| 99Food entrega própria | 10,9% (12% riscado como preço de lista) | 3,2% (citado por guias; a 99 não publica o número) | Anunciada como zero | Página de cadastro da 99Food lida em 27/10 e 03/11/2026 (glutoes.com); O Globo (fev/2026); Seu Dinheiro (jul/2026) [seudinheiro](https://www.seudinheiro.com/2026/seu-negocio/99food-estreia-na-baixada-santista-com-mais-de-15-mil-restaurantes-cadastrados-cbcb/) [glutoes](https://glutoes.com/99-food-para-restaurantes) [chejefe](https://www.chejefe.com/pt-br/blog/comissao-99food-restaurantes) |
| 99Food entrega da 99 | 8,9% + custo logístico por km | 3,2% | Idem | Idem |
| Keeta | Não publica tabela | Não publica | — | menui.com.br e cowimi.com.br (2026) [cowimi](https://cowimi.com.br/blog/ifood-99food-ou-keeta) [menui](https://menui.com.br/blog/taxas-ifood-99food-keeta-comparativo) |
| Anota AI (cardápio digital, sem marketplace) | 0% | Taxas de pagamento online à parte | R$ 99,99 até 150 pedidos; R$ 199,99 de 151 a 250; R$ 299,99 acima; plano anual 12× R$ 99,99 | anota.ai (página oficial, consultada em 29/11/2026) [anota](https://anota.ai/) |
| Goomer, Cardápio Web, Saipos, Aiqfome, Delivery Much, Rappi | Valores da 1ª versão **não reverificados** nesta rodada | — | — | Tratar como provisórios |

**O que isso significa:** em 2026, o piso do mercado com marketplace fica em ~14% (99Food 10,9% + 3,2%). O piso sem marketplace fica em ~R$ 100/mês fixos (Anota AI). Na cidade-piloto, o Pediu a 7% + 0,99% (~8%) fica no meio: mais caro que um cardápio digital, mas metade de um marketplace. Isso só se sustenta se o Pediu **trouxer pedidos novos** — esse é o ponto a provar no piloto.

Atenção: o iFood isenta comissão abaixo de 30 pedidos/mês "por tempo limitado". [glutoes](https://glutoes.com/ifood-para-restaurantes) A franquia de 30 pedidos do Pediu empata com isso, então não deve ser reduzida.

### 2.2 Cliente

- **Taxa de serviço do iFood (R$ 0,99 a R$ 2,49) e Clube iFood/Uber One (R$ 21,90):** dados da 1ª versão, **não reverificados** nesta rodada.
- **Recomendação:** não cobrar nada do cliente no lançamento. Numa cidade de 6.700 habitantes, qualquer taxa extra compete com o "pede pelo WhatsApp de graça". Na cidade de ~320 mil, testar no máximo uma **taxa de pedido pequeno** (ex.: R$ 1,99 abaixo de R$ 20). Assinatura de cliente só faz sentido com escala de lojas e frete subsidiado, o que o Pediu não tem.

### 2.3 Entregador

| Plataforma | Mínimo por rota | Por km | Outros | Fonte e data |
|---|---|---|---|---|
| iFood | R$ 7,50 moto/carro; R$ 7,00 bike (até 4 km) | Complementa até R$ 1,50/km (não se soma ao mínimo) | R$ 3,00 por entrega extra na rota ou R$ 1,50/km (o maior) | entregador.ifood.com.br/ganhos (oficial); vigente desde 01/06/2025 (bhaz.com.br) [ifood](https://entregador.ifood.com.br/ganhos/) [bhaz](https://bhaz.com.br/noticias/brasil/ifood-reajuste-taxa-minima/) |
| 99Food, Keeta, Rappi | Não publicam | — | — | ganherecompensa.com.br (06/08/2026) [ganherecompensa](https://ganherecompensa.com.br/blog/motoboy-uber-ifood-comparativo-ganhos-entregar-2026) |
| Reivindicação em Bauru | R$ 10 até 4 km (moto) / 3 km (bike) | R$ 2,50/km adicional | Paralisação em 01/09/2026 | 96FM Bauru (01/09/2026); breque nacional no mesmo dia (TechTudo, CSB) [96fmbauru](https://96fmbauru.com.br/motoboys-param-nesta-terca-e-reivindicam-taxa-de-r-10-em-bauru) |
| PLP 152/2025 (substitutivo, **não é lei**) | R$ 8,50 até 4 km (moto) | — | Contribuição previdenciária: versões divergem (5% na 1ª versão desta pesquisa; 20% citado por bahialivrenoticias.com) | querobolsa.com.br; bahialivrenoticias.com (09/2026) [querobolsa](https://querobolsa.com.br/revista/o-que-e-o-pl-152) [bahialivrenoticias](https://www.bahialivrenoticias.com/2026/09/motoboys-por-app-fazem-paralisacao.html) |

---

## 3. Cobrança do lojista

### 3.1 Recomendação (mantida da proposta anterior, com ajustes)

- **Piloto grátis:** até 31/01/2027, fim do desafio de 90 dias, ou 90 dias da ativação da loja, o que vier depois.
- **Depois:** 7% sobre o valor dos produtos, a partir do 31º pedido concluído no mês; teto de R$ 199/mês por loja.
- **Vale para PIX, cartão e dinheiro.** Se só o PIX pagar comissão, a loja empurra o cliente para "paga na entrega".
- **Base de cálculo:** só produtos. Taxa de entrega e gorjeta ficam fora (são do motoboy).

### 3.2 Alternativas avaliadas

| Modelo | Prós | Contras | Veredito |
|---|---|---|---|
| % sobre produtos + franquia + teto (recomendado) | Cresce com o valor gerado; franquia empata com o iFood; teto protege lojas grandes | Exige cobrar pedidos pagos fora do app | **Manter** |
| Taxa fixa por pedido (ex.: R$ 1,50) | Fácil de explicar | Pesa 5% no pedido de R$ 30 e 1,9% no de R$ 80; pune ticket baixo (lanche) | Descartar |
| Mensalidade fixa (ex.: R$ 99) | Previsível | Concorre direto com o Anota AI, que entrega mais ferramentas; loja pequena não paga antes de ver pedidos | Descartar no lançamento |
| Híbrido % + mensalidade | Receita mínima garantida | Complexo para o lojista e para o código | Descartar |

### 3.3 Como cobrar pedidos pagos em dinheiro ou cartão na entrega (sem calote)

1. **Compensar no split:** nos pedidos online da mesma loja, o `marketplace_fee` pode incluir a comissão pendente dos pedidos offline, com limite por pedido (ex.: até 15% do valor). Isso precisa estar escrito no contrato.
2. **Cobrança semanal, não mensal:** toda segunda-feira, cobrança PIX do saldo restante. Valores menores geram menos calote.
3. **Pausa automática:** a loja sai do ar 7 dias após o vencimento, com aviso no 3º dia. Reduz o prazo de 10 dias da proposta anterior.
4. **Prova do pedido:** pedido só conta como concluído com confirmação do motoboy ou do cliente. Cancelamento depois do aceite exige motivo e fica registrado, para impedir que a loja "cancele" pedidos para não pagar.
5. **Incentivo ao online:** a tarifa de 0,99% do PIX é menor que a da maquininha. Mostre isso ao lojista.

---

## 4. Assinatura de anúncios com IA

### 4.1 Custo por anúncio (estimativa com preços oficiais citados por terceiros)

Câmbio usado: **US$ 1 = R$ 5,543** (PTAX de 27/11/2026, dado da 1ª versão, não reverificado no site do Banco Central nesta rodada).

| Item | Premissa | US$ | R$ |
|---|---|---|---|
| Texto (gpt-6.1-terra) | 1.500 tokens de entrada × US$ 1/milhão + 900 de saída × US$ 5/milhão | 0,0060 | 0,033 |
| Imagem (gpt-image-2.6, média, 1024×1024) | ~1.449 tokens de saída × US$ 30/milhão (layer3labs) + prompt [layer3labs](https://www.layer3labs.io/guides/gpt-image-2-6-pricing) | 0,0450 | 0,249 |
| **Total por anúncio** | | **0,051** | **≈ R$ 0,28** |
| Com 40% de folga para regerações e falhas | | | **≈ R$ 0,40 (planejamento)** |
| Hoje (gpt-image-2 média: US$ 0,053, calculadora da OpenAI via argolink.io) | | ~0,060 | ≈ R$ 0,33 [argolink](https://argolink.io/en/blog/gpt-image-2-api-pricing) |
| Opção econômica (gpt-image-2.6 baixa: ~US$ 0,0247) | | ~0,032 | ≈ R$ 0,18 [layer3labs](https://www.layer3labs.io/guides/gpt-image-2-6-pricing) |

**Correção da 1ª versão:** o "GPT Image 2.5 a US$ 0,013" deve ser descartado. Uma fonte (toolcolumn.com) diz que 2.6, 2.5 e 2 usam a mesma tabela de tokens. [toolcolumn](https://www.toolcolumn.com/tools/gpt-image)

### 4.2 Planos recomendados e margem

Premissas: custo de R$ 0,40 por anúncio com **uso total da cota** (pior caso); PIX 0,99%; imposto de 6% (Simples, Anexo III — ver seção 9). Coluna extra: venda pelo Google Play Billing (15%).

| Produto | Preço | Cota | Custo IA (pior caso) | Margem via PIX no site | Margem via Google Play (15%) |
|---|---|---|---|---|---|
| Teste grátis | R$ 0 | 5 anúncios, uma vez | R$ 2,00 | −R$ 2,00 (custo de aquisição) | — |
| Essencial (30 dias, sem renovação automática) | R$ 19,90 | 20 | R$ 8,00 | R$ 10,51 (53%) | R$ 7,72 (39%) |
| Pro (30 dias) | R$ 39,90 | 50 | R$ 20,00 | R$ 17,11 (43%) | R$ 11,52 (29%) |
| Avulso (não vence) | R$ 14,90 | 10 | R$ 4,00 | R$ 9,86 (66%) | R$ 7,62 (51%) |

Fórmula: margem = preço − custo IA − 0,99% × preço − 6% × preço (− 15% × preço, no Google Play).

**Mudanças em relação à proposta anterior:**
- **Teste grátis de 3 para 5 anúncios.** Custa R$ 2 por loja e dá tempo de o lojista postar no Instagram e ver resultado.
- **Plano Máx (R$ 79,90/120) descartado no lançamento.** Com uso total, a margem cai para ~33%, e loja de cidade pequena não publica 120 anúncios por mês.
- **Avulso de 30 por R$ 39,90 descartado:** duplica o Pro. Fica só o avulso de 10.
- **Saldo:** o plano não acumula de um mês para o outro; o avulso não vence. Uso justo: no máximo 5 gerações a cada 10 minutos (já existe no código) e 15 por dia por loja.
- **Créditos atuais a R$ 1,00 cada:** a margem é de ~53%, então podem continuar até a migração para os planos.

### 4.3 Destaque pago dentro do Pediu

- **Não vender enquanto a cidade tiver menos de ~15 lojas.** Com 6 lojas, "destaque" não muda nada para o cliente e irrita os outros lojistas.
- Depois: **2 vagas fixas por cidade**, preço inicial sugerido (estimativa a validar) de R$ 29,90/semana nas cidades vizinhas e R$ 59,90/semana na cidade de ~320 mil. Regra de bolso: o destaque deve custar menos que a margem do lojista nos pedidos extras que ele gera. Meça pedidos com e sem destaque antes de subir o preço.

### 4.4 Lacuna

Nesta rodada não foram verificados os preços de Canva, CapCut, Meta Advantage+ e das ferramentas de IA do iFood e do Goomer. Antes de fixar os preços, compare com o que o lojista já paga (muitos usam Canva grátis).

---

## 5. Tokens: custos, modelos e como medir

### 5.1 Fatos confirmados (página oficial da OpenAI e terceiros que a citam)

- **gpt-5-mini:** desligamento em **11/12/2026**, aviso de 11/06/2026, substituto **gpt-6.1-terra** (página de deprecações da OpenAI). [openai](https://developers.openai.com/api/docs/deprecations) [therouter](https://therouter.ai/blog/openai-gpt5-deprecation-migration-planning-guide/) Alguns blogs citam "gpt-5.6-terra" ou "gpt-5.4-mini": são versões antigas da recomendação. [dev](https://dev.to/aideprecations/what-to-do-before-openai-gpt-5-and-o3-shut-down-on-december-11-2026-fap) [therouter](https://therouter.ai/blog/openai-gpt5-deprecation-migration-planning-guide/) Siga a página oficial.
- **gpt-image-2:** desligamento em **10/02/2027**, aviso de 10/11/2026, substitutos **gpt-image-2.6-sunburst** ou **gpt-image-2.6-flare** (página oficial). [openai](https://developers.openai.com/api/docs/deprecations)
- **Também desligam:** gpt-image-1-mini e gpt-image-1.5 em 01/12/2026; a API de prompts reutilizáveis (v1/prompts) em 30/11/2026 (aidriftline.com); tts-1 e gpt-4o-mini-tts em 06/01/2027 (layer3labs.io); whisper-1 e a família gpt-4o-transcribe em 26/02/2027 (cloudinsight.cc). [layer3labs](https://www.layer3labs.io/guides/openai-deprecated-models) [aidriftline](https://aidriftline.com/blog/openai-gpt-5-o3-retirement/) [openai](https://developers.openai.com/api/docs/deprecations) [cloudinsight](https://cloudinsight.cc/en/blog/openai-model-shutdown-schedule) **Confira se a voz do Pediu usa algum desses.**
- **Preço do gpt-6.1-terra:** US$ 1,00 de entrada, US$ 0,05 de entrada em cache e US$ 5,00 de saída por milhão de tokens; Batch/Flex 50% mais barato; pedidos com mais de 272 mil tokens custam o dobro na entrada (requesty.ai, 04/11/2026; datacamp, lindy e outros). [truefoundry](https://www.truefoundry.com/blog/gpt-6-1-terra) [requesty](https://www.requesty.ai/blog/gpt-6-1-terra-pricing-api) [datacamp](https://www.datacamp.com/blog/gpt-6-1-terra) **A 1ª versão errou:** US$ 0,50/2,50 é o preço de Batch. [emergent](https://emergent.sh/learn/gpt-6-1-terra-pricing)
- **gpt-6-luna:** US$ 0,10/0,50 segundo lindy.ai e neuraltrust.ai; [lindy](https://www.lindy.ai/blog/gpt-6-1-terra) [neuraltrust](https://neuraltrust.ai/blog/gpt-6-1-terra) a 1ª versão dizia US$ 0,05/0,25. Divergência não resolvida (provavelmente Batch de novo).
- **Comparação com Gemini, Claude Haiku e FLUX:** não pesquisada nesta rodada.

### 5.2 Custo por uso (estimativas)

| Uso | Premissa | gpt-6.1-terra | gpt-6-luna |
|---|---|---|---|
| Mensagem do assistente (típica) | 3.000 tokens de entrada + 400 de saída | US$ 0,005 ≈ R$ 0,028 | US$ 0,0005 ≈ R$ 0,003 |
| Mensagem do assistente (pior caso atual) | 8.000 de entrada + 2.000 de saída | US$ 0,018 ≈ R$ 0,10 | US$ 0,0018 ≈ R$ 0,01 |
| Minuto de voz | 3 passos do assistente + transcrição (preço de transcrição **não verificado**; premissa de US$ 0,006/min) | ≈ US$ 0,021 ≈ R$ 0,12 | ≈ US$ 0,008 ≈ R$ 0,04 |
| IA por pedido | 2 mensagens típicas | ≈ R$ 0,06 | ≈ R$ 0,01 |

### 5.3 Modelos recomendados

- **Texto do anúncio:** gpt-6.1-terra (qualidade de texto de marketing importa; custo de R$ 0,03 é irrelevante).
- **Assistente de compras:** teste o gpt-6-luna com 50 conversas reais. Se acertar o cardápio, use-o (10× mais barato); senão, Terra.
- **Imagem:** migre já para gpt-image-2.6 (média), sem esperar fevereiro. Prévia em baixa qualidade só se os lojistas regerarem muito.
- **Cache de prompt:** coloque o texto fixo (instruções, regras, cardápio) **no começo** do prompt. Na entrada em cache, o Terra cobra US$ 0,05 em vez de US$ 1,00 (95% menos). [eesel](https://www.eesel.ai/blog/gpt-6-1-terra-pricing)
- **Batch (50% menos):** só para tarefas que podem esperar (ex.: sugestões semanais de posts). Anúncio sob demanda não combina com Batch.

### 5.4 Como medir e limitar (passo a passo para o Claude Code)

1. **Nova tabela `ai_usage`:** id, loja_id, usuario_id, recurso (anuncio_texto, anuncio_imagem, assistente, voz), modelo, tokens_entrada, tokens_cache, tokens_saida, tokens_raciocinio, custo_usd, custo_brl, request_id, criado_em.
2. **Em `server/ad-generation.ts` e no assistente:** ler `response.usage` de toda chamada e gravar uma linha. Hoje esse campo é descartado.
3. **Tabela de preços em código** (`shared/ai-prices.ts`) com preço por modelo e câmbio, fácil de atualizar.
4. **Orçamentos:** limite diário por cliente (assistente: 30 mensagens/dia; voz: 3 minutos/dia) e por loja (anúncios: 15/dia). Ao estourar, mostrar mensagem amigável.
5. **Reduzir `max_output_tokens` do assistente** de 2.000 para 600. O pior caso cai mais de 60%.
6. **Alertas:** e-mail ao fundador se o custo do dia passar de R$ 20, ou se uma loja ou usuário passar de R$ 2/dia.
7. **No painel da OpenAI:** projeto separado para o Pediu, com orçamento mensal e alertas configurados.
8. **Monitorar desligamentos:** o endpoint `GET /v1/models` traz o campo `shutdown_date` (página oficial). [openai](https://developers.openai.com/api/docs/deprecations) Um script mensal pode avisar.

---

## 6. Motoboy: política e ganhos

### 6.1 Política recomendada

- **O Pediu não fica com nada da entrega.** Manter. Ficar com parte transforma o Pediu em operador logístico: mais receita bruta tributada e mais cara de "empregador".
- **Pisos (taxa mínima cobrada do cliente, 100% do motoboy):**
  - Cidades de 5 a 15 mil: **R$ 8 até 4 km + R$ 1,50/km extra**. Acima do mínimo do iFood (R$ 7,50) e perto do PLP (R$ 8,50). [querobolsa](https://querobolsa.com.br/revista/o-que-e-o-pl-152) [bahialivrenoticias](https://www.bahialivrenoticias.com/2026/09/motoboys-por-app-fazem-paralisacao.html) [ifood](https://entregador.ifood.com.br/ganhos/)
  - Bauru e cidade de ~320 mil: **R$ 10 até 4 km + R$ 2,50/km**. É o que os motoboys de Bauru exigiram em 01/09/2026; pagar isso evita conflito e vira argumento de recrutamento. [96fmbauru](https://96fmbauru.com.br/motoboys-param-nesta-terca-e-reivindicam-taxa-de-r-10-em-bauru)
- **Duas modalidades:** (a) entrega própria da loja, com a loja definindo a taxa, como o código já permite; (b) entregador do Pediu, com piso obrigatório.
- **Distância:** o código usa linha reta, mas a distância real pelas ruas é maior. Mennicken, Lemoy & Caruso (2024, Environment and Planning B) mediram um desvio médio de 1,273 em cidades europeias; Love et al. (1988) acharam 1,3 em malhas urbanas de Ontário; Boscoe, Henry & Zdeb (2012, The Professional Geographer) acharam 1,417 nos EUA. Aplique fator 1,3 sobre a linha reta ou use rota real (seção 10).

### 6.2 Ganho líquido estimado do motoboy

Premissas: custo da moto de R$ 0,40/km para tudo junto (combustível, manutenção, pneu e depreciação). A OtimizaRota (07/11/2026) chega a esse número com gasolina a R$ 6,48 (média ANP do fim de outubro/2026), o que já dá mais de R$ 0,25/km só de combustível numa moto de 25 km/l; o rotapro.app calcula R$ 0,38/km. Também: 6 km rodados por entrega (ida e volta) na cidade pequena e 8 km na grande; DAS-MEI de R$ 86,05/mês para serviços em 2026 (R$ 81,05 de INSS, que é 5% do salário mínimo de R$ 1.621, + R$ 5,00 de ISS, segundo infinitepay.io e o Blog Santander); 26 dias/mês.

| Cenário | Entregas/dia | Taxa média | Gorjeta/dia | Bruto/dia | Custo moto/dia | Líquido/dia | Líquido/mês (−DAS) |
|---|---|---|---|---|---|---|---|
| Cidade de 6.700 hab. (meio período) | 7 | R$ 8,50 | R$ 4 | R$ 63,50 | R$ 16,80 | R$ 46,70 | ≈ R$ 1.128 |
| Vizinhas (5–15 mil) | 12 | R$ 9,00 | R$ 6 | R$ 114 | R$ 28,80 | R$ 85,20 | ≈ R$ 2.129 |
| Cidade de ~320 mil | 20 | R$ 11,50 | R$ 10 | R$ 240 | R$ 64 | R$ 176 | ≈ R$ 4.490 |

Fórmula: líquido/dia = entregas × (taxa − km × 0,40) + gorjeta. **Leitura:** na cidade-piloto, ser entregador do Pediu é renda complementar, não emprego. Diga isso com honestidade ao recrutar.

---

## 7. Contas por pedido e cenários

### 7.1 Custo do lojista por pedido (pago online, acima da franquia)

| Pedido (produtos) | Pediu (7% + 0,99%) | iFood Básico (12% + 3,2%) | iFood Entrega (23% + 3,2%) | 99Food própria (10,9% + 3,2%) | Anota AI (R$ 99,99 ÷ 100 pedidos + ~1% PIX, estimativa) |
|---|---|---|---|---|---|
| R$ 30 | R$ 2,40 | R$ 4,56 | R$ 7,86 | R$ 4,23 | R$ 1,30 |
| R$ 50 | R$ 4,00 | R$ 7,60 | R$ 13,10 | R$ 7,05 | R$ 1,50 |
| R$ 80 | R$ 6,39 | R$ 12,16 | R$ 20,96 | R$ 11,28 | R$ 1,80 |

O iFood ainda cobra mensalidade (R$ 110 ou R$ 150) acima de R$ 1.800/mês. [brendi](https://brendi.com.br/blog/taxas-ifood-2026/) [brendi](https://brendi.com.br/blog/porcentagem-taxa-ifood-2026/) O iFood Entrega inclui o entregador; os demais, não. [brendi](https://brendi.com.br/blog/planos-ifood-taxas-2026/) O Anota AI não traz clientes novos.

### 7.2 Custos fixos mensais (agora cotados)

Fontes do levantamento de 29/11/2026: Render Starter US$ 7 e Standard US$ 25 (espelho da página de preços e sites de terceiros); Supabase Pro US$ 25 com US$ 10 de crédito de computação, Small ~US$ 15 e Medium ~US$ 60 (supabase.com); Expo EAS grátis (15 builds Android/mês), Starter US$ 19 (docs do Expo); Google Play US$ 25 uma vez; Apple US$ 99/ano; Google Maps com 10 mil geocodificações grátis/mês e depois US$ 5 por mil; Mapbox com 100 mil grátis/mês; contador online de R$ 159 (Agilize) a R$ 249 (Meu Contador Online, página de Bauru), com Contabilizei a R$ 225. [contabilizei](https://www.contabilizei.com.br/quanto-custa-contabilizei/) [nacao](https://nacao.digital/blog/contabilidade-online/) [superapp](https://superapp.dev/blog/expo-pricing) [shiply](https://shiply.now/blog/render-pricing-what-you-pay) [mapatlas](https://mapatlas.eu/blog/google-maps-api-pricing-2026) [supabase](https://supabase.com/pricing) [supabase](https://supabase.com/docs/guides/platform/manage-your-usage/compute) [adalo](https://studio.adalo.com/blog/cost-to-publish-an-app) [meucontadoronline](https://www.meucontadoronline.com.br/lp/escritorio-de-contabilidade/sao-paulo/bauru/) [mapbox](https://www.mapbox.com/geocoding/evaluation)

| Item | Piloto (6.700 hab.) | Com vizinhas | Com cidade de ~320 mil |
|---|---|---|---|
| Render | R$ 39 (Starter) | R$ 139 (Standard) | R$ 277 (2× Standard) |
| Supabase | R$ 139 (Pro) | R$ 166 (Pro + Small) | R$ 471 (Pro + Medium) |
| Expo EAS | R$ 0 | R$ 105 | R$ 105 |
| Apple (rateado) | R$ 0 | R$ 46 | R$ 46 |
| Mapas | R$ 0 (cota grátis) | R$ 0 | R$ 100 (estimativa) |
| Domínio e e-mail (estimativa, não cotado) | R$ 40 | R$ 40 | R$ 40 |
| Contador | R$ 230 | R$ 249 | R$ 500 (escritório tradicional) |
| Marketing e deslocamento (estimativa) | R$ 50 | R$ 600 | R$ 2.000 |
| Suporte e imprevistos (estimativa) | — | R$ 55 | R$ 461 |
| **Total** | **≈ R$ 500** | **≈ R$ 1.400** | **≈ R$ 4.000** |

### 7.3 Cenários mensais (estimativas)

Premissas: ticket de R$ 45 em produtos (premissa não verificada; confirmar no piloto); 50% dos pedidos pagos offline; imposto de 6% (Anexo III); INSS de 11% sobre pró-labore de 28% da receita; IA de R$ 0,06 por pedido; 25% das lojas no plano Essencial usando a cota inteira.

| Linha | 6.700 hab.: 6 lojas × 60 pedidos | Vizinhas: 30 lojas × 80 | ~320 mil: 80 lojas × 120 |
|---|---|---|---|
| Pedidos cobrados por loja | 30 | 50 | 90 (bate o teto) |
| Comissão por loja | R$ 94,50 | R$ 157,50 | R$ 199,00 (teto) |
| Comissão total | R$ 567 | R$ 4.725 | R$ 15.920 |
| Planos de IA | R$ 30 | R$ 149 | R$ 398 |
| **Receita bruta** | **R$ 597** | **R$ 4.874** | **R$ 16.318** |
| Imposto (6%) | −R$ 36 | −R$ 292 | −R$ 979 |
| INSS do pró-labore | −R$ 18 | −R$ 150 | −R$ 503 |
| IA dos anúncios | −R$ 12 | −R$ 60 | −R$ 160 |
| IA por pedido | −R$ 22 | −R$ 144 | −R$ 576 |
| PIX das cobranças offline | −R$ 3 | −R$ 25 | −R$ 83 |
| Custos fixos | −R$ 500 | −R$ 1.400 | −R$ 4.000 |
| **Resultado (antes do pró-labore)** | **≈ R$ 6** | **≈ R$ 2.803** | **≈ R$ 10.017** |

**Leitura:** a cidade-piloto é laboratório, não negócio. O teto de R$ 199 custa caro na cidade grande: sem ele, a comissão seria R$ 22.680. Revise o teto para R$ 249 quando houver mais de 30 lojas acima de 100 pedidos.

**Ponto de equilíbrio (80 pedidos/loja):** margem de ~R$ 145 por loja/mês (R$ 157,50 − imposto − IA − PIX + plano de IA). Para cobrir os fixos de R$ 1.400, são precisas **~10 lojas**. Para cobrir os fixos mais R$ 3.500 de pró-labore, **~34 lojas**. A proposta anterior dizia 26 lojas; a diferença vem dos fixos agora cotados e do INSS.

Se a empresa cair no Anexo V (15,5%, sem Fator R), o resultado das vizinhas cai ~R$ 460/mês. [contabilidade](https://contabilidade.com/blog/quanto-uma-empresa-de-intermediacao-de-negocios-paga-de-imposto-veja-a-tributacao-como-autonomo-simples-nacional-e-lucro-presumido/)

---

## 8. Pagamentos e Banco Central

**Fatos:**
- O PIX no Checkout do Mercado Pago custa **0,99%**, cai "na hora" e não tem mensalidade (página oficial do Checkout do Mercado Pago: "No Pix, a taxa é de 0,99%"). A página do Link de pagamento ressalva que alguns vendedores recém-cadastrados não podem receber na hora e recebem em 7 dias.
- Segundo o blog oficial do Mercado Pago (2026), o split funciona com PIX, cartão e boleto no Checkout Pro, Transparente e Bricks. [mercadopago](https://www.mercadopago.com.br/blog/split-pagamento-marketplace-servicos-beleza) [mercadopago](https://www.mercadopago.com.br/blog/split-de-pagamento-dividir-comissoes-automaticamente) A comissão é definida por `marketplace_fee` (Pro) ou `application_fee` (Transparente). [mercadopago](https://www.mercadopago.com.br/blog/split-pagamento-marketplace-servicos-beleza) [mercadopago](https://www.mercadopago.com.br/blog/split-pagamento-complexo-marketplace) Cada loja vincula a conta por OAuth. [mercadopago](https://www.mercadopago.com.br/blog/split-pagamento-complexo-marketplace) O split **opera com saldo entre contas Mercado Pago**, ou seja, a loja precisa ter conta Mercado Pago. [mercadopago](https://www.mercadopago.com.br/blog/split-de-pagamento-dividir-comissoes-automaticamente)

**Regras (fontes de terceiros, confirmar com advogado):**
- Receber o valor total e repassar depois pode ser enquadrado como participação em arranjo de pagamento (Circular 3.682/2013, segundo aurumlegacy.com.br). [aurumlegacy](https://www.aurumlegacy.com.br/blog/gateway-split-payment-marketplace)
- A Resolução BCB 494/2025 acabou com a dispensa de autorização por volume para instituições de pagamento (celcoin.com.br; kontamais.com). [celcoin](https://celcoin.com.br/articles/split-de-pagamento-para-fintechs/) [kontamais](https://kontamais.com/blog/split-de-pagamento-marketplace-comparativo)
- Marketplaces devem passar o split por instituições autorizadas e não guardar saldo de vendedores em conta própria (celcoin.com.br). [celcoin](https://celcoin.com.br/articles/conciliar-split-pagamentos-contabilidade-repasses/)

**O que fazer:**
1. Migrar o PIX online para o split 1:1 do Mercado Pago, com a tabela de repasses virando só conciliação.
2. Durante o piloto (sem PIX real ainda), não aceitar PIX online de lojas sem conta Mercado Pago vinculada.
3. Alternativas com split (Asaas, Pagar.me, Efí, Iugu, Stripe Connect, PagBank): **não cotadas nesta rodada**. Segundo terceiros, o Pix custa 0,99% no Pagar.me, 1,19% no Stripe e na Efí, e o Pix no Stripe é só por convite. [fwctecnologia](https://fwctecnologia.com/en/blog/post/payment-gateways-brazil-comparison-2026) [dardo](https://dardo.studio/pt/blog/gateway-de-pagamento/) Fique no Mercado Pago, que já está integrado.

---

## 9. Riscos legais, fiscais, trabalhistas e de lojas de apps

| Risco | Situação (fato, com data) | O que fazer |
|---|---|---|
| Google Play e créditos de IA | A política exige Google Play Billing para conteúdo e serviços digitais **usados no app**. Comida e entrega estão isentas. [kryait](https://kryait.com/blog/como-ganhar-dinheiro-com-um-app) Só fica de fora o que é consumido **apenas fora** do app e não pode ser acessado nele (Central de Ajuda do Play Console). [google](https://support.google.com/googleplay/android-developer/answer/10281818?hl=pt) [google](https://support.google.com/googleplay/android-developer/answer/18265346?hl=pt) Não achei exceção explícita para publicidade. | Vender planos no **painel web do lojista** (fora da Play Store), por PIX, sem botão nem link de compra no app Android. Divulgar por WhatsApp e e-mail, o que a política permite. [google](https://support.google.com/googleplay/android-developer/answer/10281818?hl=pt) Alternativa: Google Play Billing a 15% |
| Escolha de faturamento no Brasil | A Ajuda do Play Console lista o Brasil no programa de escolha de faturamento do usuário, com taxa 4 pontos menor (ex.: 15% → 11%). A 1ª versão dizia que não estava disponível: **corrigido**. As novas taxas globais chegam ao "resto do mundo" em 30/09/2027 (kryait.com) [google](https://support.google.com/googleplay/android-developer/answer/13821247?hl=pt-BR) [google](https://support.google.com/googleplay/android-developer/answer/11131145?hl=pt-BR) [kryait](https://kryait.com/blog/como-ganhar-dinheiro-com-um-app) | Só considerar se for vender dentro do app |
| Apple | Acordo com o CADE: desde o iOS 26.5, os apps podem oferecer pagamento alternativo ou link para o site (página da Apple citada por kryait.com) [kryait](https://kryait.com/blog/como-ganhar-dinheiro-com-um-app) | iOS depois; mesma estratégia web |
| MEI | Limite de R$ 81.000/ano em 2026 (Portal do Empreendedor, via infinitepay e outros). O PLP 186/26 propõe R$ 110 mil em 2027, ainda não aprovado (loggi.com). O CNAE 7490-1/04 (intermediação) **não é permitido ao MEI** [infinitepay](https://www.infinitepay.io/blog/limite-faturamento-mei-2026) [loggi](https://www.loggi.com/conteudos/empreendedorismo/limite-faturamento-mei/) [contabilidade](https://contabilidade.com/blog/cnae-7490104-atividades-de-intermediacao-e-agenciamento-de-servicos-e-negocios-em-geral-exceto-imobiliarios-simples-nacional-fator-r-e-abertura-de-empresa/) | Abrir ME no Simples Nacional; avaliar com o contador também o CNAE 6319-4/00 (portais) |
| Simples Nacional | O CNAE 7490-1/04 cai no Anexo III (a partir de 6%) se o Fator R for ≥ 28%; senão, no Anexo V (a partir de 15,5%) [contabilidade](https://contabilidade.com/blog/quanto-uma-empresa-de-intermediacao-de-negocios-paga-de-imposto-veja-a-tributacao-como-autonomo-simples-nacional-e-lucro-presumido/) | Pró-labore de ≥ 28% da receita; ISS vem dentro do DAS |
| Base do imposto | Sem split, o dinheiro do lojista passa pela conta do Pediu e pode ser tratado como receita | Split + nota fiscal de serviço ao lojista **só sobre a comissão** |
| Reforma tributária | A LC 214/2025 prevê split de IBS/CBS na liquidação, com implantação gradual (celcoin.com.br) [celcoin](https://celcoin.com.br/articles/como-usar-baas-marketplaces-varejo/) | Acompanhar com o contador em 2027 |
| Vínculo do entregador | PLP 152/2025 fora de pauta desde 14/04/2026, sem votação; votação talvez só em 2027 (Folha Vitória, 29/11/2026; genesis.pro.br). STF Tema 1.291 sem voto de mérito; retirado da pauta em 24–25/06/2026 e não chamado em 27/08/2026 (advreview; mixvale, 11/11/2026). A Reclamação 64.018 (Rappi, entregador) está no mesmo calendário [folhavitoria](https://www.folhavitoria.com.br/economia/delivery-sem-regra/) [genesis](https://genesis.pro.br/blog/regulamentacao-trabalho-aplicativos-delivery-restaurante) [advreview](https://advreview.com/blog/motorista-de-aplicativo-vinculo-emprego-stf) [gigu](https://gigu.app/br/blog/vinculo-empregaticio-motorista-app-stf) [mixvale](https://www.mixvale.com.br/2026/11/11/motorista-de-aplicativo-tem-vinculo-de-emprego-stf-ainda-nao-decidiu/) | Não exigir exclusividade, turno ou meta; permitir recusar sem punição; bloqueio só com motivo escrito e direito de resposta; preço transparente; 100% da taxa ao motoboy; termo de intermediação, não de trabalho |
| Motofrete | A Lei 12.009/2009 exige, entre outros, 21 anos, 2 anos de CNH A e curso especializado (vidademotorista.com.br). SP isentou o curso e o exame para motoboys em 03/2026 (Correio do Estado). [correiodoestado](https://correiodoestado.com.br/mix/governo-confirma-isencao-que-motoboys-tanto-queriam/) [vidademotorista](https://vidademotorista.com.br/como-ser-entregador-ifood/) Lei de Bauru 6.324/2013: não reverificada | Pedir CNH A, foto do certificado do curso e CRLV no cadastro; em Bauru, verificar o registro municipal |
| Seguro | O iFood oferece seguro de até R$ 120 mil (ganherecompensa.com.br) [ganherecompensa](https://ganherecompensa.com.br/blog/motoboy-uber-ifood-comparativo-ganhos-entregar-2026) | Cotar seguro de acidentes pessoais por entrega antes de Bauru |
| CDC e LGPD | Não pesquisado nesta rodada | Termos: Pediu como intermediário, loja responsável pelo produto, regras de reembolso e taxas mostradas antes de pagar. Privacidade: localização só durante o pedido ou a entrega, prazo de guarda e base legal |

---

## 10. Roteiro de implementação no app (prioridade)

1. **Semana 1 (até 10/12):** trocar `gpt-5-mini` → `gpt-6.1-terra` em todos os pontos; testar o assistente, a voz e os anúncios; reduzir `max_output_tokens` para 600.
2. **Semana 1–2:** tabela `ai_usage` + leitura do `usage` + limites diários + alerta de custo.
3. **Semana 2–3:** migrar imagem para `gpt-image-2.6` (média); checar se a voz usa whisper/TTS que serão desligados.
4. **Dezembro:** split do Mercado Pago (OAuth por loja, `marketplace_fee`), em sandbox.
5. **Janeiro:** regra de comissão global de 7%, franquia de 30 e teto de R$ 199 em `server/domain/finance.ts`; lançar comissão também para pedidos offline; cobrança semanal e pausa automática.
6. **Janeiro:** painel web do lojista para comprar planos de IA; remover a compra por PIX do app Android antes de publicar.
7. **Fevereiro:** piso de entrega por cidade em `serviceability.ts` + fator 1,3 sobre a linha reta.
8. **Depois de 15 lojas:** destaque pago.

## 11. Roteiro de validação (piloto até 31/01/2027)

**Com lojistas (meta: 6 lojas ativas, 3 dizendo "pagaria"):**
- Quantos pedidos por delivery você faz por semana hoje? Quanto chega por WhatsApp?
- Quanto você paga hoje para entregar (motoboy próprio, diária)?
- Se o Pediu trouxer 20 pedidos novos por mês, 7% acima de 30 pedidos é justo? E R$ 1,50 por pedido?
- Você posta no Instagram? Pagaria R$ 19,90 por 20 artes por mês?

**Com motoboys (meta: 3 cadastrados, 1 disponível no jantar todos os dias):**
- Quanto você cobra hoje por entrega na cidade? R$ 8 até 4 km é bom?
- Em que horários você toparia ficar disponível?
- Tem CNH A há 2 anos, curso de motofrete e MEI?

**Metas do piloto:** ≥ 60 pedidos/loja/mês em 3 lojas; ticket médio real medido; ≥ 30% dos pedidos pagos online; custo de IA < R$ 0,10 por pedido.

---

## 12. Avaliação da proposta anterior

| Item | Decisão | Motivo |
|---|---|---|
| 90 dias grátis | **Manter**, alinhado ao fim do desafio (31/01/2027) | Reduz a barreira; não há receita para tributar ainda |
| 7% acima de 30 pedidos, teto R$ 199 | **Manter** | Metade do iFood; franquia empata com a isenção do iFood |
| Vale para dinheiro e cartão | **Manter** | Senão, a loja foge do online |
| Cobrança mensal + pausa em 10 dias | **Mudar** para semanal + compensação no split + pausa em 7 dias | Menos calote |
| Passes Básico, Pro e Máx; avulsos de 10 e 30 | **Mudar:** Essencial e Pro; avulso de 10; Máx e avulso de 30 descartados | Margem e simplicidade |
| 3 anúncios grátis | **Mudar** para 5 | Custo de R$ 2 por loja; teste mais real |
| Venda de créditos por PIX dentro do app | **Descartar** | Viola a política do Google Play para bens digitais usados no app [google](https://support.google.com/googleplay/android-developer/answer/18265346?hl=pt) |
| Cliente sem taxa | **Manter** | Concorrência com o WhatsApp |
| Motoboy com 100% e pisos | **Manter** | Confirmado pelo iFood oficial e pela pauta de Bauru |
| Custo por anúncio R$ 0,30/0,25, planejamento R$ 0,40 | **Manter os R$ 0,40**; real ~R$ 0,28 | Terra é mais caro no texto, mas a imagem domina o custo |
| Preço do gpt-6.1-terra (US$ 0,50/2,50) | **Corrigir** para US$ 1/5 | Era o preço de Batch [emergent](https://emergent.sh/learn/gpt-6-1-terra-pricing) |
| GPT Image 2.5 a US$ 0,013 | **Descartar** | Fonte contraditória |
| Faturamento alternativo "indisponível no Brasil" | **Corrigir** | A Ajuda do Google lista o Brasil no piloto [google](https://support.google.com/googleplay/android-developer/answer/13821247?hl=pt-BR) |
| Fixos de R$ 500 / 1.400 / 4.000 "chutados" | **Manter os valores**, agora com cotação | Render, Supabase, EAS e contador cotados |
| Equilíbrio de 26 lojas | **Corrigir** para ~34 lojas (com R$ 3.500 de pró-labore) | Fixos e INSS incluídos |
| MEI | **Descartar** | CNAE de intermediação não é permitido [cnaebrasil](https://www.cnaebrasil.com.br/cnae/7490-1-04/) |

---

## Caveats

- **Google Drive:** a busca por "Pediu" não achou documentos do projeto (só arquivos de outros temas), então a pesquisa de validação com 37 pessoas não pôde ser usada. \[Google Drive\]
- **Ficaram de fora nesta rodada** (o orçamento de busca acabou): Goomer, Cardápio Web, Saipos, Aiqfome, Delivery Much e Rappi; dados de restaurantes por habitante e pedidos por loja em cidades pequenas (Abrasel/IBGE); preços de Canva, CapCut e Meta; Gemini, Claude e FLUX; tarifas de split de Asaas, Pagar.me, Efí e Iugu; CDC e LGPD. Os cenários usam premissas rotuladas; o piloto deve substituí-las por dados reais.
- **Fontes secundárias:** vários números "oficiais" (iFood, 99Food, OpenAI, Supabase, Render) vieram de terceiros que citam a página oficial, porque a página não pôde ser aberta diretamente. As fontes estão nomeadas, com data, em cada seção.
- **Regulação em aberto:** PLP 152/2025 e Tema 1.291 podem mudar o piso e os encargos em 2027. [mixvale](https://www.mixvale.com.br/2026/11/11/motorista-de-aplicativo-tem-vinculo-de-emprego-stf-ainda-nao-decidiu/) Por isso o modelo deixa 100% da entrega com o motoboy: uma regra nova pesa menos sobre o Pediu.
- Este relatório não substitui parecer de contador e advogado, principalmente sobre CNAE, Fator R e Banco Central.