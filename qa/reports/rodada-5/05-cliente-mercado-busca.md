# Relatório QA — 05-cliente-mercado-busca

**Persona:** Lúcia, 45, faz mercado pelo app · **Dispositivo:** phone (e fonte 1,5× para o R4-22) · **Tema:** light/ocean
**Versão:** `623e25d`
**Cobertura:** reconferi os 10 itens pedidos com gestos reais e print. Não fiz a missão completa, como combinado.
- O `qa-stack.sh` falhou com "Failed to get the SHA-1". Subi a web com o comando alternativo.
- Dados de teste, criados direto no banco local para a cliente `sim-b874bf-u0` (user 12): dois cupons pessoais. `QA05MIN60` dá R$ 10 com mínimo de R$ 60. `QA05DEZ` dá 10% com teto de R$ 8. No começo gravei o `QA05DEZ` com o tipo errado (`percent`); corrigi para `percentage`. Foi erro meu, não do app.
- A troca de sacola abre uma janela de confirmação do navegador. Aceitei essa janela pelo script.

## Achados

### [P3] O aviso da sacola conta quilos como unidades
- **Onde:** Busca › Banana prata › Adicionar (o aviso que aparece embaixo)
- **Passos:** 1. Buscar "banana" e abrir Banana prata. 2. Tocar em + até "2 kg". 3. Tocar em Adicionar.
- **Esperado:** "2 kg de Banana prata foram para a sacola."
- **Aconteceu:** "2 × Banana prata foram para a sacola." Parece que são duas bananas. A página do produto, a sacola e o fechamento mostram "2 kg" certo.
- **Evidência:** `.qa/shots/lucia05r5/14-14-apos-adicionar.png`: o aviso escuro diz "2 × Banana prata".
- **Frequência:** sempre (1 de 1)

## Reverificação de correções
- **R4-19: confirmado.** "Seus cupons" mostra "10% de desconto até R$ 8,00" e, no outro cupom, "Válido em pedidos a partir de R$ 60,00". · `.qa/shots/lucia05r5/04-02-vantagens.png`
- **R4-20: confirmado.** Com R$ 13,80 em produtos, a sacola diz "o desconto entra quando os produtos passarem de R$ 60,00. Faltam R$ 46,20." O fechamento diz o mesmo. · `18-18-sacola.png`, `15-15-apos-usar-cupom.png`
- **R4-21: confirmado.** A sacola mostra "1 item de Loja Simulada 5 saiu da sacola.", com Desfazer e "Manter a sacola nova". · `24-21-sacola-apos-troca.png`
- **R4-22: confirmado.** Com fonte 1,5×, o campo da Busca mostra "Prato ou loja" inteiro. · `39-39-busca-fonte-1_5.png`
- **R4-23: confirmado.** "tomatr" acha Tomate italiano e "arros" acha Arroz tipo 1 5 kg. · `08-05-busca-tomatr.png`
- **R4-24: confirmado.** A página do produto mostra "1 kg" e "2 kg", com "Vendido por kg, de 1 em 1 kg…". Meio quilo continua sem existir, o que já estava registrado como decisão em aberto. · `13-13-produto-banana-2kg.png`
- **R4-25: confirmado.** Busca › Mercado › Pedidos › voltar mantém o Mercado (`/search?vertical=market`). · `10-07-mercado-apos-voltar.png`
  - Dúvida: tocar na aba Busca em vez de voltar abre em "Tudo" (`11-08-mercado-apos-aba-busca.png`). Não sei se é de propósito.
- **R4-26: confirmado.** No fechamento, "Adicionar ou corrigir endereço" › Editar › complemento "Apto 20" › Salvar volta a `/checkout` com o endereço novo. · `32-30-apos-salvar.png`
- **R3-35: confirmado.** "kg" aparece onde o achado apontava: busca "R$ 6,90 / kg", produto "2 kg", sacola "2 kg", fechamento "2 kg · Banana prata". A barra da sacola no Início conta "1" (uma linha). A exceção nova é o aviso descrito acima, e meio quilo segue em aberto. · `13-…`, `18-…`, `15-…`
- **R4-02: parcial.**
  - Ok: a resposta do pedido se perdeu e a internet caiu. Quando a internet voltou, recarreguei e abriu "Pedido confirmado" (#7). Só existe um pedido no banco, sem duplicado.
  - Problema: sem internet, a tela ficou mais de 15 s em "A conexão caiu antes da resposta. Conferindo se o pedido chegou à loja..." com o botão "Conferindo pedido...". O aviso novo ("Sem internet para conferir… Não confirme de novo") não apareceu.
  - Causa provável: no navegador, a conferência fica parada enquanto não há internet e não chega a falhar. O próprio comentário em `app/checkout.tsx:146` diz isso. Por isso a parte que mostra o aviso de sem internet nunca roda.
  - Recarregar sem internet abre a página de erro do navegador, o que é esperado na web.
  - Prints: `35-33-offline-15s.png`, `38-36-recarregar-online.png`

## Prontidão Google Play
- **Pré-lançamento:** 9 telas auditadas (13 registros) · alvos menores que 48 dp: 0 · sem rótulo: 0 · contraste: 0 · crashes: 0
  - Avisos no console: um 401 de `getMe` antes do login (esperado) e um `slow-open` de 15 s na primeira abertura, com o Metro ainda compilando.
- **Core app quality:** voltar ok · girar não testado nesta rodada · segundo plano/reabrir não testado · permissões não exercidas
- **Políticas:** não revisei nesta rodada curta. Dados pedidos: o endereço, que eu editei.

## O que funcionou bem
- As regras dos cupons agora aparecem iguais em Vantagens, na sacola e no fechamento.
- A busca tolera erro de digitação e o filtro Mercado sobrevive ao voltar.
- A troca de sacola diz o que sai e deixa desfazer.
- Corrigir o endereço pelo fechamento volta direto ao fechamento.
- Com a conexão perdida não houve pedido duplicado, e a recarga achou o pedido.

```json
{"persona":"05-cliente-mercado-busca","completed":true,"rechecks":[{"id":"R4-19","result":"confirmado"},{"id":"R4-20","result":"confirmado"},{"id":"R4-21","result":"confirmado"},{"id":"R4-22","result":"confirmado"},{"id":"R4-23","result":"confirmado"},{"id":"R4-24","result":"confirmado"},{"id":"R4-25","result":"confirmado"},{"id":"R4-26","result":"confirmado"},{"id":"R3-35","result":"confirmado"},{"id":"R4-02","result":"parcial"}],"findings":[{"severity":"P3","title":"Aviso '2 × Banana prata foram para a sacola' para item vendido por kg","screen":"busca/aviso da sacola","area":"texto"}],"play":{"screens":9,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":null,"resumeOk":null,"deleteAccount":null,"privacyPolicy":null,"digitalPurchases":[],"ugcReport":null,"dataCollected":["endereço com complemento"]}}
```