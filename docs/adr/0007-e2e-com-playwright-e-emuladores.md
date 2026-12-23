# ADR-0007: Testes E2E com Playwright e emuladores do Firebase

**Status:** Accepted
**Date:** 2026-12-22
**Deciders:** Tiago Cavalcanti

## Contexto

A [ADR-0005](0005-sem-e2e-por-enquanto.md) removeu o Cypress e definiu três
gatilhos para reabrir a decisão. O primeiro, um segundo usuário, aconteceu:
amigos do Tiago já usam o app. Ela também deixou escrito como recomeçar: por
Playwright, com emuladores de Auth e Firestore no CI desde o primeiro teste.

## Decisão

Três percursos em `tests/e2e/`, rodando em todo PR num job próprio do CI:

- **percurso:** cadastro, criar ficha, treinar (normal, reload no meio, Modo
  Foco), finalizar, cardio, histórico, perfil, tema, sair e entrar de novo;
- **fichas:** modelo pronto, editar, duplicar e excluir;
- **personal:** convite, vínculo do aluno e ficha prescrita, com duas pessoas em
  navegadores separados.

O teste roda o **build de produção**, não o servidor de dev, porque foi no
bundle que o app já quebrou com o CI verde (23/07/2026).

### Como a produção fica de fora

1. O modo `e2e` do Vite lê o `.env.e2e`, versionado e só com valores fictícios,
   que vence o `.env.local`. O projeto é `demo-vitalita`: o Firebase reserva o
   prefixo `demo-` e não existe projeto real com ele.
2. `VITE_USE_FIREBASE_EMULATORS` liga o Auth e o Firestore aos emuladores. Fora
   desse modo o bundler remove o bloco do build.
3. O navegador do teste bloqueia qualquer requisição para fora da máquina, e a
   tentativa reprova o teste.

### O que mais reprova

Erro de JavaScript na página e acesso negado pelas `firestore.rules`, mesmo que
a tela engula o erro. Não há repetição automática (`retries: 0`).

## Consequências

- O CI ganha um job em paralelo; localmente a suíte leva menos de um minuto.
- `@playwright/test` entra como devDependency. O emulador de Auth já vinha no
  `firebase-tools`.
- Roda só em Chromium, com tela de celular. Comportamento próprio do Safari do
  iPhone (PWA instalado, push, login com Google) segue sendo validado no
  aparelho.
- O service worker fica bloqueado no teste, então atualização do PWA não é
  coberta.
- Finalizar treino é conferido pelo que foi gravado no Firestore, não pelo texto
  da tela, para mudança de redação não quebrar o teste.
