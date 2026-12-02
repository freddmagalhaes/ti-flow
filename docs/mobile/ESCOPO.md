# Escopo do TI Flow para dispositivos móveis

O aplicativo Android e iOS permitirá acompanhar e operar os flows e seus cards, inclusive sem internet. A base aprovada é React Native com Expo, SQLite no aparelho e o backend Supabase existente. A validação inicial será feita no Expo Go em um celular Android. Este documento registra as decisões de produto aprovadas em 30 de novembro de 2026.

## Acessos e conteúdo

O login identifica a empresa e o perfil; não haverá lista pública de clientes. Técnicos e gestores continuam sujeitos às permissões existentes. Administradores das empresas terão as informações e funções do site dentro de sua empresa. O administrador do sistema poderá selecionar e administrar as empresas após autenticar.

O aplicativo terá início com minhas atividades, prazos e pendências; quadro A FAZER, EM DESENVOLVIMENTO, AGUARDANDO e EM TESTE; detalhes do card, descrição, responsável, prioridade, datas, comentários, anexos, subtarefas e histórico. A movimentação deve funcionar por botão em telas pequenas. Cards concluídos continuam imutáveis e saem do quadro; reabrir cria uma continuação com novo ID e vínculo imutável ao original. A exclusão continua limitada a cards não concluídos, com confirmação e auditoria.

As subtarefas mantêm início e fim previstos e a opção de bloquear a próxima até a conclusão real da anterior. A sequência offline concluir A, iniciar B e concluir B deve ser sincronizada na ordem em que ocorreu. A data prevista não libera um bloqueio.

## Operação sem internet

O primeiro acesso e a carga inicial exigem internet. As atividades baixadas, seus dados pertinentes e novas atividades poderão ser consultados e alterados offline por até 24 horas desde a última validação online bem-sucedida. O prazo não será renovado por simplesmente detectar uma rede. Após expirar, o app exige validação para continuar trabalhando e preserva todas as pendências.

As ações administrativas, gestão de contas/permissões e cobrança exigirão conexão. A revogação de acesso ocorrida enquanto o aparelho está desconectado será conhecida na próxima comunicação com o servidor. O servidor revalida a autorização antes de aceitar operações locais.

Cada alteração deve ser persistida no dispositivo antes de a interface indicar sucesso. O usuário verá estados distintos: salvo no dispositivo, aguardando sincronização, sincronizado, falha e conflito. Conclusão offline aparece como conclusão pendente de sincronização. Alterações pendentes não podem ser removidas por falha de rede, fechamento do app ou atualização de versão.

## Sincronização e conflitos

Uma fila durável registra IDs únicos, conta, empresa, card, versão base, dependência da operação anterior e ordem das ações. O servidor deduplica retentativas por ID e devolve resultados persistidos. O UUID criado no aparelho é preservado no servidor; o número oficial é atribuído pelo servidor. Atualizações incrementais precisam incluir exclusões e conclusões para não ressuscitar registros antigos.

Conflitos em flows e cards serão informados aos usuários afetados. Alterações compatíveis em campos diferentes poderão ser combinadas; disputas no mesmo campo, conclusão concorrente ou dependências incompatíveis exigirão revisão. O servidor não será sobrescrito silenciosamente. A versão local deve continuar recuperável quando um card tiver sido concluído ou excluído por outra pessoa.

A sincronização ocorrerá ao conectar, abrir ou retomar o aplicativo, além do botão Sincronizar agora. A tela exibirá a última sincronização, pendências e falhas. Execução com o app fechado depende das restrições do sistema operacional e não oferece garantia de envio imediato.

## Presença na web e no aplicativo

Os cards mostrarão quem está visualizando ou editando enquanto conectado. O aviso não bloqueia o card. A presença expira ao perder a conexão e não informa edições ainda offline. Canais e mensagens devem ser autorizados por empresa/card, sem revelar usuários de outros clientes. A funcionalidade será entregue também na web.

## Fotos, arquivos e privacidade

O usuário poderá fotografar, selecionar imagens e incluir documentos offline. Arquivos pendentes serão copiados para armazenamento persistente do aplicativo antes de entrar na fila. As restrições atuais de tipo e tamanho continuam valendo, inclusive no servidor. Downloads para consulta offline e envio de arquivos grandes somente por Wi-Fi terão controles próprios. Não deve haver descarte automático de arquivos cujo envio ainda não foi confirmado.

Os dados locais e filas ficam separados por conta e empresa. Sair ou trocar de conta exige aviso quando há pendências, sem perda silenciosa. Tokens de sessão devem usar armazenamento seguro do sistema; senhas não serão persistidas. A política de limpeza de dados depois do envio e o limite total de armazenamento precisam ser fechados antes do piloto com dados reais.

