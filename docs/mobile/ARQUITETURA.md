# Arquitetura do TI Flow móvel

## Organização do repositório

O site continua na raiz e usa seu package.json e lockfile atuais. O aplicativo fica em mobile/, com package.json e package-lock.json próprios. O build da Vercel continua compilando apenas o site. Não há novo projeto Supabase nem cópia de dados de produção para demonstração.

## Estado da primeira entrega

A M1 usa dados fictícios e um módulo de domínio puro em mobile/src/model.ts. Datas, estados, prioridade, imutabilidade de concluídos, continuação vinculada e dependência entre subtarefas seguem o contrato funcional da web. Testes comparam estados e verificam os casos de falha. A integração futura deverá concentrar contratos compartilháveis sem importar componentes DOM para React Native.

O armazenamento nativo mobile/src/storage.ts usa expo-sqlite. O banco ti-flow-mobile-demo.db mantém, por escopo de conta/empresa, um snapshot versionado de cards e da fila de operações. Uma única transação persiste ambos; a UI só adota o novo estado após a escrita bem-sucedida. A cópia serializada evita uma migração prematura de produção; a M2 migrará para tabelas de entidades, outbox, conflitos, tombstones e cursores conforme o contrato de sincronização. Migrações devem preservar filas antigas e falhar sem reinicializar o banco silenciosamente.

A prévia no navegador resolve storage.web.ts, com armazenamento local separado da versão nativa. Ela serve para conferir layout e interação; não comprova SQLite no Android. Não se deve usar o armazenamento web como evidência de teste nativo.

## Contrato de operações planejado

Uma operação terá operation_id estável, account_id, company_id, activity_id local/definitivo, tipo, payload permitido, base_version, depends_on e created_at. O servidor devolverá accepted, conflict, rejected ou retryable com a versão resultante e o mapeamento de IDs. Timestamp do celular não define precedência. A confirmação deve ser persistida no servidor antes da resposta para permitir retentativas idempotentes.

As verificações existentes no banco continuam autoritativas. A futura API de sincronização não poderá aceitar número do card, vínculos imutáveis, empresa ou autor arbitrários. Operações de subtarefas dependentes serão processadas sequencialmente. Cards concluídos ou excluídos devem produzir revisão, não atualização forçada. Comentários e anexos precisam de IDs de operação próprios para evitar repetição.

Realtime Presence será usado para presença, não como fonte de verdade nem mecanismo de sincronização durável. As mensagens transportarão apenas os dados mínimos e exigirão autorização de acesso ao card.

## Autenticação e acesso offline planejados

A M2 usará a identidade do backend existente, incluindo troca obrigatória de senha e validação da sessão. Dados reais não podem ser habilitados por alterar o modo demo no armazenamento. A validação online estabelece o prazo de 24 horas; mudanças regressivas do relógio exigem revalidação. Contas desativadas e empresas suspensas não podem enviar operações. Tokens não ficam no banco de cards e nenhuma chave administrativa é enviada ao aparelho.

## Arquivos

Arquivos selecionados são copiados do cache do seletor para documents/ do app antes da confirmação local. O snapshot guarda URI, nome, tipo e tamanho; os bytes ficam no sistema de arquivos. O envio remoto e a limpeza posterior aguardam M2/M3. Uma falha ao salvar o card deve remover somente a cópia recém-criada, preservando as demais.

## Validação e publicação

TypeScript valida o app; o Metro exporta o bundle Android para detectar módulos incompatíveis; testes de domínio rodam no conjunto existente da raiz. Expo Doctor verifica o conjunto de dependências. A validação física de SQLite, câmera, seletor de documentos e retomada fica registrada separadamente e depende do aparelho Android com Expo Go.

Push remoto, associação de links, criptografia SQLCipher e execução em segundo plano exigem avaliação em build próprio; não fazem parte da certificação da M1 no Expo Go. A disponibilidade iOS continua no escopo, com teste físico na M4.
