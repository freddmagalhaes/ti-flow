# Arquitetura do TI Flow móvel

## Organização e armazenamento

O site permanece na raiz. O aplicativo fica em mobile/, com package.json e lockfile próprios. A Vercel compila somente o site. O aplicativo usa o mesmo backend Supabase; a demonstração nunca envia registros para ele.

A versão 0.2.0 mantém o SQLite ti-flow-mobile-demo.db para preservar a M1. Cada linha de workspace contém snapshot, fila e conflitos numa transação, sob a chave modo:conta:empresa. A UI adota o estado após a gravação. O nome histórico do banco não indica que ele contém apenas demonstração. Schemas desconhecidos falham preservando os dados; não existe reinicialização automática. A normalização futura deverá preservar a fila.

A prévia usa storage.web.ts e continua em demonstração. Login real é nativo. Nenhuma política CORS do site foi relaxada.

## Autenticação e acesso offline

auth.ts reutiliza auth/login e auth/password da função ti-flow. A troca de senha no primeiro acesso é mantida. Somente o refresh token e os marcos de identidade/validação ficam no SecureStore; o access token permanece em memória e senhas não são persistidas. O app recebe somente chave publicável.

O prazo offline é de 24 horas após validação autenticada. Detectar rede não renova o prazo. O último horário observado no SecureStore permite recusar regressão de relógio. Expiração oculta cards e preserva a fila. Revogação detectada online bloqueia o cache até novo login válido; offline só será conhecida ao reconectar.

Logout remove a credencial local e tenta encerrar somente a sessão atual, sem encerrar sessões do site. Troca de conta/empresa avisa sobre pendências e mantém escopos separados. Primeiro acesso e seleção de empresa pelo administrador do sistema exigem conexão.

## Sincronização durável

sync.ts é o motor puro; transport.ts adapta ao Supabase. Cada operação guarda UUID estável, conta, empresa, card, versão base, payload, antes/depois e predecessor. O UUID local é definitivo; o servidor gera o número oficial.

A migração 20261201143056_mobile_offline_sync.sql cria mobile_snapshot e mobile_sync_operation, wrappers SECURITY INVOKER de funções privadas com search_path fixo e autorização explícita. Só authenticated pode executar. Sessão efetiva, perfil ativo, senha, empresa e atribuição são revalidados. A tabela privada de recibos tem RLS e nenhum acesso direto para clientes.

Mutação e recibo são gravados na mesma transação. Mesmo ID e corpo retorna o recibo; reutilizar ID com outro corpo é recusado. Um lock serializa retentativas. A fila só remove a operação após persistir a confirmação. Falha de rede/disco mantém retentativa possível. Predecessores confirmados determinam versão para operações sequenciais, inclusive subtarefas e reabertura.

O snapshot completo é paginado em 250 UUIDs e inclui concluídos/excluídos. Cards pendentes locais são preservados até confirmação ou revisão. Não existe cursor incremental nesta entrega. Sincroniza ao abrir, retomar, reconectar e pelo botão; envio com app fechado não é garantido.

Campos independentes podem ser combinados. Disputa no mesmo campo, conclusão/exclusão concorrente e sequência incompatível geram conflito sem sobrescrita. Comentários/anexos usam IDs de operação. Adotar servidor arquiva versão local e cadeia dependente para consulta, inclusive continuações; não há atualização forçada. Conteúdo pertinente pode ser reaplicado manualmente após revisão.

## Fotos e documentos

Arquivos são copiados para documents/ti-flow/modo/conta/empresa antes da confirmação local. O snapshot guarda URI e metadados; bytes ficam no sistema de arquivos. Upload usa ArrayBuffer no bucket privado attachments, caminho cardUUID/operationUUID.ext, sem upsert. O RPC só associa arquivo já enviado e valida origem, extensão, nome e tamanho informado. O bucket mantém os próprios limites e permissões.

Download explícito usa URL assinada temporária; a URL não é persistida. Bytes baixados ficam disponíveis offline. Não há descarte automático de arquivo pendente. Limite global, retenção, limpeza de cache e proteção adicional do banco local precisam ser definidos antes do piloto de produção.

## Próximas etapas

M3: administração equivalente ao site e presença autorizada web/app. Presence será informativa, sem lock e sem substituir a fila. M4: build próprio, push discreto, partida fria offline, atualização e iOS. M5: biometria e bloqueio.

Testes usam domínio puro, SQLite via adaptador Node e PostgreSQL via PGlite. TypeScript, lint e exportação não substituem testar módulos nativos no telefone.

## Administração, presença e push (0.3.0)

AdminPanel reutiliza os endpoints autorizados da função ti-flow. Dados administrativos ficam em memória e exigem rede. Presença usa card_presence com instância aleatória e heartbeat de 15 s; tabela privada, TTL 60 s, identidade e nome derivados do servidor. Sem dependência de políticas de canais Realtime cacheadas. O aviso na web e no celular não substitui controle de versão.

cardAudit consulta audit_events filtrados por empresa e card, em páginas de 100, e grava o conteúdo baixado no snapshot do mesmo escopo. A preferência wifiOnlyUploads devolve deferred para anexos; mantém a cadeia dependente sem criar conflito e permite sincronizar outros cards.

Migração 20261202134136_mobile_presence_and_push.sql cria dispositivos privados e fila de push; opt-in exige sessão válida. Só service_role processa filas e recibos. Atribuições e avisos comerciais de prazo são revalidados contra conta/empresa, responsável, conclusão/exclusão e data. mobile-push.ts roda no worker existente, independentemente da configuração Resend. Tokens inválidos são desativados; recibos são consultados após 15 minutos. Não há garantia exactly-once do serviço Expo em falha de rede ambígua.

EAS usa perfis development, preview (APK) e production (AAB). app.config.js lê GOOGLE_SERVICES_JSON somente como caminho de arquivo no build; a configuração pública expõe apenas o sinal de disponibilidade, nunca a credencial FCM. Projeto Expo: 8a150444-0d41-403e-b6c1-c83ea0ddd6f3. O Firebase ainda é dependência externa para ativar push Android.
