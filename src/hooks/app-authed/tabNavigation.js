import { safeGetJSON, safeSetJSON } from '../../utils/storage';

const NAV_TRANSITIONS_STORAGE_KEY = 'vitalita_nav_transitions_v1';

const fallbackTabPredictions = {
    home: ['workouts', 'new', 'history', 'profile'],
    workouts: ['new', 'home', 'history', 'profile'],
    new: ['workouts', 'home', 'history', 'profile'],
    history: ['home', 'workouts', 'profile', 'new'],
    profile: ['home', 'history', 'workouts', 'partners'],
    partners: ['profile', 'home', 'workouts'],
    default: ['home', 'workouts', 'history', 'profile']
};

/** Aba da navegação que corresponde à rota atual. */
export function getTabFromPath(path) {
    if (path === '/') return 'home';
    if (path.startsWith('/workouts')) return 'workouts';
    if (path.startsWith('/create')) return 'new';
    if (path.startsWith('/history')) return 'history';
    if (path.startsWith('/profile')) return 'profile';
    if (path.startsWith('/trainer')) return 'partners';
    return 'home';
}

function readNavTransitions() {
    const parsed = safeGetJSON(NAV_TRANSITIONS_STORAGE_KEY);
    return parsed && typeof parsed === 'object' ? parsed : {};
}

/** Conta a troca de aba para a previsão de qual tela pré-carregar. */
export function trackTabTransition(fromTab, toTab) {
    if (!fromTab || !toTab || fromTab === toTab) return;

    const transitions = readNavTransitions();
    const fromMap = transitions[fromTab] && typeof transitions[fromTab] === 'object'
        ? transitions[fromTab]
        : {};

    fromMap[toTab] = (Number(fromMap[toTab]) || 0) + 1;
    transitions[fromTab] = fromMap;
    safeSetJSON(NAV_TRANSITIONS_STORAGE_KEY, transitions);
}

/**
 * Aba mais provável depois da atual: a mais usada a partir dela, ou a ordem
 * padrão quando ainda não há histórico.
 */
export function predictLikelyNextTab(currentTab, isTrainer) {
    const transitions = readNavTransitions();
    const fallbackOrder = fallbackTabPredictions[currentTab] || fallbackTabPredictions.default;
    const candidates = fallbackOrder.filter((tab) => tab !== currentTab && (isTrainer || tab !== 'partners'));

    const transitionMap = transitions[currentTab] && typeof transitions[currentTab] === 'object'
        ? transitions[currentTab]
        : {};

    let bestTab = null;
    let bestScore = -1;
    candidates.forEach((candidate) => {
        const score = Number(transitionMap[candidate]) || 0;
        if (score > bestScore) {
            bestTab = candidate;
            bestScore = score;
        }
    });

    if (bestTab && bestScore > 0) {
        return bestTab;
    }

    return candidates[0] || null;
}
