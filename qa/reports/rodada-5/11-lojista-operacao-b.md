# Relatório QA: 11-lojista-operacao (rodada 5, reconferência curta)

As duas correções se confirmaram: R4-16 e R4-03 estão certas na aba Pedidos da lojista e também quando ela entra pelo atalho Pedidos do Início. Não encontrei nenhum problema novo.

**Persona:** Seu Jorge, tablet, modo escuro, tema Onda · **Commit testado:** `321aa98`

**Como testei:**
- **Ambiente:** o `qa-stack.sh` falhou com "Failed to get the SHA-1". Subi a web com o comando alternativo do runbook e funcionou.
- **Pedido de teste:** o Cliente 5 fez o pedido #7 na Loja Simulada 1: 2× Batata frita, pagamento em Dinheiro, com entrega. Para abrir a loja usei a rota direta `/store/3`, simulando um link. O resto foi feito com toques.
- **Lado da loja:** aceitei, comecei o preparo e marquei pronto pela aba Pedidos. Depois voltei ao Início e abri o atalho Pedidos.

## Achados
Nenhum.

## Reverificação de correções
- **R4-16: confirmado.** O cartão mostra "2× Batata frita (Loja Simulada 1) · R$ 32,00 (R$ 16,00 cada)". Aparece igual pelo atalho do Início e pela aba Pedidos, nas etapas pendente, aceito, preparando e pronto.
  - Prints: `.qa/shots/jorge5b/05-atalho-pedidos-novo.png` e `.qa/shots/jorge5b/06-aba-pedidos-pendente.png`
- **R4-03: confirmado.** Olhei o pedido pronto em 0, 1, 3 e 6 s. Em todos aparece "Procurando motoboy…" com "Os motoboys por perto já receberam a oferta. Não precisa tocar em nada.", e o botão "Chamar motoboy" não aparece. O cartão aberto pelo atalho do Início mostra o mesmo.
  - Prints: `.qa/shots/jorge5b/07-pronto-0s.png` até `.qa/shots/jorge5b/10-pronto-6s.png`, e `.qa/shots/jorge5b/11-atalho-pronto.png`
- **Feedback para desconsiderar:** um script meu registrou por engano um feedback negativo sobre o R4-16 (`jorge5b-1797350317878-2u5n`). O filtro que conferia o texto não reconheceu o espaço especial depois do "R$"; o print mostra o texto certo. Já avisei a sessão principal.

## Prontidão Google Play
- **Pré-lançamento:** 5 telas auditadas · alvos <48dp: 0 · sem rótulo: 0 · contraste: 0 · crashes: 0 · respostas 5xx: 0.
- **Core app quality:** o voltar do Android leva da tela de Pedidos ao Início. Girar a tela, segundo plano e permissões não foram testados, porque ficam fora desta reconferência.
- **Políticas:** não reconferidas nesta rodada.

## O que funcionou bem
- O pedido chegou à loja sem recarregar.
- Aceitar, preparo e pronto trocam o selo na hora.
- O cartão do pedido pronto agora explica claramente que a lojista não precisa fazer nada.

```json
{"persona":"11-lojista-operacao","completed":true,"commit":"321aa98","rechecks":[{"id":"R4-16","result":"confirmado"},{"id":"R4-03","result":"confirmado"}],"findings":[],"play":{"screens":5,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":null,"resumeOk":null,"deleteAccount":null,"privacyPolicy":null,"digitalPurchases":[],"ugcReport":null,"dataCollected":[]}}
```