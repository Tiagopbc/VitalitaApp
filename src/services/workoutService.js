import { templateMethods } from './workouts/templateMethods';
import { sessionMethods } from './workouts/sessionMethods';
import { exerciseCatalogMethods } from './workouts/exerciseCatalogMethods';

export { SESSION_LIMITS } from './workouts/constants';

/**
 * Fachada única de acesso a fichas, sessões e catálogo de exercícios.
 * A implementação fica em `services/workouts/`, um arquivo por responsabilidade;
 * quem consome continua importando só `workoutService`.
 */
export const workoutService = {
    ...templateMethods,
    ...sessionMethods,
    ...exerciseCatalogMethods
};
