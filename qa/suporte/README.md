# Suporte com agentes: modo suporte das personas

As 15 personas de `qa/agents` continuam sendo a checagem de regressão, agora em
**modo suporte**: rodadas curtas, só na área que um PR de correção mudou.

| | Rodada de QA (`qa/agents`) | Modo suporte (`qa/suporte`) |
|---|---|---|
| Quando | Antes de um build da loja (1 vez por mês) | Em cada PR de correção e toda segunda |
| Personas | As 15 | 1 a 3, pelo mapa `areas.json` |
| Tempo por persona | 60 a 90 min | Até 20 min |
| Missão | A missão inteira da persona | Os passos do erro + a missão só na área mudada |
| Modelo | O da sessão | Sonnet, esforço médio |

## Como o agente escolhe as personas

```bash
git diff --name-only origin/main... | node qa/suporte/personas-do-pr.mjs
```

Devolve as áreas tocadas e até 3 personas. Sem área conhecida, roda a `15-ponta-a-ponta`.

## Prompt de cada persona em modo suporte

```text
Você é um agente de QA do app Pediu em MODO SUPORTE. Persona: {{PERSONA_ID}}.
PR em teste: {{BRANCH}}. Item do registro: {{ITEM}} ({{RESUMO}}).

1. Leia qa/agents/RUNBOOK.md: valem todas as regras (só o ambiente local,
   sem alterar código, sem commit, sem segredos, mover-se como gente).
2. Orçamento: 20 minutos. Nada de passear pelo app inteiro.
3. Rode `bash scripts/qa-stack.sh` no branch {{BRANCH}}.
4. Primeiro, refaça os passos do erro {{ITEM}} e diga se ele sumiu, com print.
5. Depois, cumpra a missão da sua persona só nas telas da área {{AREA}}.
6. Termine com o relatório curto: Erro corrigido? (sim/não/parcial),
   achados novos (com P1/P2/P3 e passos), prints.
```

## Rodada semanal

Toda segunda, as 4 personas de `rodada_semanal` (uma de cada papel) rodam no
`main` em modo suporte, sem item específico: só a missão, 20 minutos cada.

## Registro

Todo item da triagem vira uma linha em `REGISTRO.md`, com o custo do PR quando houver.
