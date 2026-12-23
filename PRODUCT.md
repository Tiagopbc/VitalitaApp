# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

PWA instalada pela tela de início do iPhone (Safari). Não é app nativo: a decisão sobre Capacitor está em CLAUDE.md, "Sobre virar app nativo".

## Users

O usuário principal é o próprio autor, Tiago, que usa o Vitalità em todo treino, no iPhone, dentro da academia: entre uma série e outra, com o celular na mão ou apoiado no aparelho, às vezes suado, com pouco tempo e atenção dividida. Alguns poucos amigos também usam, sem frequência confirmada.

Existe um fluxo de personal trainer (vínculo com alunos e prescrição de treino), mas hoje ele não tem uso confirmado.

## Product Purpose

Diário de treino de musculação: montar fichas, executá-las série por série registrando carga e repetições, descansar com timer e acompanhar a evolução (histórico, recordes, metas semanais, streaks, conquistas).

O Vitalità tem dois papéis ao mesmo tempo, e os dois pesam igual:

1. **App de uso diário.** Precisa funcionar no meio do treino, rápido e sem erro de toque.
2. **Portfólio de ciência da computação.** Demonstra engenharia aplicada a um produto real: arquitetura modular, segurança no Firestore, resiliência de sessão offline, desempenho, privacidade e CI.

Sucesso é o Tiago registrar todo treino sem atrito, e o app se sustentar como produto real diante de quem avalia o portfólio.

## Positioning

É um produto usado de verdade pelo próprio autor, todo dia, e não uma demo. As decisões de interface saem do uso real na academia (por exemplo: o Modo Foco cabe numa tela sem rolagem, e o cancelar treino fica longe da navegação). As decisões de engenharia estão documentadas com motivo e data.

## Operating Context

- Uso principal: iPhone 15 Pro, PWA instalada, tema escuro, academia com luz variável.
- Execução do treino: Modo Foco (um exercício por vez, numa tela só) ou lista completa. Timer de descanso com push no iPhone bloqueado.
- Fichas criadas à mão, a partir da biblioteca de modelos ou importadas de um PDF do personal (única funcionalidade paga).
- Funciona offline durante o treino e sincroniza depois.

## Capabilities and Constraints

- Idioma: só português do Brasil.
- Tema escuro é o padrão. Também existem o tema claro e o Automático.
- Alvos de toque grandes durante a execução do treino. Mudanças na tela de treino não podem quebrar o encaixe do Modo Foco numa tela só (medido a 393x852).
- Sem servidor próprio além de três funções serverless na Vercel. Custo recorrente perto de zero (plano Spark do Firebase).
- Termos do domínio: ficha, série, carga, repetições, bi-set, drop set, descanso, Modo Foco.

## Brand Commitments

- Nome: **Vitalità** (com acento grave no "à").
- Logomarca: "V" com halteres e figura levantando peso, em azul e ciano sobre azul-marinho (`public/pwa-512x512.png`).
- O Tiago quer tirar a "cara de site feito por IA" e trazer mais da logomarca para a interface.
- O tema escuro pode ser mantido. Mudanças de cor e de tema são **propostas e aprovadas antes** de qualquer implementação.

## Evidence on Hand

- Capturas reais em `docs/assets/screenshots/` (Home nos dois temas, Modo Foco, descanso, evolução, fichas, conquistas e login), com conta fictícia.
- App publicado em vitalita.vercel.app.
- Não há depoimentos, número de usuários ou métricas de uso públicas. Não inventar.

## Product Principles

1. O treino vem primeiro: qualquer tela usada durante a série é otimizada para toque rápido, uma mão e atenção dividida.
2. Nunca perder dado de treino: estado de salvamento é visível quando importa e silencioso quando está tudo bem.
3. Cada decisão tem motivo registrado. O app também é vitrine de engenharia.
4. Menos é mais na execução: o que não ajuda a série atual sai do caminho.
