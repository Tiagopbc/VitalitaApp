# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Idioma

Documentação, commits, PRs e comentários deste repositório são em **português**. Commits seguem Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`).

## Máquina de desenvolvimento

MacBook Pro M3 (Apple Silicon, arm64) com **8 GB de RAM**. Duas consequências práticas:

- Os 8 GB são o limite real ao rodar o emulador do Firestore (JVM, `npm run test:rules`) junto com o Vite e o navegador. Rode as suítes pesadas em série, não em paralelo.
- Há um Mac disponível, então build para iOS é possível localmente — o que falta para um shell nativo (Capacitor) é só o Apple Developer Program pago. Ver "Sobre virar app nativo".

## Comandos

O projeto roda em **Node 24 + npm 11** — use um gerenciador que leia o `.nvmrc` e instale com o `npm` que vem junto. Não é preferência de estilo; ver "Armadilhas".

```bash
npm run dev              # Vite em http://localhost:5175 (porta FIXA, ver "Portas" abaixo)
npm run build            # build de produção em dist/
npm run preview          # serve o build em http://localhost:4173 (porta fixa)
npm run lint             # ESLint — o CI reprova por lint
npm run knip             # código morto — o CI reprova se sobrar arquivo/export sem uso
npm test -- --run        # Vitest sem watch (`npm test` sozinho fica em watch)
npm run test:rules       # regras do Firestore no emulador — exige Java 21
npm run test:e2e         # percorre o app no navegador, contra emuladores — exige Java 21
npm run test:coverage
```

Um teste isolado:

```bash
npm test -- --run src/services/workoutService.test.js
npm test -- --run -t "nome do caso"
```

Antes de commitar, rode a mesma sequência do CI — ele executa lint, knip, Vitest, regras do Firestore, build e coverage:

```bash
npm run lint && npm run knip && npm test -- --run && npm run build
```

O E2E (`playwright.config.js`, `tests/e2e/`) roda o build de produção no modo `e2e` do Vite, com o `.env.e2e` fictício. **`VITE_*` nova que aponte para serviço real precisa entrar vazia no `.env.e2e`**, senão o valor do `.env.local` vaza para o teste. Usa as portas 4174, 8080 e 9099: não rode junto com o `test:rules`. Ver ADR-0007.

Vitest tem duas configurações: `vitest.config.js` (jsdom; cobre `src/**` e `api/**`, alias `@` → `src/`) e `vitest.rules.config.js` (node; só `tests/security/`, sem paralelismo).

## Arquitetura

PWA em React 19 + Vite, com Firebase Auth e Cloud Firestore direto do cliente. Não há servidor próprio além de três funções serverless na Vercel (`api/`) para push. Detalhes em [docs/architecture.md](docs/architecture.md) e [MANUAL_TECNICO.md](MANUAL_TECNICO.md).

- `src/AppAuthed.jsx` — árvore de rotas autenticadas e preload de telas. A raiz de `src/` é só isso, `App.jsx`, `main.jsx`, a inicialização do Firebase e do Sentry e o CSS global; componente e contexto moram em `src/components/` e `src/context/` (`src/estrutura.test.js` garante).
- `src/context/AuthContext.jsx` — usuário autenticado e perfil; `src/context/WorkoutContext.jsx` — treino ativo, persistência e detecção de sessão fantasma.
- `src/services/` — todo acesso a Firebase e regra de negócio compartilhada.
- `src/utils/` — helpers puros (estatísticas, storage, observabilidade).

**Padrão orquestrador + sub-hooks.** Hooks grandes são um orquestrador fino compondo sub-hooks num diretório irmão: `useWorkoutSession.js` compõe `hooks/workout-session/*` (loader, sync, ações de série, finalização). O mesmo vale para `services/sessions/`, `services/workouts/` (que `workoutService.js` só reexporta como fachada), `hooks/workout-execution/`, `hooks/profile/` e para as quatro páginas quebradas na revisão geral: `HistoryPage` (`hooks/history/`), `HomeDashboard` (`hooks/home/`), `CreateWorkoutPage` (`hooks/create-workout/`) e `WorkoutsPage` (`hooks/workouts/`), cada uma com os componentes em `components/<página>/` — e, depois do milestone, `LoginPage` (`hooks/login/`, UI em `components/auth/`), `TrainerDashboard` (`hooks/trainer/`) e `WorkoutExecutionPage` (que já compunha `hooks/workout-execution/`). Nenhuma página passa de ~300 linhas. Ao quebrar página ou hook grande, siga esse formato em vez de criar um arquivo novo solto.

**Integrações são defensivas.** Sentry e App Check são opcionais e inicializados sob demanda; falha em qualquer um deles nunca pode impedir o boot do app. O Sentry declara um `dataCollection` explícito (sem dados do usuário, cookies, cabeçalhos, corpo nem parâmetros de URL): o Sentry 11 ignora o antigo `sendDefaultPii` e, sem isso, pede ao servidor que deduza o IP (`infer_ip: "auto"`). `src/sentry.test.js` inicia o SDK de verdade e trava isso — olhe esse teste em todo major do Sentry.

## Armadilhas específicas deste projeto

Ler antes de "consertar" algo que parece quebrado — vários destes já foram decisões conscientes.

**Node 24 + npm 11 é requisito do lockfile, não preferência.** Desde 04/08/2026 tudo aponta para o 24: `.nvmrc`, `engines.node: "24.x"`, `packageManager: npm@11.17.0` e `node-version: 24` no `ci.yml`. Historicamente o npm 10 e o npm 11 discordavam sobre 14 entradas aninhadas do `package-lock.json` (subárvore de proxy do `puppeteer-core`, transitiva do `lighthouse`) e cada um era coerente consigo mesmo; o que quebrava era **escritor e leitor em majors diferentes**, e só aparecia no CI, que usa `npm ci` (estrito) e falha com `EUSAGE / Missing: proxy-agent@... from lock file`. Foi a causa do incidente de 23/07/2026, quando o CI ainda rodava Node 22. Essa subárvore saiu do lock em 17/09/2026, junto com o `lighthouse` — mas **a regra continua valendo, agora por um motivo mais duro**: medido na mesma data, o npm 10 nem resolve mais a árvore deste `package.json`, quebrando com `Cannot read properties of null (reading 'edgesOut')` antes de escrever qualquer lock. Minor e patch do npm são inofensivos, e `npm ci` é seguro em qualquer versão — ele instala a partir do lock e nunca escreve nele. Ao subir o Node major no futuro, regere o lockfile **no mesmo commit** que muda o `ci.yml`.

**Gerenciador de versão de Node só vale em shell interativo.** O hook do `fnm`/`nvm` mora no `~/.zshrc`, que não é sourceado em shell não-interativo — então comandos rodados por agente ou script caem no Node do sistema, não no do `.nvmrc`. Confira com `node -v` antes de concluir que a máquina está na versão errada, e use `fnm exec --using=24 -- <comando>` quando a versão importar de verdade.

**A API key do Firebase é pública e não deve ser rotacionada.** Ela é embutida no bundle por design e apenas identifica o projeto. Quem controla acesso são `firestore.rules`, as restrições da chave e o App Check. Um alerta de secret scanning já foi fechado como *won't fix* por isso (21/07/2026); se reaparecer, confira as restrições em vez de gerar chave nova. Detalhes em [MANUAL_TECNICO.md](MANUAL_TECNICO.md) §7.

**Portas de dev são fixas de propósito.** A API key restringe referrers e o console do Google rejeita curinga de porta, então `5175` (dev) e `4173` (preview) estão fixados em `vite.config.js` e registrados na chave. Não os altere.

**O login com Google passa pelo próprio domínio do app, via rewrite.** Desde a #149, o `vercel.json` repassa `/__/auth/*` ao handler do Firebase e `VITE_FIREBASE_AUTH_DOMAIN` (produção) aponta para o domínio do app — com o `firebaseapp.com`, o Safari do iPhone tratava o handler como terceiro e negava o `sessionStorage` de forma intermitente. Não mova o rewrite para depois do catch-all do `index.html`, não volte `/__/auth/*` para `X-Frame-Options: DENY` (o SDK emoldura `/__/auth/iframe` no próprio app) e não tire `/__/auth/` do `navigateFallbackDenylist` do Workbox (o service worker serviria o app no lugar do handler). `api/vercel-json.test.js` cobre os três. Detalhes em [MANUAL_TECNICO.md](MANUAL_TECNICO.md) §4.1.

**Origem externa nova precisa entrar na CSP do `vercel.json`.** A `Content-Security-Policy` só deixa carregar script, conexão e iframe das origens listadas. O Vite não aplica o `vercel.json`, então um SDK, `fetch` ou iframe para domínio novo funciona em `npm run dev` e no `npm run preview` e falha só na Vercel, com "violates the following Content Security Policy directive" no console. Script inline no `index.html` também é bloqueado. Para o que cada origem serve, ver [MANUAL_TECNICO.md](MANUAL_TECNICO.md) §7.5; `api/vercel-json.test.js` trava as atuais.

**Previews da Vercel não autenticam nem leem o Firestore.** Curinga parcial de subdomínio (`vitalita-*.vercel.app`) não é aceito pelo console. Antes de concluir que um PR quebrou o app em preview, verifique se não é isso.

**`VITE_*` é embutida em tempo de build.** Mudar variável na Vercel não tem efeito sem redeploy.

**Três configurações não chegam pelo service worker e exigem reinstalar o app:** o `apple-mobile-web-app-status-bar-style`, o `apple-touch-icon` e o nome do atalho (`apple-mobile-web-app-title`, ou o `<title>`). O iOS as lê ao *montar a janela*, na instalação — nem "Atualizar Agora" nem matar o app aplicam; só remover o ícone da tela de início e adicionar de novo pelo Safari. Todo o resto chega normalmente pelo precache. Desde 18/08/2026 o app avisa sozinho: o `vite.config.js` extrai do `index.html` uma assinatura dessas três coisas e o `PwaReinstallNotice` compara com a que valia na instalação. A assinatura é derivada dos valores reais, então **não há número para lembrar de bumpar** — e editar comentário no `index.html` não dispara aviso falso. A detecção vale da *próxima* mudança em diante: o iOS não expõe o que leu, então quem já está com a janela velha hoje não é avisado. Ver `src/utils/windowConfig.js`.

**`user_stats` não existe mais no servidor.** A Cloud Function que recalculava o agregado, a flag `VITE_ENABLE_SERVER_USER_STATS` e o `userStatsService` foram removidos em 09/11/2026 (ADR-0006). Totais, streaks e conquistas são calculados no cliente a partir das sessões recentes (`publishStats` em `hooks/home/useHomeDashboardData.js` e `hooks/profile/useAchievements.js`), e essa é a única fonte. Não recrie a coleção nem a leitura dela sem ADR novo.

**Nunca importe `firebase/auth` (ou qualquer pacote do Firebase) dinamicamente.** Todo o app importa esses pacotes de forma estática (`src/firebaseAuth.js`, `src/firebaseDb.js`). Um único `await import('firebase/auth')` fez o `manualChunks` (na época, Rollup) emitir o `vendor-firebase-app` com dependência circular, e o app **não passa da tela "Carregando..."** em produção, com `Cannot access 're' before initialization`. Aconteceu em 23/07/2026 e derrubou produção. A exceção é o `firebase/app-check`, sempre importado só de forma dinâmica e fora dos grupos de chunk — ver o skill `boot-producao-firebase`.

**A divisão de chunks segue a direção das dependências.** Desde o vite 8 o bundle é do Rolldown, que ignora o `onlyExplicitManualChunks` e leva as dependências de cada grupo para dentro dele. Por isso os grupos de `build.rolldownOptions.output.codeSplitting.groups` têm prioridade maior para quem é dependência (React, a base `@firebase/app`/`util`/`component`/`logger`/`idb`) do que para quem depende dele (lucide, router, Auth, Firestore); invertido, o chunk de ícones ou o do Firestore inteiro entra no boot. Boot medido em 13/11/2026: 115,5 KB gzip. `vite.config.test.js` trava as regras; mexeu em grupo, meça o boot antes e depois (skill `verificacao-build-producao`).

**Build de produção só é verificado rodando o bundle, com as flags de produção ligadas.** `npm run build` prova que compila, não que executa — e um `npm run preview` sem as `VITE_*` de produção pode esconder o bug, porque o bundler remove por tree-shaking o código que a flag desliga. Foi assim que a quebra acima escapou. Para reproduzir o build real: `VITE_ENABLE_PDF_IMPORT=true npm run build && npm run preview` e abra http://localhost:4173.

**Import relativo em `api/` precisa de extensão.** As funções rodam em Node puro e o projeto é ESM: `./_lib/firebaseToken` sem `.js` passa no Vitest, que resolve pelo Vite, e derruba a função em produção com `ERR_MODULE_NOT_FOUND` antes da primeira linha. Do #119 (22/10/2026) até a correção, isso deixou fora do ar o agendamento e o cancelamento do push de descanso e a importação por PDF, com o CI verde. No app, o sintoma é o banner âmbar "Não foi possível agendar o aviso em segundo plano". `api/imports-esm.test.js` carrega cada função em Node de verdade para isso não voltar.

**A importação por PDF é a única funcionalidade paga e tem armadilhas próprias** (custo por requisição, três env vars, decomposição de bi-sets, fila de revisão). Mexendo em `api/parse-workout-pdf.js`, `workoutPdfImport.js` ou no botão de importar treino? **Invoque o skill `importacao-pdf-treino`** antes.

**Toda escrita em `workout_templates` passa por `workoutService`.** `createTemplate`/`updateTemplate` são o caminho único usado pela criação manual, pela biblioteca de modelos (`src/data/starterWorkouts.js`) e pela importação por PDF. Não volte a chamar `addDoc` direto numa página.

**`await` em escrita do Firestore só termina quando o servidor confirma.** Sem rede, a escrita entra na fila e a promessa fica pendente até a conexão voltar; em fluxo que precisa andar offline, use `settleWrite` (`src/utils/settleWrite.js`). O treino finalizado passa por `services/sessions/finishedSessionService.js`: ao finalizar, o backup local muda para uma chave própria com o id da sessão gravada e só some com a confirmação do servidor, para não perder nem duplicar treino. O `finishSession` devolve esse id.

**As `firestore.rules` só validam chaves de topo.** Campo *dentro* do array `exercises` não precisa ser liberado; campo novo no **topo** do documento, sim — e aí exige cenário em `tests/security/firestore.rules.test.js`. Ver [docs/security-rules.md](docs/security-rules.md).

**O push de descanso não usa FCM** (é Web Push/VAPID via QStash) **e só é testável em iPhone com a tela bloqueada.** Mexendo nele? **Invoque o skill `push-descanso`** — e os três comportamentos de 18/08/2026 já foram validados em aparelho em 28/08/2026, com procedimento e método de conferência pelos logs da Vercel em [docs/validacao-push-descanso-ios.md](docs/validacao-push-descanso-ios.md).

**Majors de dependência entram um por vez, pelos PRs do Dependabot** (`.github/dependabot.yml`: raiz e Actions, semanal, minor e patch agrupados num PR só; `vitest` e `@vitest/*` num grupo próprio, porque o coverage-v8 exige a mesma versão; `firebase` e `@firebase/*` noutro, porque o `@firebase/rules-unit-testing` acompanha o major do firebase). Já entraram (12/11/2026): Sentry 11 (com o `dataCollection` acima), vite 8 (com os grupos do Rolldown) e globals 17. Antes do merge, teste o PR **com a `main` atual juntada localmente** — a branch do Dependabot costuma estar atrás — e, se o pacote chega ao app, rode o build de produção no preview. O repositório não tem auto-merge: `gh pr merge --auto` só funciona se o CI já terminou, e cada merge muda o lockfile e põe os outros PRs em conflito (o Dependabot refaz sozinho). **Mudar `directory`/`directories` de uma entrada do `dependabot.yml` torna órfãos os PRs abertos por ela**: `@dependabot rebase` passa a responder que a entrada foi apagada, e o PR só serve para fechar e esperar a recriação — foi o que aconteceu com 9 PRs depois do #155. **`@dependabot recreate` refaz o PR com as mesmas dependências que ele já tinha**, mesmo depois de um grupo novo no `dependabot.yml`: em 14/11/2026 o #156 voltou só com o vitest e o #194 só com o firebase, e os dois seguiram quebrando o `npm ci` com `ERESOLVE`. O grupo só vale para PRs abertos depois dele. Para o PR que já existe, o conserto é um commit no próprio branch do Dependabot com o par (`npm install -D <pacote>@<versão>` com npm 11), e o CI roda de novo. O lockfile de um PR do Dependabot **precisa ser regenerado com npm 11** se ele vier gerado por outro major (ver "Node 24 + npm 11"). O CI roda `npm audit --omit=dev` em `critical`: o `@firebase/firestore` fixa `@grpc/grpc-js` em `~1.9.0` até na versão mais nova, e os avisos *high* do grpc-js são do lado servidor do gRPC, que o bundle do navegador nem usa. Voltar para `high` quando o Firebase subir essa dependência.

**Tema claro: cor de destaque só pela camada do tema.** O claro inverte a paleta por variáveis (`index.css`), cobre slate com opacidade em `theme-light-compat.css` e escurece texto de destaque e tintas escuras em `theme-light-accents.css`. Classe nova de texto de destaque (`text-cyan-400`, `text-amber-200/80`…) ou de tinta escura (`bg-emerald-900/40`…) precisa de versão clara nesse arquivo — `src/temaClaroDestaques.test.js` reprova se faltar. Texto sobre fundo colorido usa `text-on-color`, não `text-white`. A preferência salva pode ser `dark` (padrão de quem nunca escolheu), `light` ou `system` (Automático, segue o aparelho em tempo real); ver `src/utils/theme.js`.

**App Check está sem enforcement por decisão — reafirmada em 28/08/2026**, já com a métrica em 100% verificadas. Não é TODO esquecido: ligar trocaria um risco teórico (que as `firestore.rules` já cobrem) por um risco observado de trancar o dono fora do app. Ver [docs/app-check.md](docs/app-check.md).

## Sobre virar app nativo

Avaliado em 18/08/2026 e **adiado por decisão** — não reabrir sem motivo novo.

**Expo/React Native está descartado.** Exigiria reescrever as ~11.900 linhas de UI (88 arquivos JSX, 82 com Tailwind). Os DOM components (`'use dom'`) não salvam: a doc da Expo diz que estado global não atravessa engines JS — o que quebra o `WorkoutContext` — hooks de rota não funcionam dentro deles, e a própria Expo recomenda o recurso para telas auxiliares, não para o miolo do app.

**Capacitor é o caminho certo quando fizer sentido.** Empacota o `dist/` numa WKWebView; o código React roda sem alteração. Ganho real: a notificação de descanso vira notificação local no aparelho, apagando ~655 linhas (3 funções em `api/`, `restPushService`, `pushDiagnostics`, `push-sw.js`, `PushDebugPanel`), 4 env vars e a dependência do QStash.

**O que bloqueia hoje:** o Apple Developer Program custa US$ 99/ano. Sem ele, o perfil grátis do Xcode expira em 7 dias e exige reinstalar pelo Mac — bancada de teste, não app de uso. Vale notar que notificação *local* não exige conta paga (não usa o entitlement `aps-environment`); o que exige é a instalação durar.

**Duas pegadinhas para quando for:** `authService.js` usa `signInWithPopup`, que não funciona em webview do Capacitor (precisa de auth nativo via `@capacitor-firebase/authentication`); e a webview no iOS tem origem `capacitor://localhost`, que a restrição de referrer da API key do Firebase pode não aceitar — mesma família do problema de preview da Vercel. Validar isso **antes** de qualquer outra coisa.

**O que não muda:** o app não fica mais rápido nem ganha tela nova. É simplificação de manutenção, não valor para quem treina. Justifica-se por HealthKit, Live Activity no descanso ou presença na App Store — não por si só.

## Segurança do Firestore

`firestore.rules` e `firestore.indexes.json` são versionados na raiz e validam propriedade, vínculo aluno–personal e campos permitidos. Qualquer mudança em regra precisa de cenário correspondente em `tests/security/firestore.rules.test.js`, que roda no emulador. Ver [docs/security-rules.md](docs/security-rules.md) e [docs/firestore-model.md](docs/firestore-model.md).
