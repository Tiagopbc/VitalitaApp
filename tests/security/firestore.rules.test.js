import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import fs from 'node:fs';
import {
    assertFails,
    assertSucceeds,
    initializeTestEnvironment
} from '@firebase/rules-unit-testing';
import {
    collection,
    deleteDoc,
    serverTimestamp,
    doc,
    getDoc,
    getDocs,
    limit,
    query,
    setDoc,
    Timestamp,
    updateDoc,
    where,
    writeBatch
} from 'firebase/firestore';

const PROJECT_ID = 'demo-vitalita-rules';
const futureDate = Timestamp.fromDate(new Date('2099-01-01T00:00:00.000Z'));

// O `list` so e liberado quando o limite de expiresAt supera o request.time do
// servidor; um Timestamp.now() do cliente pode ficar atras dele e mascarar a falha.
function aheadOfServerClock() {
    return Timestamp.fromMillis(Date.now() + 60_000);
}
const pastDate = Timestamp.fromDate(new Date('2020-01-01T00:00:00.000Z'));

let testEnv;

function authedDb(uid) {
    return testEnv.authenticatedContext(uid).firestore();
}

function guestDb() {
    return testEnv.unauthenticatedContext().firestore();
}

async function seed(path, data) {
    await testEnv.withSecurityRulesDisabled(async (context) => {
        await setDoc(doc(context.firestore(), path), data);
    });
}

async function seedUser(userId, overrides = {}) {
    await seed(`users/${userId}`, {
        displayName: userId,
        email: `${userId}@example.com`,
        createdAt: Timestamp.now(),
        ...overrides
    });
}

async function seedLink(studentId = 'student-1', trainerId = 'trainer-1') {
    await seed(`trainer_students/${studentId}_${trainerId}`, {
        studentId,
        trainerId,
        status: 'active',
        linkedAt: Timestamp.now(),
        inviteId: 'seeded-invite'
    });
}

function templatePayload(ownerId, createdBy = ownerId) {
    return {
        userId: ownerId,
        createdBy,
        name: 'Treino A',
        exercises: [],
        assignedByTrainer: createdBy !== ownerId,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now()
    };
}

function sessionPayload(userId) {
    return {
        userId,
        templateId: 'template-1',
        templateName: 'Treino A',
        workoutName: 'Treino A',
        duration: '45min',
        elapsedSeconds: 2700,
        exercises: [
            {
                id: 'ex-1',
                name: 'Supino',
                sets: [{ id: 'set-1', weight: '80', reps: '10', completed: true }]
            }
        ],
        createdAt: serverTimestamp(),
        completedAt: serverTimestamp(),
        completedAtClient: new Date().toISOString()
    };
}

/** Espelha o payload de workoutService.saveCardioSession. */
function cardioPayload(userId) {
    return {
        userId,
        isCardio: true,
        workoutName: 'Cardio: Corrida',
        activityType: 'Corrida',
        durationMin: 30,
        distanceKm: 5.2,
        intensity: 'moderada',
        calories: 320,
        notes: '',
        createdAt: serverTimestamp(),
        completedAt: serverTimestamp(),
        completedAtClient: new Date().toISOString(),
        exercises: [],
        results: {}
    };
}

