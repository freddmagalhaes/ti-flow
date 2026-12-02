# TI Flow para Android e iOS

Versão 0.3.0, entregas M2/M3: login real, trabalho offline, sincronização e revisão de conflitos. A demonstração continua separada das contas reais. Expo SDK 58, React Native, Expo Router e SQLite.

## Executar

Nesta pasta, executar npm ci e npm start. Ler o QR no Expo Go Android compatível com SDK 58, na mesma rede do computador. Usar Entrar na minha conta com credenciais existentes. Login identifica empresa e perfil; não há lista pública de empresas. Primeira carga exige internet. A prévia web permanece em demonstração e não permite login real.

Endpoint e chave publicável estão em src/backend.ts. Podem ser substituídos por EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Nunca incluir service_role, senha de banco ou chaves Resend/Asaas no app. A migração 20261201143056_mobile_offline_sync.sql deve estar aplicada ao backend de destino.

Se necessário, npx expo start --go --tunnel cria URL temporária e pode exigir pacote adicional. Expo Go depende do servidor para carregar o projeto; partida fria offline e atualizações serão validadas em build próprio.

## Operação

- Criar, editar, mover, concluir e reabrir como continuação. Concluídos ficam no histórico; somente abertos podem ser excluídos.
- Subtarefas mantêm datas e bloqueio opcional pela conclusão real da anterior.
- Alterações são salvas antes da confirmação local. Pendências mostra fila, falhas, conflitos e confirmação do servidor.
- Acesso offline dura até 24 horas da validação autenticada. Depois, conectar para revalidar; fila não é apagada.
- Fotos/documentos ficam no aparelho e são enviados ao reconectar. Arquivos remotos precisam ser baixados para consulta offline. Limite de 10 MB por arquivo.
- Adotar versão do servidor num conflito arquiva a cadeia local para consulta sem sobrescrever o servidor.
- Trocar conta/empresa avisa sobre pendências e mantém filas separadas. Troca de empresa exige conexão e perfil administrador do sistema.

O banco conserva o nome ti-flow-mobile-demo.db por compatibilidade com M1; agora guarda escopos live e demo separados. Arquivos novos ficam em documents/ti-flow/modo/conta/empresa. Refresh token usa SecureStore; senhas não são salvas. Desinstalar/limpar dados do Expo Go pode remover arquivos e fila; armazenamento local não substitui backup.

## Verificar

Executar npm run typecheck, npm run lint, npm run export:android e npx expo-doctor. Na raiz, npm test verifica domínio móvel, SQLite e contratos PostgreSQL. npm run web serve só para prévia de layout. Seguir o [roteiro Android](../docs/mobile/VALIDACAO.md) com card de teste, modo avião, reconexão e conflito com site.

## Documentação

- [Escopo e etapas](../docs/mobile/ESCOPO.md)
- [Arquitetura](../docs/mobile/ARQUITETURA.md)

Abertura M1 no Android confirmada; login/sincronização M2 precisam de validação no telefone. Administração e presença estão implementadas. M4: push preparado, build próprio e piloto Android/iOS pendentes. M5: biometria e bloqueio.

Em Mais → Abrir administração, consulte as áreas permitidas ao seu perfil. Só o administrador do sistema vê empresas, newsletter e contatos. Cobrança exige aceite explícito e abre faturas somente no domínio Asaas.

Presença é consultada online a cada 15 segundos, expira em 60 segundos e não bloqueia o card. Histórico baixado permanece no aparelho. Mais também oferece envio de anexos somente por Wi-Fi.

Para build Android: npx eas-cli@27.11.0 build --platform android --profile preview. O perfil preview gera APK instalável; production gera AAB, sem envio automático para loja. Conta/projeto Expo já vinculados. Consulte [Distribuição e Firebase](../docs/mobile/DISTRIBUICAO.md).

## Instalar no Android

[Baixar o APK 0.3.0](https://expo.dev/artifacts/eas/zA-dmbRHG86BV8ttCQhLzVJOI3vUukNXe8luh1XATAU.apk). Build finalizado no Expo a partir de f4f9b49. Não precisa do Expo Go para esta instalação. Push depende da ativação Firebase descrita na documentação; piloto físico e iOS continuam pendentes.
