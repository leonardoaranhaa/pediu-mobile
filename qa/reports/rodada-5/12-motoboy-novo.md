# Relatório QA — 12-motoboy-novo

**Persona:** Kelvin, 23, quer começar a entregar · **Dispositivo:** small-phone (360×740) · **Tema:** light/sunset · **Commit testado:** `8706cc5`
**Cobertura:** Reconferência curta, só dos itens R4-12, R4-14, R4-15 e R3-03, todos com gestos e print. Caminho seguido:
1. Instalação nova, apresentação, "Quero entregar", voltar.
2. Criar conta de motoboy sem telefone.
3. Cadastro de motoboy com telefone 11987654321, CNH, placa, PIX e três fotos. No meio, fechei e reabri o app.
4. Enviei para análise.
5. Perfil › Termos e privacidade › Ver meus dados.
6. Admin aprovou o Kelvin em outra janela.
7. Central do entregador com zoom 1,4 (`fontScale: 1.4`, janela de 257×529), nas abas Ofertas, Ganhos e Conta.

Não fiz a missão completa. Não fiquei online e não testei corrida.

Sobre o ambiente: `qa-stack.sh` falhou com "Failed to get the SHA-1". Subi o web com o comando alternativo do roteiro, e a API e os dados de exemplo funcionaram. O admin abriu `/admin/couriers` por rota direta, como quem abre um link do painel.

## Achados

### [P3] Telefone sem formatação no resumo de "Ver meus dados"
- **Onde:** Perfil › Termos e privacidade › Exportar meus dados
- **Passos:**
  1. Criar uma conta de motoboy sem telefone.
  2. Preencher TELEFONE 11987654321 no cadastro de motoboy.
  3. Tocar em "Ver meus dados".
- **Esperado:** "(11) 98765-4321", no mesmo formato do exemplo do cadastro.
- **Aconteceu:** "Telefone · 11987654321", com os números todos juntos. O dado está certo, só a apresentação ficou crua.
- **Evidência:** `.qa/shots/kelvin5/10-r5-08-ver-meus-dados-telefone.png` mostra a linha Telefone com 11 dígitos colados.
- **Frequência:** sempre

### Observação incerta, sem severidade
Com zoom 1,4, o topo da central não fica numa linha, como diz o CORRECOES:
- "Kelvin Rodada Cinco · Moto" ocupa duas linhas.
- O selo "Offline" fica embaixo.
- "Ficar online" e "Fale com o Pediu" vêm em seguida.

Isso ocupa cerca de 45% da tela, mas as ofertas aparecem sem rolar. Não trato como problema, só aviso que difere da descrição. Print: `.qa/shots/kelvin5/11-r5-09-central-zoom14.png`.

## Reverificação de correções
- **R4-15: confirmado.** "Quero entregar" abre "Criar conta" já em Motoboy. Voltar mostra "O que você quer fazer no Pediu?" com Cliente, Lojista e Motoboy. · `.qa/shots/kelvin5/02-r5-02-depois-quero-entregar.png`, `.qa/shots/kelvin5/04-r5-03-voltar-lista-papeis.png`
- **R4-14: confirmado.** A conta foi criada sem telefone e o telefone foi dado só no cadastro de motoboy. O resumo mostra "Telefone · 11987654321", não mais "Não informado". · `.qa/shots/kelvin5/10-r5-08-ver-meus-dados-telefone.png`
- **R4-12: confirmado.** Com zoom 1,4 os cartões "no radar/no total" não aparecem. "R$ 0,00" fica inteiro numa linha em Ganhos, inclusive no texto "No total, R$ 0,00.". Ofertas está à vista sem rolar. · `.qa/shots/kelvin5/11-r5-09-central-zoom14.png`, `.qa/shots/kelvin5/12-r5-10-central-zoom14-ganhos.png`
- **R3-03: confirmado.** As abas não ficam cobertas, e o resto (topo grande, número quebrado) foi resolvido pelo R4-12. Na aba Conta, "Editar dados de entrega" começa sob a barra de abas, mas rolando ele sobe e abre normalmente. · `.qa/shots/kelvin5/13-r5-10-central-zoom14-conta.png`, `.qa/shots/kelvin5/14-r5-11-conta-zoom14-rolado.png`
- **De passagem:** o cadastro de motoboy guardou o rascunho ao reabrir, com o aviso "Continuamos de onde você parou". A placa "abc1d23" virou "ABC1D23" na tela do admin.

## Prontidão Google Play
- **Pré-lançamento:** 10 telas auditadas · alvos menores que 48 dp: 0 · sem rótulo: 0 · contraste: 0 · crashes: 0 · respostas 5xx: 0.
  - Os erros de console são só o 401 de `getMe` antes do login, que é esperado.
  - Houve um `slow-open` de 14,5 s na primeira abertura, com o Metro recém-compilado. Isso é do ambiente.
- **Core app quality:**
  - voltar: ok (do formulário de motoboy para a lista de papéis);
  - reabrir: ok (rascunho do cadastro mantido);
  - girar a tela: não testado nesta rodada;
  - permissões: não testadas nesta rodada.
- **Políticas:**
  - excluir conta: Perfil › Termos e privacidade (descrito como "exclua a sua conta", não toquei);
  - privacidade: Termos e privacidade, e links no cadastro;
  - dados pedidos: nome, e-mail, telefone, senha, CNH, placa, veículo, chave PIX, área, horários, foto da CNH, foto do veículo, selfie;
  - bens digitais: nenhum visto;
  - denúncia de conteúdo: não passei por essa área.

## O que funcionou bem
- "Quero entregar" leva direto ao formulário certo, e voltar deixa trocar de papel.
- O rascunho do cadastro de motoboy sobrevive a fechar e reabrir o app, com aviso claro.
- O resumo de dados agora mostra o telefone dado no cadastro de motoboy.
- Com zoom 1,4 a central fica legível, com valores inteiros e ofertas à vista.

```json
{"persona":"12-motoboy-novo","completed":true,"rechecks":[{"id":"R4-12","result":"confirmado"},{"id":"R4-14","result":"confirmado"},{"id":"R4-15","result":"confirmado"},{"id":"R3-03","result":"confirmado"}],"findings":[{"severity":"P3","title":"Telefone sem formatação (11987654321) no resumo de Ver meus dados","screen":"privacidade","area":"texto"}],"play":{"screens":10,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":null,"resumeOk":true,"deleteAccount":"Perfil › Termos e privacidade","privacyPolicy":"Perfil › Termos e privacidade; links no cadastro","digitalPurchases":[],"ugcReport":null,"dataCollected":["nome","e-mail","telefone","senha","CNH","placa","tipo de veículo","chave PIX","área de entrega","horários","foto da CNH","foto do veículo","selfie"]}}
```

`git rev-parse --short HEAD` → `8706cc5`