describe('firestore.rules', () => {
    beforeAll(async () => {
        testEnv = await initializeTestEnvironment({
            projectId: PROJECT_ID,
            firestore: {
                rules: fs.readFileSync('firestore.rules', 'utf8')
            }
        });
    });

    beforeEach(async () => {
        await testEnv.clearFirestore();
    });

    afterAll(async () => {
        await testEnv.cleanup();
    });

    it('permite usuario autenticado ler e atualizar o proprio perfil', async () => {
        await seedUser('student-1');
        const db = authedDb('student-1');

        await assertSucceeds(getDoc(doc(db, 'users/student-1')));
        await assertSucceeds(updateDoc(doc(db, 'users/student-1'), {
            displayName: 'Aluno Atualizado'
        }));
    });

    it('bloqueia leitura de perfil de terceiro nao vinculado', async () => {
        await seedUser('student-1');

        await assertFails(getDoc(doc(authedDb('stranger-1'), 'users/student-1')));
        await assertFails(getDoc(doc(guestDb(), 'users/student-1')));
    });

    it('permite personal ler perfil de aluno vinculado', async () => {
        await seedUser('student-1');
        await seedUser('trainer-1');
        await seedLink('student-1', 'trainer-1');

        await assertSucceeds(getDoc(doc(authedDb('trainer-1'), 'users/student-1')));
    });

    /** Espelha o que ProfilePage.handleSave grava: o input type="number" devolve string. */
    function profileSavePayload(userId) {
        return {
            displayName: userId,
            email: `${userId}@example.com`,
            weight: '80.5',
            height: '178',
            age: '',
            gender: 'male',
            goal: 'hypertrophy',
            weeklyGoal: 4,
            achievements: {},
            updatedAt: new Date().toISOString()
        };
    }

    it('aceita o perfil com o payload real do app, na criacao e na edicao', async () => {
        const db = authedDb('student-1');

        // Sem documento, o setDoc com merge do updateUserProfile cai no create.
        await assertSucceeds(setDoc(doc(db, 'users/student-1'), profileSavePayload('student-1'), { merge: true }));
        await assertSucceeds(setDoc(doc(db, 'users/student-1'), {
            ...profileSavePayload('student-1'),
            weight: '82',
            weeklyGoal: 5
        }, { merge: true }));
    });

    it('nao trava perfil antigo com weeklyGoal em texto enquanto o campo nao muda', async () => {
        await seedUser('student-1', { weeklyGoal: '4', weight: '80' });
        const db = authedDb('student-1');

        // userService.setActiveWorkout: roda ao iniciar todo treino.
        await assertSucceeds(setDoc(doc(db, 'users/student-1'), {
            activeWorkoutId: 'template-1',
            lastActiveAt: serverTimestamp()
        }, { merge: true }));
        await assertSucceeds(setDoc(doc(db, 'users/student-1'), {
            ...profileSavePayload('student-1'),
            weeklyGoal: '4'
        }, { merge: true }));
    });

    it('bloqueia campo do perfil com tipo errado', async () => {
        await seedUser('student-1');
        const db = authedDb('student-1');

        await assertFails(updateDoc(doc(db, 'users/student-1'), { weeklyGoal: '5' }));
        await assertFails(updateDoc(doc(db, 'users/student-1'), { weight: { kg: 80 } }));
        await assertFails(updateDoc(doc(db, 'users/student-1'), { height: ['178'] }));
        await assertFails(updateDoc(doc(db, 'users/student-1'), { age: true }));
        await assertFails(updateDoc(doc(db, 'users/student-1'), { email: 42 }));

        await assertFails(setDoc(doc(authedDb('student-2'), 'users/student-2'), {
            ...profileSavePayload('student-2'),
            weeklyGoal: 'quatro'
        }));
    });

    it('aceita o modo de execucao normal ou foco no perfil, e nada alem disso', async () => {
        const db = authedDb('student-1');

        // userPreferencesService.updateWorkoutPreferences: setDoc com merge,
        // que cai no create quando o perfil ainda nao existe.
        await assertSucceeds(setDoc(doc(db, 'users/student-1'), { executionMode: 'foco' }, { merge: true }));
        await assertSucceeds(setDoc(doc(db, 'users/student-1'), { executionMode: 'normal' }, { merge: true }));

        await assertFails(updateDoc(doc(db, 'users/student-1'), { executionMode: 'turbo' }));
        await assertFails(updateDoc(doc(db, 'users/student-1'), { executionMode: true }));
        await assertFails(setDoc(doc(authedDb('student-2'), 'users/student-2'), { executionMode: 'turbo' }));
    });

    it('active_workouts: o dono le e escreve, terceiro nao', async () => {
        const payload = {
            userId: 'student-1',
            templateId: 'template-1',
            elapsedSeconds: 120,
            exercises: [],
            updatedAt: Timestamp.now()
        };
        const ownerDb = authedDb('student-1');

        await assertSucceeds(setDoc(doc(ownerDb, 'active_workouts/student-1'), payload));
        await assertSucceeds(getDoc(doc(ownerDb, 'active_workouts/student-1')));
        await assertSucceeds(updateDoc(doc(ownerDb, 'active_workouts/student-1'), { elapsedSeconds: 180 }));
        await assertFails(setDoc(doc(ownerDb, 'active_workouts/student-1'), { ...payload, extra: true }));
        await assertFails(setDoc(doc(ownerDb, 'active_workouts/student-1'), { ...payload, userId: 'student-2' }));

        const strangerDb = authedDb('stranger-1');
        await assertFails(getDoc(doc(strangerDb, 'active_workouts/student-1')));
        await assertFails(setDoc(doc(strangerDb, 'active_workouts/student-1'), payload));
        await assertFails(deleteDoc(doc(strangerDb, 'active_workouts/student-1')));

        await assertSucceeds(deleteDoc(doc(ownerDb, 'active_workouts/student-1')));
    });

    it('exercises_catalog: leitura para autenticado, escrita para ninguem', async () => {
        await seed('exercises_catalog/supino', { name: 'Supino', group: 'Peito' });
        const db = authedDb('student-1');

        await assertSucceeds(getDocs(collection(db, 'exercises_catalog')));
        await assertSucceeds(getDoc(doc(db, 'exercises_catalog/supino')));
        await assertFails(getDocs(collection(guestDb(), 'exercises_catalog')));
        await assertFails(setDoc(doc(db, 'exercises_catalog/novo'), { name: 'Novo' }));
        await assertFails(updateDoc(doc(db, 'exercises_catalog/supino'), { name: 'Outro' }));
    });

    it('nega por padrao qualquer colecao sem regra propria', async () => {
        await seed('colecao_qualquer/doc-1', { valor: 1 });
        await seed('audit_logs/log-1', { acao: 'teste' });
        const db = authedDb('student-1');

        await assertFails(getDoc(doc(db, 'colecao_qualquer/doc-1')));
        await assertFails(setDoc(doc(db, 'colecao_qualquer/doc-2'), { valor: 2 }));
        await assertFails(getDoc(doc(db, 'audit_logs/log-1')));
        await assertFails(setDoc(doc(db, 'audit_logs/log-2'), { acao: 'teste' }));
        await assertFails(getDoc(doc(db, 'users/student-1/subcolecao/doc-1')));
    });

    it('controla criacao de templates para aluno e personal vinculado', async () => {
        await seedUser('student-1');
        await seedUser('trainer-1');
        await seedLink('student-1', 'trainer-1');

        await assertSucceeds(setDoc(
            doc(authedDb('student-1'), 'workout_templates/self-template'),
            templatePayload('student-1')
        ));

        await assertSucceeds(setDoc(
            doc(authedDb('trainer-1'), 'workout_templates/assigned-template'),
            templatePayload('student-1', 'trainer-1')
        ));

        await assertFails(setDoc(
            doc(authedDb('stranger-1'), 'workout_templates/bad-template'),
            templatePayload('student-1', 'stranger-1')
        ));

        await assertFails(setDoc(
            doc(authedDb('trainer-1'), 'workout_templates/forged-template'),
            templatePayload('student-1', 'other-user')
        ));
    });

    it('mantem propriedade do template imutavel em update', async () => {
        await seedUser('student-1');
        await seed('workout_templates/template-1', templatePayload('student-1'));

        await assertSucceeds(updateDoc(doc(authedDb('student-1'), 'workout_templates/template-1'), {
            name: 'Treino Editado',
            updatedAt: Timestamp.now()
        }));

        await assertSucceeds(updateDoc(doc(authedDb('student-1'), 'workout_templates/template-1'), {
            displayOrder: 0
        }));

        await assertFails(updateDoc(doc(authedDb('student-1'), 'workout_templates/template-1'), {
            displayOrder: -1
        }));

        await assertFails(updateDoc(doc(authedDb('student-1'), 'workout_templates/template-1'), {
            userId: 'other-user'
        }));
    });

    it('protege historico: aluno cria, personal vinculado le, personal nao altera nem deleta', async () => {
        await seedUser('student-1');
        await seedUser('trainer-1');
        await seedLink('student-1', 'trainer-1');

        await assertSucceeds(setDoc(
            doc(authedDb('student-1'), 'workout_sessions/session-1'),
            sessionPayload('student-1')
        ));

        await assertSucceeds(getDoc(doc(authedDb('trainer-1'), 'workout_sessions/session-1')));

        await assertFails(updateDoc(doc(authedDb('trainer-1'), 'workout_sessions/session-1'), {
            exercises: []
        }));

        await assertFails(deleteDoc(doc(authedDb('trainer-1'), 'workout_sessions/session-1')));
    });

    it('aceita sessao de forca e de cardio com o payload real do app', async () => {
        await seedUser('student-1');
        const db = authedDb('student-1');

        await assertSucceeds(setDoc(doc(db, 'workout_sessions/forca-1'), sessionPayload('student-1')));
        await assertSucceeds(setDoc(doc(db, 'workout_sessions/cardio-1'), cardioPayload('student-1')));
    });

    // completedAt alimenta streak e conquistas. Sem amarrar ao relogio do
    // servidor, da para forjar a data e inventar sequencia de treinos.
    it('bloqueia sessao com completedAt forjado', async () => {
        await seedUser('student-1');
        const db = authedDb('student-1');

        await assertFails(setDoc(doc(db, 'workout_sessions/antedatada'), {
            ...sessionPayload('student-1'),
            completedAt: pastDate
        }));
        await assertFails(setDoc(doc(db, 'workout_sessions/pos-datada'), {
            ...sessionPayload('student-1'),
            completedAt: futureDate
        }));
        await assertFails(setDoc(doc(db, 'workout_sessions/agora-do-cliente'), {
            ...sessionPayload('student-1'),
            completedAt: Timestamp.now()
        }));
    });

    it('bloqueia campo numerico da sessao com tipo errado', async () => {
        await seedUser('student-1');
        const db = authedDb('student-1');

        await assertFails(setDoc(doc(db, 'workout_sessions/elapsed-texto'), {
            ...sessionPayload('student-1'),
            elapsedSeconds: 'muito tempo'
        }));
        await assertFails(setDoc(doc(db, 'workout_sessions/exercicios-nao-lista'), {
            ...sessionPayload('student-1'),
            exercises: 'nao sou lista'
        }));
        await assertFails(setDoc(doc(db, 'workout_sessions/cardio-texto'), {
            ...cardioPayload('student-1'),
            durationMin: '30'
        }));
    });

    it('permite editar notes da sessao, e nada alem disso', async () => {
        await seedUser('student-1');
        await seed('workout_sessions/sessao-1', {
            userId: 'student-1',
            templateId: 'template-1',
            templateName: 'Treino A',
            workoutName: 'Treino A',
            duration: '45min',
            elapsedSeconds: 2700,
            exercises: [],
            createdAt: Timestamp.now(),
            completedAt: Timestamp.now()
        });
        const db = authedDb('student-1');

        await assertSucceeds(updateDoc(doc(db, 'workout_sessions/sessao-1'), { notes: 'peguei pesado' }));
        await assertFails(updateDoc(doc(db, 'workout_sessions/sessao-1'), { elapsedSeconds: 99999 }));
        await assertFails(updateDoc(doc(db, 'workout_sessions/sessao-1'), { completedAt: pastDate }));
        await assertFails(updateDoc(doc(authedDb('stranger-1'), 'workout_sessions/sessao-1'), { notes: 'nao sou eu' }));
    });

    it('nega user_stats para todos, inclusive o dono: a coleção saiu do modelo (ADR-0006)', async () => {
        await seedUser('student-1');
        await seedUser('trainer-1');
        await seedLink('student-1', 'trainer-1');
        await seed('user_stats/student-1', {
            userId: 'student-1',
            totalWorkouts: 12,
            updatedAt: Timestamp.now()
        });

        await assertFails(getDoc(doc(authedDb('student-1'), 'user_stats/student-1')));
        await assertFails(getDoc(doc(authedDb('trainer-1'), 'user_stats/student-1')));
        await assertFails(setDoc(doc(authedDb('student-1'), 'user_stats/student-1'), {
            userId: 'student-1',
            totalWorkouts: 999
        }));
    });

    it('bloqueia criacao de vinculo sem convite consumido', async () => {
        await seedUser('student-1');
        await seedUser('trainer-1');

        await assertFails(setDoc(doc(authedDb('student-1'), 'trainer_students/student-1_trainer-1'), {
            studentId: 'student-1',
            trainerId: 'trainer-1',
            status: 'active',
            linkedAt: Timestamp.now(),
            inviteId: 'missing-invite'
        }));
    });

    it('permite personal criar convite ativo e aluno aceitar em batch atomico', async () => {
        await seedUser('student-1');
        await seedUser('trainer-1');

        const trainerDb = authedDb('trainer-1');
        await assertSucceeds(setDoc(doc(trainerDb, 'trainer_invites/ABC12345'), {
            trainerId: 'trainer-1',
            code: 'ABC12345',
            status: 'active',
            createdAt: Timestamp.now(),
            expiresAt: futureDate
        }));

        const studentDb = authedDb('student-1');
        await assertSucceeds(getDoc(doc(studentDb, 'trainer_invites/ABC12345')));

        // Vinculo inexistente: a leitura e negada, e o userService.linkTrainer
        // conta com isso para seguir em frente.
        await assertFails(getDoc(doc(studentDb, 'trainer_students/student-1_trainer-1')));

        const batch = writeBatch(studentDb);
        batch.set(doc(studentDb, 'trainer_students/student-1_trainer-1'), {
            studentId: 'student-1',
            trainerId: 'trainer-1',
            status: 'active',
            linkedAt: Timestamp.now(),
            inviteId: 'ABC12345'
        });
        batch.update(doc(studentDb, 'trainer_invites/ABC12345'), {
            status: 'expired',
            usedBy: 'student-1',
            usedAt: Timestamp.now()
        });

        await assertSucceeds(batch.commit());
    });

    it('bloqueia consumo de convite sem criar vinculo correspondente', async () => {
        await seedUser('student-1');
        await seedUser('trainer-1');
        await seed('trainer_invites/ABC12345', {
            trainerId: 'trainer-1',
            code: 'ABC12345',
            status: 'active',
            createdAt: Timestamp.now(),
            expiresAt: futureDate
        });

        await assertFails(updateDoc(doc(authedDb('student-1'), 'trainer_invites/ABC12345'), {
            status: 'expired',
            usedBy: 'student-1',
            usedAt: Timestamp.now()
        }));
    });

    it('bloqueia convite expirado e revogacao por terceiro', async () => {
        await seedUser('trainer-1');
        await seed('trainer_invites/OLD12345', {
            trainerId: 'trainer-1',
            code: 'OLD12345',
            status: 'active',
            createdAt: Timestamp.now(),
            expiresAt: pastDate
        });

        await assertFails(getDoc(doc(authedDb('student-1'), 'trainer_invites/OLD12345')));
        await assertFails(updateDoc(doc(authedDb('student-1'), 'trainer_invites/OLD12345'), {
            status: 'revoked'
        }));
        await assertSucceeds(updateDoc(doc(authedDb('trainer-1'), 'trainer_invites/OLD12345'), {
            status: 'revoked'
        }));
    });

    it('exige que o codigo do convite seja o proprio ID do documento', async () => {
        await seedUser('trainer-1');
        const trainerDb = authedDb('trainer-1');

        await assertFails(setDoc(doc(trainerDb, 'trainer_invites/invite-1'), {
            trainerId: 'trainer-1',
            code: 'ABC12345',
            status: 'active',
            createdAt: Timestamp.now(),
            expiresAt: futureDate
        }));
    });

    it('bloqueia leitura e aceite de convite legado com ID automatico', async () => {
        await seedUser('student-1');
        await seedUser('trainer-1');
        // Formato anterior ao PR #86: ID automatico e `code` como campo. Quem
        // guardou o ID da epoca da enumeracao nao pode ler nem consumir o convite.
        await seed('trainer_invites/legacyAutoId01', {
            trainerId: 'trainer-1',
            code: 'ABC12345',
            status: 'active',
            createdAt: Timestamp.now(),
            expiresAt: futureDate
        });

        const studentDb = authedDb('student-1');
        await assertFails(getDoc(doc(studentDb, 'trainer_invites/legacyAutoId01')));

        const batch = writeBatch(studentDb);
        batch.set(doc(studentDb, 'trainer_students/student-1_trainer-1'), {
            studentId: 'student-1',
            trainerId: 'trainer-1',
            status: 'active',
            linkedAt: Timestamp.now(),
            inviteId: 'legacyAutoId01'
        });
        batch.update(doc(studentDb, 'trainer_invites/legacyAutoId01'), {
            status: 'expired',
            usedBy: 'student-1',
            usedAt: Timestamp.now()
        });
        await assertFails(batch.commit());

        // O dono ainda enxerga e revoga o proprio convite legado.
        const trainerDb = authedDb('trainer-1');
        await assertSucceeds(getDoc(doc(trainerDb, 'trainer_invites/legacyAutoId01')));
        await assertSucceeds(updateDoc(doc(trainerDb, 'trainer_invites/legacyAutoId01'), {
            status: 'revoked'
        }));
    });

    it('bloqueia enumeracao de convites ativos por quem nao e o dono', async () => {
        await seedUser('trainer-1');
        await seed('trainer_invites/ABC12345', {
            trainerId: 'trainer-1',
            code: 'ABC12345',
            status: 'active',
            createdAt: Timestamp.now(),
            expiresAt: futureDate
        });

        const strangerDb = authedDb('stranger-1');
        const invites = collection(strangerDb, 'trainer_invites');

        // O motor de rules prova o `list` pelos filtros da consulta: com um limite
        // de expiresAt acima de request.time, `status == 'active' && expiresAt >
        // request.time` fica provado sem filtrar por code, e a consulta devolveria
        // todos os convites ativos.
        await assertFails(getDocs(query(
            invites,
            where('status', '==', 'active'),
            where('expiresAt', '>', aheadOfServerClock())
        )));
        await assertFails(getDocs(query(
            invites,
            where('code', '==', 'ABC12345'),
            where('status', '==', 'active'),
            where('expiresAt', '>', aheadOfServerClock()),
            limit(1)
        )));
        await assertFails(getDocs(invites));
    });

    it('permite ao personal listar apenas os proprios convites', async () => {
        await seedUser('trainer-1');
        await seed('trainer_invites/ABC12345', {
            trainerId: 'trainer-1',
            code: 'ABC12345',
            status: 'active',
            createdAt: Timestamp.now(),
            expiresAt: futureDate
        });

        const trainerDb = authedDb('trainer-1');
        const invites = collection(trainerDb, 'trainer_invites');

        await assertSucceeds(getDocs(query(
            invites,
            where('trainerId', '==', 'trainer-1'),
            where('status', '==', 'active'),
            where('expiresAt', '>', aheadOfServerClock())
        )));
        await assertFails(getDocs(query(
            invites,
            where('trainerId', '==', 'trainer-2'),
            where('status', '==', 'active')
        )));
    });

    it('bloqueia criacao de vinculo em nome de outro aluno', async () => {
        await seedUser('student-1');
        await seedUser('student-2');
        await seedUser('trainer-1');
        await seed('trainer_invites/ABC12345', {
            trainerId: 'trainer-1',
            code: 'ABC12345',
            status: 'active',
            createdAt: Timestamp.now(),
            expiresAt: futureDate
        });

        const db = authedDb('student-1');
        const batch = writeBatch(db);
        batch.set(doc(db, 'trainer_students/student-2_trainer-1'), {
            studentId: 'student-2',
            trainerId: 'trainer-1',
            status: 'active',
            linkedAt: Timestamp.now(),
            inviteId: 'ABC12345'
        });
        batch.update(doc(db, 'trainer_invites/ABC12345'), {
            status: 'expired',
            usedBy: 'student-1',
            usedAt: Timestamp.now()
        });

        await assertFails(batch.commit());
    });
});
