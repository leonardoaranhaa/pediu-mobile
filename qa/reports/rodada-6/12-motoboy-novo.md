# Relatório QA — 12-motoboy-novo

**Persona:** Kelvin, 23, quer começar a entregar · **Dispositivo:** small-phone (360×740) · **Tema:** light/sunset · **Commit testado:** `41c1bd5`
**Cobertura:** Só reconferi o R5-06, com gestos e print. Caminho:
1. Abri o app pela primeira vez e toquei em Pular na apresentação.
2. Perfil › Criar conta › Motoboy, com telefone 11987654321. O campo formatou sozinho para "(11) 98765-4321".
3. Caí no Cadastro de motoboy. O campo TELEFONE já veio preenchido e formatado.
4. Toquei em Voltar e fui em Perfil › Termos e privacidade › Exportar meus dados › Ver meus dados.

Não fiz a missão completa: não enviei documentos e não houve aprovação nem corrida.

Ambiente: o primeiro `qa-stack.sh` falhou com "Failed to get the SHA-1". Na nova tentativa, depois que o limite renovou, ele subiu sozinho: o próprio script refez o Metro com `--clear`. Abri o app só com `go("/")`. O resto foi tudo por toque e digitação.

Diferença em relação à rodada 5: lá o telefone entrou no cadastro de motoboy. Aqui ele entrou ao criar a conta, e o cadastro de motoboy já trouxe o número. O dado que Ver meus dados mostra é o mesmo nos dois caminhos.

## Achados
Nenhum problema novo.

## Reverificação de correções
- R5-06: confirmado. Ver meus dados mostra "Telefone (11) 98765-4321", no mesmo formato do cadastro. · `.qa/shots/kelvin6/11-10-ver-meus-dados-telefone.png`

## Prontidão Google Play
- **Pré-lançamento:** 6 telas auditadas (criar conta, criar conta motoboy, cadastro de motoboy, perfil motoboy, termos e privacidade, ver meus dados) · alvos <48dp: 0 · sem rótulo: 0 · contraste: 0 · crashes: 0. No console, só o 401 de `getMe` antes do login (esperado) e um `slow-open` de 14,9 s na primeira abertura, quando o Metro ainda estava compilando.
- **Core app quality:** voltar ok (o Voltar do cadastro leva ao Perfil) · girar não testado · segundo plano/reabrir ok (fechei e reabri várias vezes e a sessão e o cadastro continuaram lá) · permissões não testadas
- **Políticas:** excluir conta em Perfil › Excluir minha conta e em Termos e privacidade · privacidade em Perfil › Termos e privacidade e nos links do cadastro · dados pedidos nesta rodada: nome, e-mail, telefone, senha (a tela de cadastro também pede CNH, PIX, área, horários e fotos) · bens digitais: nenhum visto · denúncia de conteúdo: fora do caminho

## O que funcionou bem
- O telefone é formatado enquanto digito, e o mesmo formato aparece no cadastro de motoboy e em Ver meus dados.
- O número que pus ao criar a conta já veio no cadastro de motoboy, sem precisar digitar de novo.

```json
{"persona":"12-motoboy-novo","completed":true,"rechecks":[{"id":"R5-06","result":"confirmado"}],"findings":[],"play":{"screens":6,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":null,"resumeOk":true,"deleteAccount":"Perfil › Excluir minha conta; Perfil › Termos e privacidade","privacyPolicy":"Perfil › Termos e privacidade; links no cadastro","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","telefone","senha"]}}
```

`git rev-parse --short HEAD` → `41c1bd5`