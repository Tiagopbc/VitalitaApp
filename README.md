<p align="center">
  <img src="public/pwa-192x192.png" width="96" alt="Ícone do Vitalità">
</p>

# Vitalità

> Diário inteligente de treinos com acompanhamento de evolução, experiência offline e suporte aos fluxos de aluno e personal trainer.

[![CI](https://github.com/Tiagopbc/VitalitaApp/actions/workflows/ci.yml/badge.svg)](https://github.com/Tiagopbc/VitalitaApp/actions/workflows/ci.yml)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![Firebase](https://img.shields.io/badge/Firebase-Auth%20%2B%20Firestore-FFCA28?logo=firebase&logoColor=black)](https://firebase.google.com/)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-black?logo=vercel)](https://vercel.com/)
[![License](https://img.shields.io/badge/license-portfolio-blue)](#licença-e-uso)

**Aplicação:** [vitalita.vercel.app](https://vitalita.vercel.app)

**Arquitetura:** [docs/architecture.md](docs/architecture.md)

## Telas

| Home | Modo Foco | Descanso | Evolução |
| --- | --- | --- | --- |
| <img src="docs/assets/screenshots/home.webp" width="200" alt="Home com a meta da semana, a classificação e o treino sugerido"> | <img src="docs/assets/screenshots/modo-foco.webp" width="200" alt="Modo Foco na terceira série do supino, com sugestão de carga"> | <img src="docs/assets/screenshots/descanso.webp" width="200" alt="Timer de descanso em contagem"> | <img src="docs/assets/screenshots/evolucao.webp" width="200" alt="Gráfico de evolução de carga do supino em três meses"> |

| Fichas | Conquistas | Tema claro | Login |
| --- | --- | --- | --- |
| <img src="docs/assets/screenshots/fichas.webp" width="200" alt="Lista de fichas de treino"> | <img src="docs/assets/screenshots/conquistas.webp" width="200" alt="Conquistas desbloqueadas e recordes"> | <img src="docs/assets/screenshots/home-claro.webp" width="200" alt="Home no tema claro"> | <img src="docs/assets/screenshots/login.webp" width="200" alt="Tela de login com a marca do Vitalità"> |

As telas usam uma conta fictícia. Como foram geradas: [docs/assets/screenshots](docs/assets/screenshots/README.md).

## Sobre o projeto

O Vitalità nasceu como um projeto de estudo e virou o diário de treino que o próprio autor usa na academia, no iPhone, entre uma série e outra. Ele também serve para demonstrar práticas de engenharia aplicadas a um produto real: arquitetura modular, segurança no Firestore, resiliência de sessão, desempenho, privacidade, observabilidade e entrega contínua.

O projeto opera sem custo recorrente obrigatório de backend. A aplicação utiliza o plano Spark do Firebase e mantém integrações opcionais, como Sentry e App Check, configuradas de forma conservadora. A única funcionalidade paga é a importação de ficha por PDF, que é opcional e fica atrás de uma flag.

## Estado atual

| Área | Situação |
| --- | --- |
| Aplicação web/PWA | Publicada na Vercel |
| Autenticação | Firebase Auth com e-mail e Google |
| Banco de dados | Cloud Firestore com regras e índices versionados |
| CI | Lint, código morto (knip), testes, regras do Firestore, build e cobertura |
| Observabilidade | Sentry somente em ambientes Preview |
| App Check | Registrado com reCAPTCHA Enterprise, em monitoramento |
| Enforcement | Desativado por decisão consciente |
| Privacidade | Política, termos, mapa de dados e exportação JSON |

## Experiência do produto

- Criação, edição, ordenação, arquivamento e execução de fichas de treino.
- Registro de séries, carga, repetições, métodos de execução e observações.
- Modo Foco, com um exercício por vez numa tela só, timer de descanso e salvamento contínuo durante o treino.
- Aviso do fim do descanso por Web Push, mesmo com o iPhone bloqueado.
- Sugestão de carga a partir das últimas sessões.
- Importação de ficha a partir de um PDF (opcional).
- Recuperação de sessão ativa após fechamento ou recarregamento do app.
- Histórico paginado, evolução de carga e filtros por rotina ou exercício.
- Metas semanais, streaks, níveis, conquistas e recordes pessoais.
- Dashboard de personal trainer com vínculos e prescrição para alunos.
- Tema escuro, claro ou automático.
- Layout responsivo para desktop, mobile e instalação como PWA.
- Exportação dos dados do usuário em JSON.

## Destaques de engenharia

### Sessão de treino resiliente

A sessão ativa é mantida localmente e sincronizada com o Firestore. O fluxo diferencia estados como salvando, salvo, offline, falha de sincronização e conflito, reduzindo o risco de perda de dados durante um treino.

### Segurança orientada à regra de negócio

As regras do Firestore validam propriedade, vínculo entre aluno e personal, campos permitidos e operações sensíveis. Os cenários de acesso são executados no Firebase Emulator Suite durante a CI.

### Push de descanso sem FCM

O iOS congela o timer quando a tela bloqueia. Por isso o aviso do fim do descanso é um Web Push com VAPID própria, agendado no QStash por funções serverless na Vercel. O motivo dessa escolha está no [ADR-0002](docs/adr/0002-web-push-vapid-qstash-sem-fcm.md).

### Performance e previsibilidade de custo

Históricos usam paginação e consultas indexadas. Totais, streaks e conquistas são calculados no cliente a partir de uma janela recente de sessões, sem leituras completas do histórico.

### Privacidade por padrão

A observabilidade sanitiza eventos e não associa identidade do usuário. O Sentry recebe eventos somente em Preview; Production permanece sem DSN. O App Check está registrado e monitorado, mas ainda não bloqueia solicitações.

### Qualidade automatizada

O pipeline valida aplicação e regras de segurança. Dependências são instaladas com lockfile, e o build de produção faz parte de toda revisão.

## Arquitetura

```mermaid
flowchart LR
    UI[React 19 + Vite] --> AUTH[Firebase Authentication]
    UI --> DB[Cloud Firestore]
    UI --> LOCAL[Storage local e recuperação de sessão]
    UI -. Preview .-> SENTRY[Sentry]
    UI -. Atestado .-> CHECK[Firebase App Check]
    UI --> API[Funções serverless na Vercel]
    API --> QSTASH[QStash e Web Push]
    CI[GitHub Actions] --> TESTS[Vitest + Firestore Emulator]
    TESTS --> BUILD[Build de produção]
    BUILD --> VERCEL[Vercel]
```

O frontend é organizado por páginas, componentes, hooks e serviços de domínio. As integrações externas são inicializadas de forma defensiva: a ausência de Sentry ou App Check não impede o funcionamento principal do aplicativo.

## Stack

| Camada | Tecnologias |
| --- | --- |
| Interface | React 19, React Router, Tailwind CSS 4, Framer Motion |
| Visualização | Gráfico de evolução em SVG próprio, sem biblioteca |
| Backend gerenciado | Firebase Authentication e Cloud Firestore |
| Funções serverless | Vercel, para o push de descanso e a importação por PDF |
| Segurança | Firestore Rules, Emulator Suite, App Check |
| Observabilidade | Sentry em Preview e Vercel Speed Insights |
| Testes | Vitest, Testing Library e Firebase Rules Unit Testing |
| Entrega | GitHub Actions e Vercel |

## Executando localmente

### Pré-requisitos

- Node.js 24 com o npm 11 que vem junto (o `.nvmrc` já aponta para ele).
- Java 21 para executar os testes das regras do Firestore.

### Instalação

```bash
git clone https://github.com/Tiagopbc/VitalitaApp.git
cd VitalitaApp
npm ci
cp .env.example .env.local
npm run dev
```

Preencha em `.env.local` as variáveis públicas do aplicativo Firebase. O arquivo `.env.example` também documenta as configurações opcionais de App Check, Sentry e importação por PDF, além das variáveis de servidor.

> Variáveis com prefixo `VITE_` são incorporadas ao bundle do navegador. Elas não devem conter segredos privados.

## Validação

```bash
npm run lint
npm run knip
npm test -- --run
npm run test:rules
npm run build
```

Cobertura de testes: `npm run test:coverage`.

## Documentação

| Documento | Conteúdo |
| --- | --- |
| [Arquitetura](docs/architecture.md) | Fronteiras, fluxos e decisões técnicas |
| [Modelo do Firestore](docs/firestore-model.md) | Coleções e relacionamentos |
| [Regras de segurança](docs/security-rules.md) | Política de autorização e testes |
| [Performance](docs/performance-data.md) | Paginação, bundle e estratégia de leitura |
| [Privacidade e LGPD](docs/privacy-lgpd.md) | Mapa de dados, retenção e direitos |
| [Observabilidade](docs/observability.md) | Sanitização e política Preview-only |
| [App Check](docs/app-check.md) | Configuração monitorada e decisão de enforcement |
| [Testes](docs/testing.md) | Estratégia e comandos de validação |
| [ADRs](docs/adr/README.md) | Decisões de arquitetura e os trade-offs de cada uma |

## Decisões e limitações atuais

- O projeto prioriza recursos gratuitos e não depende de serviços pagos para funcionar.
- Sentry permanece restrito a Preview para validar observabilidade sem coletar dados de uso real.
- App Check permanece sem enforcement **por decisão**, reafirmada em 28/08/2026 já com o critério de tráfego atingido (100% das solicitações verificadas, 0% sem verificação). Não é pendência: ligar trocaria um risco teórico, que as `firestore.rules` já cobrem, por um risco observado de trancar o próprio dono fora do app. Ver [docs/app-check.md](docs/app-check.md).
- Não há Cloud Functions: estatísticas são calculadas no cliente (ADR-0006).
- Exclusão completa e automatizada da conta ainda exige uma estratégia de limpeza confiável para documentos relacionados.

## Próximas evoluções

1. Implementar exclusão completa da conta e política técnica de retenção.
2. Publicar source maps privados do Sentry nos builds de Preview.
3. Executar auditoria de navegação por teclado.

## Licença e uso

Projeto pessoal desenvolvido para estudo, evolução técnica e apresentação em portfólio. O código pode ser consultado como referência; reutilizações devem preservar os créditos do autor.

## Autor

Desenvolvido por **Tiago Cavalcanti**.

- [GitHub](https://github.com/Tiagopbc)
