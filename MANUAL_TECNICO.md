
# Manual Técnico - Vitalità (v3)

Este documento serve como um guia técnico para o desenvolvimento, manutenção e compreensão da arquitetura do projeto **Vitalità**, uma aplicação web progressiva (PWA) focada em gestão de treinos e acompanhamento de alunos.

## 1. Visão Geral do Projeto

O **Vitalità** é uma aplicação Single Page Application (SPA) construída com **React** e **Vite**, utilizando **Firebase** como backend (Authentication, Firestore). O projeto foca em alta performance e experiência do usuário (UX), com animações fluidas, design responsivo (Mobile First) e funcionalidades de persistência de estado para evitar perda de dados durante treinos.

### Principais Funcionalidades
- **Gestão de Treinos:** Criação, edição e execução de rotinas de treino.
- **Modo Execução:** Interface focada durante o treino, com cronômetro, registro de cargas e feedback visual.
- **Histórico e Evolução:** Acompanhamento detalhado de sessões passadas e progresso de carga.
- **Modo Treinador:** Dashboard para personal trainers gerenciarem múltiplos alunos, verem histórico e atribuírem treinos.
- **Gamificação:** Sistema de "Streak" e metas semanais.

## 2. Tecnologias e Stack

### Core
- **[React 19](https://react.dev/):** Biblioteca principal para construção de interfaces.
- **[Vite](https://vitejs.dev/):** Build tool e servidor de desenvolvimento ultrarrápido.
- **[Firebase](https://firebase.google.com/):**
    - **Authentication:** Gerenciamento de usuários.
    - **Firestore:** Banco de dados NoSQL em tempo real.

### Estilização e UI
- **[Tailwind CSS v4](https://tailwindcss.com/):** Framework de utilitários CSS para estilização rápida e consistente.
- **[Framer Motion](https://www.framer.com/motion/):** Biblioteca para animações complexas e transições de layout.
- **[Lucide React](https://lucide.dev/):** Coleção de ícones vetoriais leves.
- **`TopBanner` (componente próprio):** Barra de aviso full-bleed que desce do topo, alimentada pelo store de módulo `notifyStore`. Substituiu a biblioteca Sonner, que saiu do projeto.

### Gerenciamento de Estado e Dados
- **Context API (React):** Gerenciamento de estado global para Autenticação (`AuthContext`) e Sessão de Treino (`WorkoutContext`).
- **Hooks Customizados:** Encapsulamento de lógica reutilizável (ex: `useWorkout`).

### Testes
- **[Vitest](https://vitest.dev/):** Framework de testes unitários e de integração (compatível com Jest).
- **React Testing Library:** Utilitários para testar componentes React.

## 3. Estrutura de Diretórios (`src/`)

A estrutura do projeto segue um padrão modular e organizado:

```
src/
├── components/         # Componentes reutilizáveis de UI (Botões, Cards, Modais)
│   ├── execution/      # Componentes específicos da tela de execução de treino
│   └── ...
├── context/            # Contextos do React (Estado Global)
│   ├── AuthContext.jsx     # Gerencia usuário logado e status de autenticação
│   └── WorkoutContext.jsx  # Gerencia sessão ativa, timer e persistência
├── data/               # Dados estáticos e constantes
├── hooks/              # Custom Hooks (Lógica reutilizável)
├── pages/              # Componentes de Página (Rotas do React Router)
│   ├── HomeDashboard.jsx       # Tela inicial
│   ├── WorkoutExecutionPage.jsx # Tela de execução de treino
│   ├── TrainerDashboard.jsx    # Área do treinador
│   └── ...
├── services/           # Camada de comunicação com APIs/Firebase
│   ├── userService.js      # Operações relacionadas a usuários
│   ├── workoutService.js   # Fachada de fichas, sessões e catálogo de exercícios
│   └── workouts/           # Implementação: fichas e cache, sessões, catálogo
├── utils/              # Funções utilitárias puras (Formatadores, Cifras)
├── App.jsx             # Componente Raiz, Roteamento e Layout Base
├── main.jsx            # Ponto de entrada da aplicação React
└── firebaseConfig.js   # Inicialização e configuração do Firebase
```

## 4. Arquitetura e Fluxos Chave

### 4.1. Autenticação (`AuthContext`)
O `AuthContext` monitora o estado do usuário via `onAuthStateChanged` do Firebase. Ele fornece o objeto `user` para toda a aplicação e protege rotas privadas (`ProtectedRoute`).

#### Login com Google no próprio domínio (#149)

O login com Google (`signInWithPopup`) passa pela página do handler do Firebase em
`/__/auth/handler`. Por padrão ela é servida por `app-treino-17bbf.firebaseapp.com`, um
domínio diferente do app, e o Safari do iPhone trata essa página como contexto de terceiro:
às vezes nega o `sessionStorage` dela e o login falha com "Unable to save initial state" ou
"missing initial state". É intermitente por natureza.

A correção é servir o handler do próprio domínio do app:

- O `vercel.json` repassa `/__/auth/*` ao `firebaseapp.com`. O rewrite vem **antes** do
  catch-all que manda tudo para `/index.html`, senão o handler vira a página do app.
- As rotas `/__/auth/*` usam `X-Frame-Options: SAMEORIGIN`; o resto do app segue em `DENY`. O
  SDK carrega `/__/auth/iframe` num iframe oculto do próprio app, e `DENY` bloqueia até iframe
  da mesma origem.
- O service worker do PWA exclui `/__/auth/` do fallback de navegação
  (`navigateFallbackDenylist` no `vite.config.js`). Sem isso ele responderia a janela do login e
  o iframe com o `index.html` antes de a requisição chegar à Vercel.
- `VITE_FIREBASE_AUTH_DOMAIN` na Vercel (produção) aponta para o domínio do app. É `VITE_*`:
  trocar exige redeploy.
- O cliente OAuth do Google no Google Cloud precisa listar
  `https://<domínio-do-app>/__/auth/handler` em "URIs de redirecionamento autorizados", e o
  domínio precisa estar em Firebase → Authentication → Authorized domains.

`api/vercel-json.test.js` segura o rewrite, o cabeçalho e a exclusão no service worker. Em desenvolvimento o `.env.local`
continua com o `firebaseapp.com`. Login por e-mail e senha não passa por nada disso.

### 4.2. Execução de Treino (`WorkoutContext` & `useWorkout`)
Este é o núcleo do app. O fluxo de treino é robusto contra falhas (ex: recarregar a página).
- **Persistência:** O ID do treino ativo é salvo no `localStorage` e no Firestore (`active_workouts`).
- **Sincronização:** O `WorkoutContext` monitora mudanças no Firestore para detectar se um treino foi iniciado em outro dispositivo ou se é uma "sessão fantasma" (ghost session), limpando o estado se necessário.
- **Estado Local:** Durante a execução, as mudanças (pesos, reps) são gerenciadas localmente no componente para performance instantânea, e salvas ao finalizar.

### 4.3. Serviço de Treinos (`workoutService.js`)
Centraliza a lógica de negócios para treinos. `workoutService.js` é uma fachada que junta os módulos de `services/workouts/` (`templateMethods`, `templateCache`, `sessionMethods`, `exerciseCatalogMethods`). Implementa padrões como:
- **Cache em Memória:** Armazena templates por 5 minutos para evitar leituras desnecessárias no Firestore.
- **Client-Side Sorting:** Ordena treinos alfabeticamente no cliente.
- **Paginação:** Suporta carga incremental do histórico.

### 4.4. Otimização de Performance
- **Lazy Loading:** Páginas "pesadas" como `HistoryPage`, `MethodsPage` e `TrainerDashboard` são carregadas sob demanda usando `React.lazy` e `Suspense`.
- **Renderização Condicional:** O layout principal (Sidebar/BottomNav) se adapta dinamicamente (Mobile/Desktop) e se esconde em telas de "Foco" (como Execução e Login).

## 5. Setup e Comandos

Para rodar o projeto localmente:

1.  **Instalar dependências:**
    ```bash
    npm install
    ```

2.  **Rodar servidor de desenvolvimento:**
    ```bash
    npm run dev
    ```
    O servidor iniciará em `http://localhost:5175` (porta fixada em `vite.config.js`).

3.  **Build para Produção:**
    ```bash
    npm run build
    ```
    Gera os arquivos estáticos na pasta `dist/`.

4.  **Rodar Testes:**
    ```bash
    npm run test
    ```
    Executa a suíte de testes com Vitest.

## 6. Padronização de Código e Linting

O projeto utiliza **ESLint** para garantir a qualidade do código. Configurações importantes incluem regras para:
- Hooks do React (regras de dependência).
- Prevenção de variáveis não utilizadas.
- Padrões de importação modernos (ES Modules).

Recomenda-se rodar `npm run lint` antes de commits importantes.

## 7. Segurança das Credenciais

### 7.1. A API key do Firebase é pública

A `VITE_FIREBASE_API_KEY` é embutida no bundle JavaScript em tempo de build e vai para o navegador
de todo usuário — isso é inerente a qualquer app Firebase web, não um descuido. Ela identifica o
projeto; **não autoriza acesso a nada**. Quem controla acesso são as regras do Firestore
(`firestore.rules`), as restrições da chave e o App Check.

Consequência prática: **rotacionar essa chave não aumenta a segurança**, porque a chave nova seria
igualmente pública. O alerta de secret scanning nº 1 deste repositório foi fechado como *won't fix*
por esse motivo, em 21/07/2026, após aplicar as restrições descritas abaixo. Se um alerta
equivalente reaparecer, a resposta é conferir as restrições — não gerar uma chave nova.

O que **de fato** precisa ficar fora do repositório são os segredos de servidor: a chave privada
VAPID, o token do QStash e a `ANTHROPIC_API_KEY` (ver §7.4), todos definidos apenas nas variáveis
de ambiente da Vercel. A lista completa das variáveis de servidor, com o papel de cada uma, está
no fim do `.env.example` — comentada, porque elas nunca vão para esse arquivo.

### 7.2. Restrições da Browser key

A única API key do projeto (`Browser key (auto created by Firebase)`, projeto Google Cloud
`app-treino-17bbf`) está restrita a estes referrers HTTP:

| Referrer | Motivo |
| --- | --- |
| `https://vitalita.vercel.app/*` | produção |
| `https://app-treino-17bbf.firebaseapp.com/*` | **obrigatório** — `signInWithPopup` abre o popup do Google neste domínio |
| `http://localhost:5175/*` | `npm run dev` |
| `http://localhost:4173/*` | `npm run preview` |

E limitada a 6 APIs: Cloud Firestore, Identity Toolkit, Token Service, Firebase Installations,
Firebase App Check e reCAPTCHA Enterprise.

O app **não usa** Storage, Analytics, Remote Config, Functions callable nem Firebase Cloud
Messaging — o push de fim de descanso é Web Push nativo com VAPID própria via QStash
(`src/services/restPushService.js`), sem FCM.

> **Deploys de preview da Vercel não conseguem autenticar nem ler o Firestore**, porque o console
> do Google não aceita curinga parcial de subdomínio (`vitalita-*.vercel.app`). Antes de concluir
> que um PR quebrou o app em preview, verifique se não é isso. Para reativá-los, bastaria adicionar
> `https://*.vercel.app/*` — ao custo de liberar qualquer site hospedado em `.vercel.app`.

Curingas em porta (`http://localhost:*/*`) também são rejeitados; por isso as portas estão fixas.

### 7.3. App Check

O App Check está ativo com reCAPTCHA Enterprise (chave `vitalita-appcheck`, score-based, sem
desafio visível). A ativação é feita só por variável de ambiente: `src/utils/appCheck.js` habilita
quando `VITE_FIREBASE_APP_CHECK_SITE_KEY` está preenchida e o build é de produção, e
`src/services/appCheckService.js` faz o `initializeAppCheck` com import dinâmico. Falhas são
engolidas e reportadas ao Sentry — o App Check nunca bloqueia o boot do app.

`VITE_*` é embutida em **tempo de build**: alterar a variável na Vercel não tem efeito sem um
**redeploy**.

Para verificar em produção, no console do navegador:

```js
typeof window.grecaptcha            // "object"
!!document.querySelector('.grecaptcha-badge')  // true
```

Filtrar a aba de rede por `recaptcha` não serve — as chamadas são cross-origin e podem não aparecer.

Para testar localmente, o `.env.local` precisa das **duas** variáveis:

```
VITE_FIREBASE_APP_CHECK_SITE_KEY=<site key do reCAPTCHA Enterprise>
VITE_FIREBASE_APP_CHECK_DEBUG=true
```

`getAppCheckRuntimeConfig` exige um site key não vazio mesmo em modo debug
(`src/utils/appCheck.js`, linha 11: `enabled` depende de `Boolean(normalizedSiteKey)`), e o
`.env.example` deixa esse campo em branco. Setar apenas o `DEBUG=true` não inicializa nada e
**nenhum token de debug é impresso** — o App Check fica silenciosamente desligado. O site key é
público, então pode ser copiado do console sem cuidado especial.

Com as duas definidas, registre no Firebase Console o token de debug impresso no console do
navegador. O modo debug só funciona fora de produção.

**Decidido, não pendente:** o enforcement está desligado e **assim permanece**. Em 28/08/2026 a
métrica chegou a 100% de verificadas e 0% sem verificação, ou seja, o critério para *avaliar* foi
atingido — e a avaliação concluiu que não compensa ligar. O motivo curto: as `firestore.rules` já
exigem autenticação e propriedade em toda coleção, o projeto está no plano Spark sem faturamento, e
os 18 dias de 403 do próprio App Check (21/07 a 07/08) mostram na prática o que enforcement ligado
teria custado — app inutilizável, descoberto na academia. O raciocínio completo e os gatilhos para
reabrir estão em [docs/app-check.md](docs/app-check.md).

Se um dia for ligar: **apenas no Cloud Firestore**. Deixe o Authentication de fora enquanto estiver
marcado como PRÉ-LANÇAMENTO — travar o login com um recurso em beta tranca você para fora do
próprio app.

#### Verificadas em 0% não é falta de uso — é falha

De 21/07 a 07/08/2026 o Cloud Firestore ficou em **0% verificadas / 100% sem verificação**, o que
parecia "pouco tráfego ainda". Não era: o App Check nunca conseguiu emitir um token. O console do
navegador em produção mostrava

```
@firebase/app-check: AppCheck: 403 error.
Attempts allowed again after 01d:00m:00s (appCheck/initial-throttle)
```

**Causa:** existiam duas chaves reCAPTCHA Enterprise no projeto — `vitalita-appcheck` (a do bundle,
criada em 21/07) e `vitalita-web-app-check` (órfã, de uma tentativa de 16/07, com domínio de preview
do git na lista). O registro em App Check → Apps apontava para a **órfã**, então o Firebase recebia
um atestado assinado por uma chave que não era a esperada e respondia `App attestation failed`.
Corrigido em 07/08/2026 apontando o registro para a chave do bundle. Não exigiu redeploy — o bundle
já tinha a chave certa.

**Primeira parada:** abra o app com `?debug=appcheck` na URL. Um painel no rodapé mostra se o token
está sendo emitido (`ativo`), se falhou (`falhando (<código>)`) ou se o App Check nem está ligado
(`desligado (sem site key ou URL de deploy)`), com o histórico de falhas. Funciona no PWA do iPhone, sem cabo nem
console — que é justamente onde o incidente passou despercebido. `?debug=off` desliga. O painel de
push do descanso abre do mesmo jeito, com `?debug=push`.

O estado vem de `src/services/appCheckDiagnostics.js`, alimentado por uma verificação de token que
`appCheckService.js` dispara **sem bloquear o boot**. Ela existe porque a inicialização do SDK passa
normalmente mesmo quando a emissão do token falha — era exatamente esse o buraco.

**Para diagnosticar direto na origem**, sem depender do throttle de 24h do SDK: no console do
navegador em produção, gere um token real e troque na mão.

```js
const siteKey = '<VITE_FIREBASE_APP_CHECK_SITE_KEY do bundle>';
const appId = '<appId do firebaseConfig>';
const apiKey = '<apiKey do firebaseConfig>';

// O SDK carrega enterprise.js sem `?render=` e usa widget invisível, então
// `execute(siteKey)` só funciona com um script carregado à parte:
await new Promise(ok => {
  const s = document.createElement('script');
  s.src = `https://www.google.com/recaptcha/enterprise.js?render=${siteKey}`;
  s.onload = ok; document.head.appendChild(s);
});
const t = await grecaptcha.enterprise.execute(siteKey, { action: 'fire_base' });
const r = await fetch(
  `https://content-firebaseappcheck.googleapis.com/v1/projects/<projectId>/apps/${appId}:exchangeRecaptchaEnterpriseToken?key=${apiKey}`,
  { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recaptcha_enterprise_token: t }) }
);
console.log(r.status, await r.json());
```

Leitura do resultado:

| Resposta | Significado |
| --- | --- |
| `200` + `token` + `ttl` | Registro e chave batem — App Check está de pé. |
| `403 App attestation failed` | Chave do bundle ≠ chave registrada em App Check → Apps (ou chave de outro projeto). |
| `403` com "requests to this API are blocked" | Firebase App Check API fora da lista de APIs permitidas da Browser key (ver §7.2). |

Duas armadilhas ao validar:

- **O throttle é por navegador.** Depois de um 403 o SDK se bloqueia por 24h; a janela normal segue
  mostrando `appCheck/throttled` mesmo com tudo já corrigido. Valide em janela anônima, ou apague o
  IndexedDB `firebase-app-check-database` e recarregue. Sucesso não loga nada — a ausência de erro
  novo no console **é** o sinal de que funcionou.
- **O percentual demora a subir.** Ele é média de uma janela recente, então precisa de tráfego novo
  para diluir os dias de requisições sem verificação. E requisição ao Firestore só acontece com o
  usuário logado: abrir a tela de login não move o número.

### 7.4. Importação de treino por PDF (`ANTHROPIC_API_KEY`)

`api/parse-workout-pdf.js` lê um PDF de ficha com a API da Anthropic (modelo `claude-opus-4-8`) e
devolve os exercícios em JSON. **É a única funcionalidade paga do projeto** — as demais operam em
custo zero por decisão (ver ADR-0001 e ADR-0006).

Três variáveis na Vercel, todas obrigatórias para a feature funcionar:

| Variável | Escopo | Uso |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | servidor | chave da API da Anthropic. **Nunca** prefixe com `VITE_` — isso a embutiria no bundle público |
| `FIREBASE_PROJECT_ID` | servidor | valida o `issuer`/`audience` do ID token do Firebase |
| `VITE_ENABLE_PDF_IMPORT` | build | `true` exibe o botão de importar. Padrão desligado |

A flag de build existe porque o cliente **não tem como descobrir** se o servidor tem a chave sem
gastar uma requisição. Sem ela, o botão apareceria em qualquer ambiente e só falharia ao ser
clicado.

**Degradação em duas camadas:** com a flag desligada o botão nem aparece; se a flag estiver ligada
mas faltar uma das variáveis de servidor, a função responde `503` e o cliente exibe "Importação por
PDF indisponível". Em nenhum dos casos o resto do app é afetado, e não há custo enquanto a feature
não for configurada.

> ⚠️ Ligue as três juntas. `VITE_ENABLE_PDF_IMPORT=true` sem a `ANTHROPIC_API_KEY` mostra um botão
> que sempre falha — e, por ser `VITE_*`, ela só passa a valer após um **redeploy**.

Decisões de arquitetura que valem entender antes de mexer:

- **A função só faz parsing; quem grava é o cliente.** Ela devolve JSON e o app grava em
  `workout_templates` pelo caminho normal (`workoutService.createTemplate`), sujeito às
  `firestore.rules` — inclusive a regra que já permite personal → aluno. Isso evita trazer o
  Firebase Admin e uma service account para a Vercel, coisa que nenhuma função em `api/` faz hoje.
- **Vários treinos por PDF.** A resposta é `{ workouts: [...] }` — um item por ficha do documento
  (Treino A, B, C). No cliente, os treinos entram numa **fila de revisão** no `CreateWorkoutPage`:
  o usuário revisa e salva um; o próximo aparece na mesma tela até acabar a fila.
- **Bi-set/tri-set são decompostos.** "Bi-set: A + B" vira dois exercícios separados e consecutivos,
  ligados pelo mesmo `groupId` (o que `exerciseGroups.js` espera), com método "Bi-set". A IA é
  instruída a fazer isso via `groupedWithPrevious`, e `decomposeExercise` (no servidor) é a **rede
  de segurança determinística**: mesmo que a IA junte os nomes com "+", a função separa. Drop-sets,
  cujas reps têm "+" (ex.: "10+12+15"), não são afetados — só nomes de bi-set/tri-set são quebrados.
- **Revisão humana é obrigatória por design.** O resultado abre o `CreateWorkoutPage` preenchido;
  o usuário confere e só então salva. Parsing por IA não é 100% confiável, e uma série/repetição
  errada vira treino errado.
- **Controle de abuso:** a função exige um ID token válido do Firebase, verificado por JWKS do
  Google (lib `jose`), sem service account. PDFs acima de ~3 MB são recusados (`413`) — também
  para caber no limite de corpo das funções da Vercel.

**Não há cota por usuário — o teto de gasto é a proteção.** Um ID token válido prova identidade,
mas não limita uso: como o cadastro é aberto, uma conta poderia chamar o endpoint em loop, e cada
chamada custa dinheiro. A decisão consciente (23/07/2026) foi **não** implementar cota por usuário
enquanto o app está em pré-lançamento, e no lugar disso definir um **limite mensal de gasto no
Console da Anthropic** (Settings → Limits). O pior caso passa a ser o valor do teto, não uma conta
ilimitada.

> Reveja essa decisão **antes de abrir o cadastro ao público**. A partir daí o certo é uma cota
> diária por usuário. Ela cabe na arquitetura atual sem Admin SDK: a função pode ler e escrever um
> contador em `pdf_import_quota/{uid}` pela **API REST do Firestore**, autenticando com o próprio
> ID token do aluno, e as `firestore.rules` garantem que o contador só possa ser incrementado.

**Diagnóstico pela mensagem na tela.** Cada falha tem mensagem própria, para que um relato de
aluno ("deu erro ao importar") já identifique a causa sem abrir log:

| Mensagem exibida ao aluno | HTTP | Causa | O que fazer |
| --- | --- | --- | --- |
| "A leitura automática está indisponível. Avise o suporte…" | 402 | **saldo esgotado na Anthropic** | adicionar fundos em platform.claude.com → Créditos da organização |
| "Importação por PDF indisponível no momento." | 503 | falta `ANTHROPIC_API_KEY` ou `FIREBASE_PROJECT_ID` no build | conferir variáveis e redeployar |
| "Importação por PDF indisponível neste ambiente." | 404 | a função não está no ar (ex.: `npm run dev`) | usar `npx vercel dev` ou o site publicado |
| "Muitas importações ao mesmo tempo." | 429 | rate limit da Anthropic | aguardar alguns minutos |
| "Não encontramos exercícios nesse PDF." | 422 | a IA leu mas não achou ficha | conferir se o PDF está legível |
| "Não autorizado. Entre novamente." | 401 | ID token inválido / `FIREBASE_PROJECT_ID` errado | conferir o valor da variável |

A mensagem de saldo é **deliberadamente neutra** — o aluno não deve ver detalhe de cobrança, e é o
único caso que pede contato com o suporte. Quem precisa saber que é saldo é o operador: o log da
função na Vercel registra `pdf_import_sem_saldo` com a ação corretiva explícita.

**Custo:** cerca de US$ 0,08 por PDF, medido no console da Anthropic com o `claude-opus-5` pensando
(US$ 0,07 em 19/10/2026 e US$ 0,08 em 15/11/2026, este já com o `@anthropic-ai/sdk` 1.8). O
~US$ 0,04 da estimativa antiga, de antes do pensamento adaptativo, não vale mais. Ponto fora da
curva sem explicação: o **mesmo PDF** de 15/11 custou US$ 0,31 em 21/10/2026, faturado como
"Claude Opus 5.5" — embora a função nunca tenha pedido outro modelo além de `claude-opus-5`. Se
voltar a aparecer barra de Opus 5.5 depois de uma importação, investigar. PDFs escaneados
custam mais que os de texto nativo. Como a importação acontece uma vez por prescrição — não por
treino executado — o gasto mensal fica na casa de poucos dólares. Para conferir, filtre a página
Custo do console pela chave de API do Vitalità.

### 7.5. Content-Security-Policy

O `vercel.json` envia uma CSP completa em todas as rotas, menos em `/__/auth/*`, que é página do
Firebase. O padrão é `default-src 'self'`; o que vem de fora está listado por recurso:

| Recurso | Diretiva | Origem |
| --- | --- | --- |
| Login com Google | `script-src` | `apis.google.com` |
| Login com Google | `frame-src` | `'self'` (produção) e `app-treino-17bbf.firebaseapp.com` (preview e volta atrás do §4.1) |
| Login e sessão | `connect-src` | `identitytoolkit.googleapis.com`, `securetoken.googleapis.com` |
| Firestore | `connect-src` | `firestore.googleapis.com` |
| App Check (reCAPTCHA) | `script-src`, `frame-src`, `connect-src` | `www.google.com/recaptcha/`, `www.gstatic.com/recaptcha/`, `recaptcha.google.com/recaptcha/` |
| App Check (token) | `connect-src` | `content-firebaseappcheck.googleapis.com` |
| Sentry (Production e Preview) | `connect-src` | `o4511733806792704.ingest.us.sentry.io` (host do DSN; mudou o DSN, mude aqui) |
| Compartilhar conquista | `connect-src`, `img-src`, `font-src` | `data:` |
| Confete do fim do treino | `worker-src` | `blob:` |

`style-src` mantém `'unsafe-inline'`: a tela inicial do `index.html` usa estilo inline. `script-src`
não tem `'unsafe-inline'` nem `'unsafe-eval'`, e não deve ganhar.

O Vite não aplica o `vercel.json`, então a CSP só vale na Vercel. Ao adicionar uma origem, teste no
deploy de preview com o console aberto. Lá, o bloqueio de `vercel.live` é esperado: é a barra de
comentários da Vercel, que o app não usa.
O App Check fica desligado nas URLs de deploy (o reCAPTCHA recusa o domínio), então as origens dele
só dão para conferir em vitalita.vercel.app, com `?debug=appcheck`.

O navegador e o service worker guardam o `index.html` junto com os cabeçalhos, e a Vercel responde
304 quando o arquivo não muda. Por isso o `vite.config.js` grava no `index.html` um resumo da CSP
(`<meta name="csp-revision">`): mudou a política, muda o arquivo, e ela chega aos navegadores com
cache e, no PWA, com "Atualizar Agora". Voltar atrás segue o mesmo caminho.
