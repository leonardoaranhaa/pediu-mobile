# Relatório QA — 12-motoboy-novo

**Persona:** Kelvin, 23, quer começar a entregar · **Dispositivo:** small-phone (360×740) · **Tema:** light/sunset · **Commit testado:** `27ec9db`
**Cobertura:** Fiz a missão inteira, só com gestos: apresentação → "Quero entregar" → criar conta de motoboy (errando o e-mail e esquecendo a caixa de termos) → cadastro (CNH com 12 dígitos, arquivo que não é foto, três fotos) → em análise → aprovação pelo admin em outra janela → ficar online (com a explicação da localização) → Ganhos, Conta, Perfil, Configurações, Termos e privacidade (exportar dados) → editar o PIX. A denúncia de avaliação foi testada com um cliente de exemplo, porque o motoboy não chega a lojas. O R2-54 não foi reverificado: não há na tela nenhum motoboy sem documentos com botão de aprovar. O processo do agente reiniciou no meio da missão. Subi de novo o Postgres, a API e o Metro com os mesmos dados, sem rodar de novo o `qa-stack.sh`, e segui.

Na mensagem que mandei ao orquestrador há um erro: escrevi "6 confirmados" e incluí "R2-07/R2-09". As contas certas estão abaixo. O R2-09 não foi testado, e do R2-07 só vi os botões na tela.

## Achados

### [P3] Resumo de "Ver meus dados" mostra "Telefone: Não informado" com o telefone já dado no cadastro de motoboy
- **Onde:** Perfil › Termos e privacidade › Exportar meus dados
- **Passos:** 1. Criar conta de motoboy sem o telefone opcional. 2. No cadastro de motoboy, preencher TELEFONE 11987654321. 3. Abrir Termos e privacidade › Ver meus dados.
- **Esperado:** O resumo mostra o telefone que a pessoa deu, ou explica onde ele está.
- **Aconteceu:** O resumo diz "Telefone: Não informado". O arquivo JSON tem o telefone na parte do entregador, mas o resumo não tem uma linha de telefone de entregador.
- **Evidência:** `.qa/shots/kelvin/22-exportar-resumo.png` mostra "Telefone · Não informado". O telefone está em `.qa/12-motoboy-novo/export.json`.
- **Frequência:** sempre

### [P3] Com a tela ampliada, o topo da central ocupa quase tudo e "R$ 0,00" quebra no meio do número
- **Onde:** /courier, abas Ofertas e Conta, com Display Zoom 1,4 (fontScale da lib)
- **Passos:** 1. Abrir a central com `fontScale: 1.4`. 2. Olhar Ofertas e Conta.
- **Esperado:** Topo compacto, como prometido no R3-03, e o valor inteiro numa linha.
- **Aconteceu:** As abas não ficam mais cobertas. Mas os cartões "no radar/no total" continuam, o cartão quebra "R$ 0,\n00" e o conteúdo da aba começa embaixo da barra de abas. O modo compacto só liga com `fontScale > 1.3` do sistema, e o zoom de tela (o que a lib simula) não muda esse valor. Não testei a letra grande do sistema de verdade.
- **Evidência:** `.qa/shots/kelvin/27-central-letra-grande.png` e `28-conta-letra-grande.png`
- **Frequência:** sempre (com zoom)

### [P3] "Quero entregar" leva à lista geral de papéis sem Motoboy já escolhido
- **Onde:** Apresentação › Quero entregar › Criar conta
- **Passos:** 1. Tocar "Quero entregar" na última página da apresentação.
- **Esperado:** Ir direto para o formulário de Motoboy.
- **Aconteceu:** Abre "O que você quer fazer no Pediu?" e é preciso tocar Motoboy de novo. Isto é sugestão, não erro.
- **Evidência:** `.qa/shots/kelvin/05-depois-quero-entregar.png`
- **Frequência:** sempre

## Reverificação de correções
- **R3-01:** confirmado. O resumo mostra Veículo, Placa, CNH, Chave PIX, Área de entrega, Horários e "Fotos dos documentos: 3 no arquivo". O JSON tem CNH, placa, PIX, área, horários e fotos em `data:image`. · `.qa/shots/kelvin/26-resumo-entregador.png`
- **R3-02:** confirmado. Veículo é um `radiogroup` "Como você entrega" com `aria-checked=true` na Moto. A folha de denúncia é um `radiogroup` "Motivo da denúncia" e o motivo tocado fica com `checked=true`. · `.qa/shots/kelvin/09-cnh-12-digitos.png`, `.qa/shots/cliente-12/02-folha-denuncia.png`
- **R3-03:** parcial. As abas Ofertas e Conta não ficam mais cobertas. Com zoom 1,4 o topo ainda ocupa a maior parte da tela e "R$ 0,00" quebra (achado acima). · `.qa/shots/kelvin/27-central-letra-grande.png`
- **R3-04:** confirmado. Configurações do motoboy não têm Endereços nem Pediu Pay, e a seção se chama "CONTA". · `.qa/shots/kelvin/21-configuracoes.png`
- **R3-05:** confirmado, nas seis partes:
  - Ganhos não tem mais o "0" solto.
  - "R$" usa espaço não separável (código 160).
  - O aviso do cadastro pede a caixa de termos.
  - A denúncia mostra "Recebemos sua denúncia".
  - A CNH guarda 11 dígitos e avisa.
  - A apresentação tem "Quero entregar".
  - Prints: `07-cadastro-sem-termos.png`, `09-cnh-12-digitos.png`, `14-ganhos.png`, `04-apresentacao-quero-entregar.png` e `cliente-12/03-denuncia-enviada.png`
