# Relatório QA: 06-cliente-acessibilidade

**Persona:** Marcos, 39, baixa visão, fonte grande e leitor de tela · **Dispositivo:** phone (fonte 1,5x) · **Tema:** dark/classic
**Cobertura:** Reconferi só R4-27 e R5-05, na versão `321aa98`, logado (Cliente 2) e como visitante. Os passos foram: no Início, deslizar até "Pratos perto de você", tocar em "X-Burguer da Loja Simulada 2", rolar a folha e marcar "Bem passado". Não fiz a missão completa. O `qa-stack.sh` deu o erro "Failed to get the SHA-1" no web, então subi o web com o comando alternativo. A API e os dados do script funcionaram.

## Achados
Nenhum achado novo.

## Reverificação de correções
- **R4-27: confirmado.** O quadro da foto da folha aberta pelo Início está escuro, sem o bloco creme. · `.qa/shots/marcos-r5b-visitante/06-visitante-03-folha-xburguer.png`
- **R5-05: confirmado.** Logado e visitante, os cartões "Ao ponto", "Bem passado", "Bacon", "Cheddar", "Ovo" e "Cebola crispy" ficam com fundo escuro rgb(43,32,24) e texto claro rgb(255,244,232), contraste de cerca de 14:1. A opção marcada fica com borda rosa e fundo vinho. O playAudit não apontou contraste baixo nas opções. Só apontou o emoji 🍔 da foto (1,53:1), que é decoração e não conta. · `.qa/shots/marcos-r5b-visitante/08-visitante-05-bem-passado-marcado.png`, `.qa/shots/marcos-r5b-logado/04-logado-05-bem-passado-marcado.png`

## Prontidão Google Play
- **Pré-lançamento:** 2 telas auditadas (folha do produto pelo Início, logado e visitante) · alvos <48dp: 0 · sem rótulo: 0 · contraste: 0 reais (só o emoji decorativo) · crashes: 0. O console mostrou um 401 em getMe ao abrir o app antes do login, o que é esperado. A primeira abertura do Início levou 13 s (`slow-open`) logo depois de o Metro empacotar o app, então isso é incerto.
- **Core app quality:** voltar, girar e segundo plano não testados (fora do escopo desta reconferência) · permissões: nenhuma pedida no caminho.
- **Políticas:** não verificadas nesta rodada.

## O que funcionou bem
- A folha do produto aberta pelo Início agora tem a mesma aparência que pela Busca: toda escura e legível.
- O estado marcado é bem visível, e os rótulos do carrossel são completos, por exemplo "X-Burguer da Loja Simulada 2, Loja Simulada 2, 15–25 min, R$ 27,90".

```json
{"persona":"06-cliente-acessibilidade","commit":"321aa98","completed":true,"rechecks":[{"id":"R4-27","result":"confirmado"},{"id":"R5-05","result":"confirmado"}],"findings":[],"play":{"screens":2,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":null,"rotateOk":null,"resumeOk":null,"deleteAccount":null,"privacyPolicy":null,"digitalPurchases":[],"ugcReport":null,"dataCollected":[]}}
```