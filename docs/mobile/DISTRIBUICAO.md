# Distribuição e ativação do aplicativo

Projeto Expo: https://expo.dev/accounts/freddgmagalhaes1/projects/ti-flow-mobile
Identificador Android/iOS: br.tec.automacoes.flow. Versão 0.3.0.

## APK Android

[Instalar a versão 0.3.0](https://expo.dev/artifacts/eas/zA-dmbRHG86BV8ttCQhLzVJOI3vUukNXe8luh1XATAU.apk) · [Build finalizado no Expo](https://expo.dev/accounts/freddgmagalhaes1/projects/ti-flow-mobile/builds/e0790c41-8011-47d9-a45a-e97213c30af6). Abrir o link no Android, baixar e instalar o APK; usar as credenciais normais do Flow. Esta versão funciona sem depender do Expo Go ou do servidor Metro. A partida fria offline ainda precisa ser validada no aparelho.

Na pasta mobile, executar npx eas-cli@27.11.0 build --platform android --profile preview. O perfil gera APK para instalação de testes. O build contém o bundle; validar partida fria sem servidor Metro, modo avião, SQLite/SecureStore, fotos/documentos, sincronização, troca de conta e conflitos. Não limpar os dados do app antes de confirmar o envio da fila.

Para a loja, usar o perfil production (AAB), após validar o piloto e configurar a conta de distribuição. Nenhum envio para Google Play ou App Store é automático. iOS requer conta Apple, provisionamento e piloto próprio. Biometria/bloqueio permanecem no escopo futuro.

## Firebase e push Android (pendente)

1. Criar projeto TI Flow no [Firebase Console](https://console.firebase.google.com/), usando uma conta que você controla. Analytics é opcional para esta integração.
2. Adicionar um aplicativo Android com o nome de pacote exato br.tec.automacoes.flow. Baixar google-services.json. Não precisa adicionar o SDK manualmente: o plugin Expo configura o build.
3. No Expo, criar a variável de arquivo GOOGLE_SERVICES_JSON no ambiente preview, com o arquivo baixado e visibilidade Secret. Repetir no ambiente production quando for publicar. Não versionar o arquivo no Git.
4. No Firebase/Google Cloud, habilitar Firebase Cloud Messaging API v1 e criar/selecionar a conta de serviço apropriada para envio. Enviar a credencial FCM v1 pelo gerenciador seguro de credenciais Android do projeto Expo, nunca pelo chat ou Git.
5. Gerar novo APK preview. Depois do login, Administração → Notificações → Ativar push neste aparelho. A permissão é opcional e pode ser revogada. Sem Firebase, essa ativação permanece indisponível.
6. Criar atividade de teste atribuída à conta do aparelho e conferir a notificação genérica, sem som ou conteúdo de cliente. Ao tocar, autenticar e abrir somente um card autorizado. Repetir após logout/troca de conta e com sessão revogada. Acompanhar tickets/recibos no backend; aceito pelo Expo não significa entregue no aparelho.

A credencial de conta de serviço fica no Expo; Supabase usa o Expo Push Service, sem precisar dessa chave FCM. Se ativar segurança adicional de push no Expo, configurar EXPO_ACCESS_TOKEN nos Secrets Supabase. Esse token nunca deve ir ao app. Notificações podem repetir em respostas de rede ambíguas; o sistema não promete entrega instantânea nem exactly-once.

Referências: [Configuração oficial de push](https://docs.expo.dev/push-notifications/push-notifications-setup/), [FCM v1 no Expo](https://docs.expo.dev/push-notifications/fcm-credentials/), [Perfis de build](https://docs.expo.dev/build/eas-json/).
