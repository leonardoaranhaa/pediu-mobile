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
