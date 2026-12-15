# Relatório QA: 06-cliente-acessibilidade (rodada 5, reconferência curta)

**Persona:** Marcos, 39, baixa visão, usa fonte grande e leitor de tela · **Dispositivo:** phone, fonte 1,5× · **Tema:** escuro/clássico
**Commit:** `623e25d`
**Cobertura:** reconferi só os 5 itens pedidos: R3-70, R3-71, R1-18, R2-60 e R4-27 (este no escuro). Usei toques e voltar, com print de cada um. Fiz um pedido em Dinheiro até a tela de acompanhar. O `qa-stack.sh` deu erro de "Failed to get the SHA-1", então subi o web com o comando alternativo. Abri a tela de sucesso do pedido por rota uma vez, como quem reabre o app. Não fiz a missão completa.

## Achados

### [P2] Modo escuro: na folha do produto aberta pelo Início, as opções ficam brancas com letra quase branca
- **Onde:** Início › "Pratos perto de você" › X-Burguer (folha do produto)
- **Passos:** 1. Modo escuro. 2. No Início, rolar até "Pratos perto de você". 3. Tocar num X-Burguer.
- **Esperado:** as opções ficam escuras e legíveis, como quando o mesmo produto é aberto pela Busca.
- **Aconteceu:** "Ao ponto", "Bem passado" e todos os adicionais (Bacon, Cheddar, Ovo, Cebola crispy) aparecem em cartões quase brancos (#FFFDF9) com texto claro. O playAudit mediu contraste de 1,07:1 em todos. Só a opção marcada fica legível. Pela Busca, o mesmo produto não tem nenhum apontamento.
- **Provável causa:** `app/(tabs)/index.tsx:2314` passa `surface: COLORS.white` fixo para o `OptionGroupPicker`, enquanto a cor do texto acompanha o tema. É a mesma família do R4-27 e do P-05.
- **Evidência:** `.qa/shots/marcos-r5/03-r5-03-produto-inicio-escuro.png`, `.qa/shots/marcos-r5-visitante/03-r5-20-produto-inicio-marcado.png`, e para comparar pela Busca: `.qa/shots/marcos-r5/06-r5-06-ao-ponto-marcado.png`
- **Frequência:** sempre (logado e visitante)

## Reverificação de correções
- **R3-70: confirmado.** A data dos Termos aparece inteira ("30/11/2026"). O troco tem a instrução própria "Deixe em branco se não precisar de troco." e o exemplo "Ex.: 50,00" está inteiro. Na busca, "Pizza margherita (Loja Simulada 4)" quebra em 2 linhas sem "…", e a busca não achou nenhum texto cortado. · `12-r5-12-termos.png`, `15-r5-15-checkout-troco.png`, `04-r5-04-busca-pizza.png`
- **R3-71: confirmado.** O checkout não tem mais campo só de leitura. O rótulo "ENDEREÇO ESCOLHIDO" fica escondido do leitor (aria-hidden), e o endereço é lido uma vez só, como rádio marcado. No acompanhamento, o status "Pedido recebido" está numa região viva educada (`aria-live="polite"`). · `14-r5-14-checkout-endereco.png`, `17-r5-17-acompanhamento-pedido.png`
- **R1-18: confirmado.** "Ponto da carne" é um grupo de rádios com nome, e marcar "Ao ponto" muda o aria-checked. Os adicionais são caixas de seleção com o estado anunciado, e as escolhas de pagamento, gorjeta e endereço também. Na Aparência, as escolhas anunciam o estado marcado. · `06-r5-06-ao-ponto-marcado.png`
- **R2-60: confirmado.** Perfil › "Aparência" abre a tela "Aparência", com claro/escuro e paleta na própria página. O visitante também tem "Aparência" no Perfil. O voltar (Android e ←) devolve ao Perfil. · `07-r5-07-aparencia.png`, `marcos-r5-visitante/01-r5-18-aparencia-visitante.png`
- **R4-27: parcial.** O quadro da foto deixou de ser creme e agora fica escuro. Mas a mesma folha aberta pelo Início ainda tem os cartões de opção claros (achado P2 acima). · `03-r5-03-produto-inicio-escuro.png`

## Prontidão Google Play
- **Pré-lançamento:** 15 telas ou estados auditados · alvos <48dp: 0 · sem rótulo: 0 · sem papel: 0 · contraste: 6 apontamentos reais (as opções da folha do Início, 1,07:1). Os outros apontamentos são decorativos (a letra "p" do mascote e o emoji 🍔). · crashes: 0 · 5xx: 0. No console só aparece o 401 do getMe antes de entrar, que é esperado. A primeira abertura levou 12,7 s (`slow-open`), com o Metro compilando a frio.
- **Core app quality:** voltar ok (Aparência › Perfil). A sacola e a forma de pagamento se mantêm entre aberturas do app. Rotação não foi testada nesta rodada.
- **Políticas:** não refeitas nesta rodada curta.

## O que funcionou bem
- Com letra grande, os textos dos Termos, da busca e do troco aparecem inteiros.
- O leitor anuncia sozinho a mudança de status do pedido.
- Os estados marcado/desmarcado são anunciados em todas as escolhas que toquei.

```json
{"persona":"06-cliente-acessibilidade","commit":"623e25d","completed":true,"rechecks":[{"id":"R3-70","result":"confirmado"},{"id":"R3-71","result":"confirmado"},{"id":"R1-18","result":"confirmado"},{"id":"R2-60","result":"confirmado"},{"id":"R4-27","result":"parcial"}],"findings":[{"severity":"P2","title":"Modo escuro: opções e adicionais da folha do produto aberta pelo Início ficam brancos com texto claro (contraste 1,07)","screen":"produto (pelo Início)","area":"contraste"}],"play":{"screens":15,"touchTarget":0,"contentLabel":0,"contrast":6,"crash":0,"backOk":true,"rotateOk":null,"resumeOk":true}}
```