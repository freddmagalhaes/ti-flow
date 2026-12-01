# Validação da primeira versão móvel

Estado em 1 de dezembro de 2026: M1 implementada como demonstração local, com validação física Android pendente. A versão não autentica contas reais, não envia alterações ao Supabase e não equivale ao aplicativo de produção finalizado.

## Verificações concluídas

- Suíte da raiz: 142 testes aprovados, incluindo 11 testes novos de domínio móvel e contrato de armazenamento com SQLite real no ambiente de desenvolvimento.
- TypeScript do aplicativo aprovado.
- Lint do aplicativo aprovado.
- Expo Doctor: 20 de 20 verificações aprovadas.
- Auditoria de dependências de execução: nenhum alerta. O override de minimatch 11.0.1 está limitado ao fingerprint do Expo; a geração de fingerprint foi validada.
- Exportação do bundle Android pelo Metro aprovada; prévia web exportada.
- Build web existente e verificações de sitemap e HTML público aprovados durante a entrega.
- Prévia web: criação e recuperação após recarregar, novo formulário vazio, subtarefa bloqueada, liberação após concluir a anterior, impedimento de reabrir a anterior com sucessora ativa e tema escuro.
- Expo Router: rota /quadro aberta pela navegação da interface. O layout raiz preserva o estado da demonstração entre rotas.

Os testes SQLite automatizados exercitam o contrato de SQL e transações por um adaptador Node. Eles não substituem a execução do expo-sqlite no aparelho Android. A prévia web usa armazenamento de navegador e também não certifica o módulo nativo.

## Validação Android com Expo Go

O aparelho precisa de Expo Go compatível com SDK 58 e da mesma rede do computador. Na pasta mobile, executar npm ci e npm start; ler o QR do terminal. Seguir o roteiro do README do aplicativo. Registrar especialmente:

- Abertura do banco SQLite e persistência após encerrar e reabrir o projeto.
- Inclusão de fotos da câmera/galeria e documentos, com bytes preservados fora do cache temporário.
- Criação, edição, movimentação e conclusão em modo avião após a carga inicial.
- Respeito ao limite de 24 horas sem perder operações pendentes.
- Teclado, rolagem, botão voltar do Android e áreas inferiores acessíveis.

## Pendências para operação real

Login e sessão reais, armazenamento separado por conta/empresa, sincronização idempotente, revisão de conflitos, transporte remoto de arquivos, presença compartilhada com a web e paridade administrativa continuam nas entregas M2 e M3. Push remoto, abertura completamente offline em build próprio, migração entre versões instaladas e piloto iOS estão na M4. Biometria e bloqueio permanecem na etapa futura M5.
