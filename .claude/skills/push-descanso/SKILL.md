---
name: push-descanso
description: >-
  Contexto para trabalhar na notificação push de descanso do Vitalità — Web Push
  nativo com VAPID própria agendado via QStash, não FCM. Invoque ao mexer em
  restPushService, schedule-rest-push, send-rest-push, push-sw.js, no timer de
  descanso que dispara notificação, ou ao depurar por que o push não chega.
---

# Push de descanso

## Não usa FCM

É **Web Push nativo** com VAPID própria, agendado via QStash. A cadeia é:

```
src/services/restPushService.js
  → api/schedule-rest-push.js
  → api/send-rest-push.js
```

`public/push-sw.js` é importado no service worker pelo `vite-plugin-pwa`.

No cliente, o agendamento e o cancelamento a partir do timer moram em
`src/hooks/rest-timer/useRestPushSchedule.js` (usado por `RestTimer.jsx`, que
fica com o relógio do descanso).

Segredos de servidor — `QSTASH_TOKEN`, `QSTASH_URL`, `QSTASH_CURRENT_SIGNING_KEY`,
`QSTASH_NEXT_SIGNING_KEY` e a chave VAPID privada — existem só nas variáveis de
ambiente da Vercel.

## Autenticação do send-rest-push

O `send-rest-push` só aceita chamada com `Upstash-Signature` válida
(`api/_lib/qstashSignature.js`): JWT HS256 com a signing key atual ou a próxima,
`sub` igual à URL publicada e `body` igual ao SHA-256 do corpo **cru**. Por isso:

- a função lê o corpo cru por `readRawBody` (eventos `data`/`end`). Não troque
  por `for await (const chunk of req)`: o launcher do `@vercel/node` pode ler o
  corpo antes e religar só os eventos, e aí o iterador vem vazio e **todo** push
  seria recusado (`body_mismatch`).
  `config.api.bodyParser` não tem efeito fora do Next.js. O teste em
  `qstashSignature.test.js` simula o launcher;
- o schedule e o send montam a URL pelo mesmo `restPushTargetUrl` (em
  `_lib/pushEndpoint.js`) a partir de `VITALITA_BASE_URL`. Mudou o domínio?
  Mensagens já agendadas com a URL antiga passam a ser recusadas (`invalid_subject`);
- recusa aparece nos logs da Vercel como `qstash_signature_rejected` com o motivo.
  O desfecho do envio também: `rest_push_sent` (serviço aceitou),
  `rest_push_subscription_expired` (404/410, inscrição morta no aparelho) e
  `rest_push_send_failed`. Status 200 no log de requisições não distingue os dois
  primeiros — olhe a aba Runtime Logs.
  Se o push parar com isso no log, confira as signing keys no Console do QStash
  contra as da Vercel (e se a conta/região é a mesma do `QSTASH_TOKEN`).

## Como testar

**Testar push só vale em iPhone com a tela bloqueada.** No desktop o push aparece
mesmo com falhas que quebram o fluxo real — ou seja, o desktop mascara defeitos.

O relato de quem testou não distingue "chegou com a tela bloqueada" de "chegou
com o app aberto", e os logs de runtime da Vercel só resolvem metade. Um `cancel`
1-2 s depois do `send` significa app acordado no fim do descanso, e invalida o
teste. Um `send` **sem `cancel` atrás** é compatível com tela bloqueada, mas app
encerrado, segundo plano e falha de rede deixam o mesmo rastro — `cancelRestPush`
engole erro de `fetch` por desenho. O estado do aparelho vem da observação; o log
só confere. O procedimento dos testes, as
pré-condições que produzem falso negativo e a tabela completa de assinaturas
estão em [docs/validacao-push-descanso-ios.md](../../../docs/validacao-push-descanso-ios.md),
junto do registro da validação de 28/08/2026.
