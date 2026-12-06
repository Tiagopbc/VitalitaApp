# Regras de Segurança

As regras do Firestore priorizam integridade dos dados do aluno e controle do vínculo aluno-personal.

## Objetivos da Sprint 1

- Permitir prescrição de treino por personal vinculado.
- Bloquear alteração e deleção de histórico pelo personal.
- Impedir alteração de campos de propriedade como `userId`, `createdBy` e `createdAt`.
- Versionar índices necessários para queries paginadas e ordenadas.

## Decisões Atuais

- Perfis em `users` não são leitura pública.
- Personal vinculado pode ler o perfil e histórico do aluno.
- Histórico de treino é criado pelo aluno dono da sessão.
- Personal pode ler histórico, mas não alterar cargas, repetições, conclusão de séries ou deletar sessão.
- Templates podem ser criados/editados por aluno dono ou personal vinculado.

## Tipos no perfil (`users`)

As rules checam o tipo de `weeklyGoal` (número), `email` (texto) e `weight`/`height`/`age`
(número ou texto) — **só nas chaves que a escrita toca**: no create, as presentes; no update,
as que mudaram (`affectedKeys`). Duas razões, ambas observadas no código:

- `weight`, `height` e `age` saem do `EditProfileModal` como **texto**, porque o
  `<input type="number">` devolve string. Exigir número travaria o salvar do perfil.
- Perfil antigo pode ter `weeklyGoal` em texto (o `HomeDashboard` ainda faz `parseInt`).
  Checar o documento inteiro faria o `setActiveWorkout`, que roda a cada início de treino,
  falhar para essas contas.

O e-mail do perfil **não** é amarrado a `request.auth.token.email`: o perfil deixa editar o
e-mail, então amarrar só no create não protegeria nada, e amarrar no update tiraria uma
função do app. Fica para decidir junto com o que o `TrainerDashboard` mostra ao personal.

## Limite Conhecido

O fluxo de convite usa `trainer_invites` com código revogável, expiração e consumo em batch, tudo validado pelas rules e coberto em `tests/security/firestore.rules.test.js` (convite expirado, revogação por terceiro, código diferente do ID, convite legado, enumeração, vínculo sem convite consumido e vínculo em nome de outro aluno).

**Decisão (16/11/2026): criação, aceite e revogação continuam no cliente, sem Cloud Functions.** Mover para o servidor traria auditoria centralizada e rate limit, mas recolocaria uma função no Firebase só para isso, contra o [ADR-0001](adr/0001-firestore-direto-sem-backend-proprio.md) e a remoção feita no [ADR-0006](adr/0006-remocao-user-stats-servidor.md). O que as rules já barram cobre o risco real hoje; o que fica de fora (limite de tentativas por usuário e trilha de auditoria) só pesa com volume ou abuso. Reabrir se aparecer tentativa de adivinhar códigos, se o número de personais crescer a ponto de exigir auditoria, ou se surgir exigência formal de registro.

## Convites Aluno-Personal

- O personal cria um convite ativo em `trainer_invites`.
- **O código de 8 caracteres é o próprio ID do documento**, e as rules exigem `code == inviteId` na criação.
- O aluno informa o código no perfil.
- O app resgata o convite com `getDoc(trainer_invites/CODIGO)` — nunca por consulta.
- O aceite cria `trainer_students/{studentId_trainerId}` e atualiza o convite para `expired` com `usedBy` e `usedAt` no mesmo batch.
- As rules bloqueiam criação de vínculo sem convite consumido no mesmo batch.

### Por que `get` e `list` são separados

`allow read` cobre `get` e `list` de uma vez, e isso era um vazamento: o motor de
rules libera um `list` quando **os filtros da consulta**, sozinhos, provam a
condição da regra — ele não checa documento por documento. Com a regra antiga, a
consulta abaixo era liberada para qualquer autenticado, sem filtrar por `code`, e
devolvia todos os convites ativos com `code` e `trainerId`:

```js
query(collection(db, 'trainer_invites'),
      where('status', '==', 'active'),
      where('expiresAt', '>', umInstanteAdianteDoRelogioDoServidor))
```

Os dois filtros provam `resource.data.status == 'active' && resource.data.expiresAt
> request.time`, então a regra vale para qualquer resultado possível. De posse dos
códigos, um autenticado qualquer queimava o convite de outro aluno (o aceite grava
`status: 'expired'` e `usedBy`) e criava vínculo espúrio com o personal.

Hoje as duas operações são separadas:

- `allow get`: dono, ou convite ativo, não expirado e com `code == inviteId`, ou quem já
  usou. Resgatar exige **conhecer o código**, que é o ID — 32⁸ ≈ 1,1 × 10¹² combinações.
- `allow list`: só `resource.data.trainerId == request.auth.uid`. Toda consulta à
  coleção precisa filtrar por `trainerId`, o que cobre `getActiveTrainerInvite`,
  `createTrainerInvite` e a exportação LGPD.

Cenário de regressão: `bloqueia enumeracao de convites ativos por quem nao e o dono`
em `tests/security/firestore.rules.test.js`. Ele usa um limite de `expiresAt`
deliberadamente à frente do relógio do servidor — com `Timestamp.now()` do cliente o
`list` pode ser negado por acaso e o teste passa sem provar nada.

### Convites criados antes da mudança

Convites antigos têm ID automático e não podem mais ser resgatados. Não há migração:
o TTL é de 7 dias e cada personal tem no máximo um convite ativo. `getActiveTrainerInvite`
ignora convite cujo `code` não bate com o ID do documento, então `ensureActiveTrainerInvite`
emite um substituto e revoga o antigo na primeira vez que o personal abre o painel.

Até 14/09/2026 essa garantia morava só no cliente (`isRedeemableInvite`): as rules
exigiam `code == inviteId` na criação, mas não no `get` nem no aceite. Quem tivesse
guardado o ID automático de um convite na época da enumeração ainda podia lê-lo e
consumi-lo com um cliente próprio. A janela real se fechou sozinha — as rules do #86
foram publicadas em 31/08/2026 e o último convite legado venceu até 07/09 —, mas a
invariante agora está nas rules: o `get` de terceiro e o `validInviteAccept` exigem
`resource.data.code == inviteId`. O dono continua lendo e revogando o próprio convite
legado. Cenário: `bloqueia leitura e aceite de convite legado com ID automatico`.

## Checklist ao Alterar Rules

- Verificar se o front-end ainda escreve os campos permitidos.
- Atualizar `docs/firestore-model.md` quando coleções/campos mudarem.
- Atualizar `firestore.indexes.json` quando uma query nova exigir índice composto.
- Adicionar ou atualizar teste em `tests/security/firestore.rules.test.js`.

## Sessões amarradas ao relógio do servidor

`workout_sessions` exige `completedAt == request.time` na criação. Antes a regra
pedia só a *presença* do campo, então dava para antedatar ou pós-datar uma
sessão — e `completedAt` é o que alimenta o streak e as conquistas, que são
calculados no cliente por decisão (ADR-0003).

A igualdade vale porque os dois caminhos de escrita usam `serverTimestamp()`:
`hooks/workout-session/useSessionFinish.js` para treino de força e
`services/workouts/sessionMethods.js` em `saveCardioSession` para cardio. Qualquer
caminho novo precisa fazer o mesmo, ou a escrita é negada.

Os campos numéricos (`elapsedSeconds`, `durationMin`, `distanceKm`, `calories`)
e de lista (`exercises`) passaram a ter checagem de **tipo**, não de faixa: o
objetivo é barrar dado corrompido, não validar regra de negócio na rule.
