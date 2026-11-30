# QA com 15 agentes em nuvem

Quinze sessões do Claude Code na nuvem, cada uma uma "pessoa" diferente
(`personas.json`), usando o app inteiro numa cópia local e isolada do Pediu
dentro do próprio contêiner. Nenhuma toca produção.

| Arquivo | Para quê |
|---|---|
| `scripts/qa-stack.sh` | Sobe Postgres + API + web e semeia lojas, cardápios, motoboys e pedidos |
| `scripts/qa-world.mjs` | Gera `.qa/world.json` com os logins semeados |
| `qa/agents/lib.cjs` | Navegador (Playwright) para agir como pessoa e tirar prints |
| `qa/agents/personas.json` | As 15 pessoas: papel, aparelho, tema, missão e foco |
| `qa/agents/RUNBOOK.md` | Regras, passo a passo e formato do relatório |
| `qa/agents/consolidate.mjs` | Junta os 15 relatórios num `SUMMARY.md` priorizado |
| `qa/agents/collect-feedback.mjs` | Junta o feedback ao vivo (`[[FEEDBACK]]`) num `feedback.jsonl` e num placar por persona |

## O que cada agente faz

- **Mexe como gente:** toque com o dedo (com imprecisão de poucos pixels),
  digitação tecla por tecla, deslizar, segurar, voltar do Android, girar a
  tela, sair e voltar ao app, fechar e reabrir, perder a internet — e erra de
  propósito pelo menos uma vez. Rota direta só para simular notificação/link.
- **Valida como a Google Play:** em toda tela roda `playAudit`, com os mesmos
  critérios do relatório de pré-lançamento (alvo de toque ≥ 48dp, rótulos para
  TalkBack, contraste 4,5:1 / 3:1, crashes, erros de servidor, abertura lenta);
  confere a qualidade básica de app Android (voltar, girar, segundo plano,
  permissões no momento certo) e as políticas da loja (excluir conta,
  política de privacidade, dados pedidos, bens digitais × Play Billing,
  denúncia de conteúdo). O `SUMMARY.md` traz uma seção "Prontidão Google Play".

- **Dá feedback ao vivo:** a cada tela ou etapa registra, na voz da persona,
  o que agradou (👍), o que irritou (👎) e o que deixou em dúvida (🤔), com
  `me.feedback(...)`, e repete a linha `[[FEEDBACK]]` na própria mensagem.

## Feedback em tempo real

Durante a rodada, o orquestrador lê só as mensagens novas de cada sessão
(`list_events` com `after_id`), passa as linhas `[[FEEDBACK]]` por
`node qa/agents/collect-feedback.mjs qa/reports/<rodada>` e grava cada
feedback na página ao vivo "Pediu QA ao vivo" (dashboard com placar por agente
e o feed filtrável). Coleta a cada ~10 minutos enquanto houver agente rodando.

## O que os agentes não substituem

- **Os 12 testadores do teste fechado.** Conta pessoal nova na Play Console
  precisa de 12 pessoas reais, com conta Google, instalando pela Play Store e
  inscritas por 14 dias seguidos antes de pedir acesso à produção. Agentes não
  contam e contas falsas violam as regras da Google (risco de banir a conta de
  desenvolvedor). Use os agentes para chegar ao teste fechado com o app limpo.
- **O relatório de pré-lançamento real.** Ele roda sozinho em aparelhos Android
  físicos do Google quando um AAB sobe para uma faixa de teste. Os agentes
  testam a versão web do mesmo código: pegam a maior parte dos problemas antes,
  mas travamentos nativos (ANR), câmera e GPS reais só aparecem lá ou num
  aparelho.

## Rodada

1. **Piloto:** lance só uma persona (ex.: `02-cliente-noturno-temas`), confira
   se o ambiente sobe e se o relatório vem no formato certo.
2. **Rodada completa:** lance as 15 (uma sessão por persona, a partir do
   mesmo commit). Cada sessão leva ~10 min de preparo + 60–90 min de teste.
3. **Coleta:** salve a última mensagem de cada sessão em
   `qa/reports/<AAAA-MM-DD>/<persona>.md` e rode
   `node qa/agents/consolidate.mjs qa/reports/<AAAA-MM-DD>`.
4. **Triagem:** confirme os P0/P1 reproduzindo localmente antes de corrigir.

O orquestrador (uma sessão do Claude Code) cria as sessões com
`create_session` passando `source_url` do repositório, `source_revision` com o
**nome do branch** testado (hash curto de commit não é aceito) e o prompt abaixo, e acompanha com `list_sessions` /
`list_events`.

## Prompt de cada agente

```text
Você é um agente de QA do app Pediu. Persona: {{PERSONA_ID}}.

1. Leia qa/agents/RUNBOOK.md e siga à risca (especialmente as regras: só o
   ambiente local, sem alterar código, sem commit/push/PR, sem segredos).
2. Sua persona está em qa/agents/personas.json, id "{{PERSONA_ID}}".
3. Rode `bash scripts/qa-stack.sh`, depois cumpra a missão da persona usando
   qa/agents/lib.cjs, olhando cada print que tirar.
4. Termine com o relatório no formato do RUNBOOK como sua última mensagem.
```

## Custo e cuidado

São 15 sessões longas rodando ao mesmo tempo: o custo é de ~15 sessões de
1–2 h cada. Rode o piloto antes e só depois a rodada completa. Para uma
rodada menor, escolha 5 personas (ex.: 01, 02, 10, 13, 15).
