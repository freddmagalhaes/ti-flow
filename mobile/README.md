# TI Flow para Android e iOS

Primeira entrega M1, versão 0.1.0: demonstração local em React Native e Expo SDK 58, para validar no Expo Go do Android. Nenhuma conta real, chave Supabase ou operação de produção é utilizada. A interface explica esta separação e mantém o envio remoto desabilitado.

## Executar no Expo Go

Com Node compatível com o SDK Expo instalado, abra um terminal nesta pasta:

```powershell
npm ci
npm start
```

Abra o Expo Go no Android e leia o QR exibido no terminal. Computador e telefone devem estar na mesma rede. O Expo Go deve suportar o SDK 58; se houver incompatibilidade, consulte a versão suportada no próprio aplicativo antes de mudar dependências. Não atualize apenas o pacote React Native isoladamente.

Se a rede impedir o acesso LAN, execute `npx expo start --go --tunnel`. O túnel pode exigir instalação de um pacote adicional, e sua URL é temporária. A primeira carga do projeto exige conexão ao computador. O Expo Go é um ambiente de desenvolvimento; abertura totalmente offline e sobrevivência a atualizações precisam também de teste em um build próprio.

## O que testar nesta entrega

1. Toque em Explorar demonstração. Existem quatro cards fictícios e uma equipe de demonstração.
2. Crie uma atividade, mova entre as quatro etapas, edite e confira que um novo formulário começa vazio.
3. No card Preparar notebooks da equipe, abra Subtarefas. A segunda fica bloqueada até concluir a primeira. Tente reabrir a primeira depois de iniciar a segunda; a regra deve impedir a operação.
4. Desconecte a rede depois de carregar o projeto. Crie um card, comente e inclua uma foto/documento. Feche e reabra o projeto quando viável no Expo Go e confira os registros. O teste de partida fria offline será repetido em build próprio.
5. Consulte Pendências: cada ação fica preservada na fila; o aplicativo não simula aceite de servidor nem esvazia a fila ao detectar rede.
6. Conclua um card e encontre-o no Histórico. A edição e exclusão ficam indisponíveis. Uma continuação local mantém o vínculo ao original.
7. Troque o tema e reabra o projeto. A aparência fica persistida. Em Mais, renove somente a sessão fictícia caso as 24 horas tenham expirado; isso não apaga registros.

O banco nativo se chama ti-flow-mobile-demo.db e usa SQLite. Arquivos selecionados são copiados para documents/ti-flow-demo/demo-alex/demo-company. Desinstalar o Expo Go ou limpar seus dados pode remover o armazenamento local; isto não é uma forma de backup. Não use fotos ou informações reais de clientes nesta demonstração.

## Verificações de desenvolvimento

```powershell
npm run typecheck
npm run export:android
npx expo-doctor
npm run lint
```

Na raiz do repositório, `npm test` inclui testes do domínio móvel e do contrato SQLite, além da suíte web existente. A prévia opcional `npm run web` usa storage.web.ts, separado do SQLite nativo. Fotos/documentos persistentes são validados no dispositivo. A prévia web não deve ser publicada como substituta do site.

A navegação usa Expo Router em src/app. O layout mantém a demonstração carregada entre as rotas de início, quadro, sincronização, configurações e edição de atividades.

## Documentação e próximas entregas

- [Escopo aprovado](../docs/mobile/ESCOPO.md)
- [Arquitetura e contrato de sincronização](../docs/mobile/ARQUITETURA.md)

A M2 conectará autenticação real e uma API de sincronização idempotente com tratamento de conflitos e dados separados por conta/empresa. A M3 completará administração, arquivos remotos e presença com a web. A M4 validará push e distribuição Android/iOS. Biometria e bloqueio permanecem na M5. Todos os itens continuam no escopo; a M1 não equivale ao aplicativo de produção concluído.