- **R1-18 (parcial na rodada 3, pelos chips):** confirmado. Os chips de veículo anunciam o selecionado, e a caixa de termos e os botões têm papel e rótulo.
- **R2-54:** não verificado. Na tela de Entregadores só o Kelvin tem botões de ação, e os motoboys de exemplo sem documentos já aparecem aprovados, sem botão de aprovar. · `.qa/shots/admin-12/03-admin-kelvin.png`
- **De passagem:**
  - R2-98 confirmado: "Esse arquivo não é uma foto..." (`10-arquivo-nao-foto.png`).
  - R2-97 confirmado: a placa "abc1d23" vira "ABC1D23".
  - R2-99 confirmado: "Faltam as fotos"; online diz "as ofertas aparecem aqui assim que uma loja perto de você chamar".
  - R2-49 confirmado: "Quanto você ganha" na tela em análise.
  - R2-08 confirmado: editar o PIX salva na hora com "Dados salvos.".
  - R2-07: a tela em análise tem "Voltar ao perfil" e "Sair da conta". Não toquei neles.

## Prontidão Google Play
- **Pré-lançamento:** 17 telas auditadas · alvos menores que 48 dp: 0 · sem rótulo: 0 · contraste: 0 · crashes: 0 · respostas 5xx: 0. Os únicos erros de console são o 401 de `getMe` antes do login, que é esperado. Houve um `slow-open` de 17,8 s na primeira abertura, com o Metro ainda compilando; isso é do ambiente.
- **Core app quality:**
  - Voltar: ok, Configurações volta ao Perfil e a central continua na tela.
  - Girar: ok, Ganhos se ajusta deitado sem perder nada.
  - Segundo plano e reabrir: ok, volta na mesma aba.
  - Permissões: ok, a folha "Para ficar online" explica a localização antes do pedido do sistema e tem "Agora não".
  - Sem internet: no fim da aba Conta, nenhum aviso apareceu em 2,5 s. Fica incerto, porque o aviso pode estar no topo, fora da tela.
- **Políticas:**
  - Excluir conta: em Termos e privacidade, "Excluir minha conta" com senha, mais "Pedir exclusão assistida".
  - Privacidade: Perfil › Termos e privacidade, e links no cadastro.
  - Dados pedidos: nome, e-mail, telefone, senha, CNH, placa, tipo de veículo, chave PIX, área, horários, foto da CNH, foto do veículo, selfie e localização (só para ficar online).
  - Bens digitais: nenhum.
  - Denúncia de conteúdo: "Denunciar" em cada avaliação na página da loja.

## O que funcionou bem
- As mensagens de erro do cadastro dizem exatamente o que falta: o @ do e-mail, a caixa de termos, os 11 dígitos da CNH e o arquivo que não é foto.
- A tela em análise mudou sozinha para aprovado cerca de 8 s depois do admin aprovar.
- A regra de ganho está clara: 100% da taxa de entrega e da gorjeta.
- A exportação de dados está completa para o entregador.
- A folha de denúncia é acessível e confirma o envio.

```json
{"persona":"12-motoboy-novo","completed":true,"rechecks":[{"id":"R3-01","result":"confirmado"},{"id":"R3-02","result":"confirmado"},{"id":"R3-03","result":"parcial"},{"id":"R3-04","result":"confirmado"},{"id":"R3-05","result":"confirmado"},{"id":"R1-18","result":"confirmado"},{"id":"R2-54","result":"não verificado"}],"findings":[{"severity":"P3","title":"Resumo de exportação mostra telefone 'Não informado' apesar do telefone do cadastro de motoboy","screen":"privacidade","area":"dados"},{"severity":"P3","title":"Central com zoom 1,4: topo ocupa quase tudo e 'R$ 0,00' quebra no meio","screen":"central-entregador","area":"layout"},{"severity":"P3","title":"'Quero entregar' não pré-seleciona Motoboy","screen":"criar conta","area":"fluxo"}],"play":{"screens":17,"touchTarget":0,"contentLabel":0,"contrast":0,"crash":0,"backOk":true,"rotateOk":true,"resumeOk":true,"deleteAccount":"Perfil › Termos e privacidade › Excluir minha conta","privacyPolicy":"Perfil › Termos e privacidade; links no cadastro","digitalPurchases":[],"ugcReport":"Página da loja › Avaliações › Denunciar","dataCollected":["nome","e-mail","telefone","senha","CNH","placa","tipo de veículo","chave PIX","área de entrega","horários","foto da CNH","foto do veículo","selfie","localização"]}}
```