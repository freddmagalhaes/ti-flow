# Validação móvel

Estado em 2 de dezembro de 2026: M1 abriu no Android do usuário. M2 implementada na versão 0.2.0, com migração aplicada ao Supabase. Login e sincronização de ponta a ponta no telefone ainda precisam de validação autenticada. O aplicativo de produção completo não está concluído.

## Verificações concluídas

- 176 testes aprovados: domínio móvel, SQLite via Node, recuperação de rede/disco, identidade, prazo offline, fila e conflitos; contratos PostgreSQL incluem deduplicação, campos concorrentes, subtarefas, anexos, permissões e sessão revogada.
- TypeScript e lint aprovados; bundles Android e prévia web exportados. Expo Doctor: 20/20 verificações aprovadas.
- Site compilado, com 10 páginas públicas e shell privado verificados.
- Dependências auditadas sem vulnerabilidades; versões fixas e lockfile próprio.
- Requisições HTTP sem autenticação aos dois RPCs retornaram 401.
- Supabase: wrappers públicos SECURITY INVOKER, execução anônima negada, search_path fixo e recibos privados sem acesso direto. O aviso informativo de RLS sem políticas no ledger é intencional: acesso somente por RPC. [Referência do advisor](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).

O teste autenticado no servidor com sessão interna foi bloqueado pela revisão automática. Não se acessaram tokens/sessões para contornar esse bloqueio. A validação deve usar login normal do usuário. Testes PostgreSQL locais usam somente identidades fictícias.

## Roteiro Android

1. Recarregar no Expo Go; Entrar na minha conta com credenciais existentes, sem enviá-las ao chat. Conferir empresa e perfil.
2. Criar card de teste com responsável elegível; conferir código oficial e chegada no site.
3. Ativar modo avião após carregar; editar, comentar, criar subtarefas sequenciais e incluir foto/documento. Conferir fila e persistência ao reabrir quando viável no Expo Go.
4. Reconectar; conferir fila confirmada, comentários e arquivos no site sem duplicação.
5. Alterar o mesmo título no site enquanto o telefone está offline. Reconectar, revisar conflito, adotar servidor e conferir versão local arquivada.
6. Trocar conta/empresa com pendências, conferir isolamento e retornar à conta original.
7. Conferir expiração após 24 horas e revalidação preservando fila. Não alterar relógio de aparelho cotidiano para testar.
8. Concluir/reabrir e conferir novo ID com vínculo permanente. Excluir somente card aberto de teste.

Registrar SQLite e SecureStore nativos, câmera/galeria, bytes dos anexos, teclado, rolagem e retomada. Prévia web e testes Node não certificam módulos no Android.

## Pendências do escopo total

M3: presença compartilhada e administração completa. M4: build próprio, push, partida fria offline, atualização e piloto Android/iOS. M5: biometria e bloqueio. Retenção/limite de armazenamento e proteção adicional de dados locais precisam ser definidos antes do piloto de produção.

## Entrega 0.3.0

- Migração de presença/push aplicada ao Supabase; função ti-flow v20 publicada.
- Testes incluem nomes de presença do servidor, expiração, sessão revogada, isolamento entre empresas, propriedade de dispositivos, cancelamento após reatribuição, recibos de entrega, conteúdo privado, links de fatura e fila de anexos aguardando Wi-Fi.
- Expo autenticado pela autorização oficial no navegador; projeto TI Flow Mobile criado na conta freddgmagalhaes1.
- Verificação visual nova indisponível: o runtime do navegador falhou ao inicializar. Não foi usado acesso interno a sessões como alternativa. A interface administrativa precisa da validação no Android.
- Firebase não existe ainda. Não declarar entrega de push real até configurar FCM, gerar novo build e testar em aparelho. APK/AAB e piloto iOS não são certificados por exportação Metro.

## APK Android gerado

Build e0790c41-8011-47d9-a45a-e97213c30af6 finalizado com sucesso em 02/12/2026. Código de origem f4f9b49c4eb9e00712c4191a8d6225104ab3ec18; versão 0.3.0. [Baixar APK](https://expo.dev/artifacts/eas/zA-dmbRHG86BV8ttCQhLzVJOI3vUukNXe8luh1XATAU.apk) · [Detalhes do build](https://expo.dev/accounts/freddgmagalhaes1/projects/ti-flow-mobile/builds/e0790c41-8011-47d9-a45a-e97213c30af6).

O resultado certifica a compilação nativa. Instalação, login e roteiro físico no Android ainda dependem da validação no aparelho. Não houve publicação em lojas nem build iOS. Push continua desabilitado até configurar Firebase/FCM e gerar novo build.
