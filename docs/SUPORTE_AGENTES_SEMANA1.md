# Suporte com agentes — semana 1: Sentry e atualização OTA

Meta da semana: todo erro do app e do servidor aparecer no Sentry, e o app aceitar
atualização over-the-air (OTA) pelo EAS Update.

## O que este PR já faz

- **Servidor:** liga o Sentry quando `SENTRY_DSN` existe. Só manda erro inesperado
  (erro de entrada, login e "não encontrado" ficam de fora). Não manda IP, cookies,
  cabeçalhos, corpo do pedido nem dados do usuário além do id da conta.
- **App:** liga o Sentry quando `EXPO_PUBLIC_SENTRY_DSN` existe no build. Fica
  desligado no navegador, no ambiente local e nas personas de QA.
- **OTA:** instala o `expo-updates`, com versão de execução igual à versão do app
  (`1.0.0`) e canais `development`, `preview` e `production` no `eas.json`.
- **Painel:** botão "Enviar erro de teste" no Painel do Pediu, para conferir que os
  dois lados chegam ao Sentry.

Sem as chaves, nada muda para quem usa o app.

## Passo a passo seu

1. **Criar os projetos no Sentry** (sentry.io → Projects → Create Project):
   - `pediu-app`, plataforma **React Native**
   - `pediu-server`, plataforma **Node.js** (Express)
   Copie o **DSN** de cada um (Settings → Client Keys).
2. **Render** (serviço `pediu-mobile` → Environment): adicione
   `SENTRY_DSN` = DSN do `pediu-server` e `SENTRY_ENVIRONMENT` = `production`.
3. **Expo** (expo.dev → projeto Pediu → Environment variables), nos ambientes
   `preview` e `production`:
   - `EXPO_PUBLIC_SENTRY_DSN` = DSN do `pediu-app` (visibilidade: plain text)
   - `EXPO_PUBLIC_SENTRY_ENVIRONMENT` = `preview` ou `production`
   - Opcional, para o erro mostrar a linha certa do código: `SENTRY_ORG`,
     `SENTRY_PROJECT` = `pediu-app` e `SENTRY_AUTH_TOKEN` (secret, criado em
     Sentry → Settings → Auth Tokens).
4. **Aprovar o merge deste PR.** A Render publica o servidor sozinha.
5. **Gerar um build novo:** `pnpm build:preview` e instalar o APK. Só builds a
   partir deste recebem OTA; o APK 13 não recebe.
6. **Testar o erro:** abrir Perfil → Painel do Pediu → "Enviar erro de teste". Os
   dois erros devem aparecer no Sentry em até 1 minuto.
7. **Testar a OTA:** mude um texto simples, rode
   `npx eas-cli update --channel preview --environment preview --message "teste OTA"`,
   feche e abra o app duas vezes. A mudança aparece sem build novo.

## Pronto quando

Um erro de teste aparece no Sentry com a versão do app, e uma OTA de teste chega ao
seu celular.

## Observações

- OTA só leva mudança de JavaScript. Mudança nativa (biblioteca nova, permissão,
  ícone) precisa de build novo e, na loja, de revisão.
- Ao mudar a versão do app (`version` no `app.config.js`), os aparelhos antigos
  deixam de receber OTA até instalarem o build novo. É de propósito: evita mandar
  JavaScript novo para um app nativo velho.