Notificações serão discretas, sem conteúdo sensível na tela bloqueada por padrão, e abrirão o card mediante autenticação. Push remoto será validado em um build próprio. Biometria e bloqueio por código do dispositivo permanecem no escopo, em uma etapa futura, e não entram na primeira entrega.

## Etapas de entrega

| Etapa | Entrega | Estado inicial |
| --- | --- | --- |
| M1 | Aplicativo Expo navegável com demonstração local, quatro etapas, CRUD de cards, subtarefas e fila local em SQLite | Implementada; abertura confirmada pelo usuário no Android |
| M2 | Login real, cache por conta/empresa, contrato de sincronização idempotente, prazo offline validado e conflitos entre dispositivos | Implementada em 02/12/2026; validação autenticada no Android pendente |
| M3 | Presença autorizada compartilhada com a web e administração equivalente ao site | Implementada em 02/12/2026; validação física pendente |
| M4 | Build próprio, push discreto, testes de abertura offline, atualização de banco, piloto Android/iOS e distribuição | Integração e perfis preparados; APK Android em geração; Firebase/FCM e piloto físico pendentes |
| M5 | Biometria e bloqueio por código, sem remover estes itens do produto | Planejada para depois |

Comentários e anexos remotos foram antecipados para a M2. Downloads são explícitos; arquivos não baixados não ficam disponíveis offline. A sincronização atual busca o snapshot completo em páginas de 250 cards, incluindo exclusões, em vez de usar cursor incremental.

Cada etapa será versionada no mesmo repositório. A M1 é uma demonstração identificada: não autentica usuários reais, não envia operações ao Supabase e não confirma sincronização fictícia. A paridade administrativa completa faz parte das etapas seguintes, não está concluída por exibir uma tela de menu.

## Critérios de aceitação do piloto

1. Criar, editar, mover e concluir um card em modo avião, sem perder dados ao encerrar e reabrir o aplicativo.
2. Incluir uma foto e um documento offline; concluir o envio posteriormente sem duplicação.
3. Recuperar a conexão e sincronizar uma cadeia de criação, edição, subtarefas e conclusão na ordem correta.
4. Repetir uma requisição cujo resultado se perdeu na rede sem duplicar card, comentário, arquivo ou notificação.
5. Editar o mesmo card na web e no celular e resolver o conflito preservando as duas versões.
6. Bloquear a continuação do trabalho offline ao completar 24 horas, sem apagar pendências; revalidar acesso ao conectar.
7. Impedir vazamento de dados na troca de conta, empresa ou perfil e recusar ações após revogação de permissões.
8. Preservar dados e fila ao atualizar a versão do aplicativo e apresentar falhas de armazenamento de forma explícita.
9. Confirmar em aparelhos Android e iOS o comportamento de notificações, retomada e atualização. Expo Go sozinho não certifica estas condições de produção.

## Referências técnicas

- [Expo e desenvolvimento em dispositivo](https://docs.expo.dev/get-started/start-developing/)
- [SQLite no Expo](https://docs.expo.dev/versions/latest/sdk/sqlite/)
- [Arquivos persistentes](https://docs.expo.dev/versions/latest/sdk/filesystem/)
- [Limitações do Expo Go](https://docs.expo.dev/develop/development-builds/faq/)

## Entrega 0.3.0 — 2 de dezembro de 2026

Administração nativa online inclui perfil/foto/avatar, dados da empresa, cadastro/edição/ativação de usuários e reenvio do par de e-mails, cadastro/suspensão de empresas pelo administrador do sistema, cobrança Asaas, contatos, newsletter e preferências. Alterar senha encerra a sessão. O servidor conserva os limites de cada perfil e o e-mail/login pessoais protegidos.

Presença usa batimentos autenticados a cada 15 segundos e expira após 60 segundos sem atualização; nomes e horários vêm do banco, sem confiança em payloads de presença dos clientes. Não é lock. A implementação por RPC substitui o transporte Realtime previsto, preservando isolamento por card/empresa e validando a sessão em cada chamada.

O histórico do card é paginado e os eventos baixados ficam disponíveis offline. Envio de anexos pode aguardar Wi-Fi, sem paralisar cards independentes.

Push é opt-in por conta/aparelho. Mensagens são genéricas, sem título, empresa, prazo ou texto do card, sem som e com acesso validado ao tocar. A fila possui retentativas e consulta de recibos Expo; aceitação não equivale à entrega, e falhas ambíguas de rede podem repetir uma notificação. Expo Go não valida push remoto no Android. Firebase/FCM v1 ainda não foram configurados pelo usuário. Biometria/bloqueio continuam adiados na M5.
