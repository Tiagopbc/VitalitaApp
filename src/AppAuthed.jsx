/**
 * AppAuthed.jsx
 * Árvore principal do app após autenticação.
 */
import React, { Suspense } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { DesktopSidebar } from './components/navigation/DesktopSidebar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { useAuth } from './context/AuthContext';
import { WorkoutProvider, useWorkout } from './context/WorkoutContext';
import { TopBanner } from './components/design-system/TopBanner';
import { WelcomeModal } from './components/auth/WelcomeModal';
import { getTabFromPath, trackTabTransition } from './hooks/app-authed/tabNavigation';
import { usePredictiveTabPreload } from './hooks/app-authed/usePredictiveTabPreload';
import { useTrainerStatus } from './hooks/app-authed/useTrainerStatus';
import { useWelcomeModal } from './hooks/app-authed/useWelcomeModal';

// Carregamento Lazy de Páginas
const loadHomeDashboard = () => import('./pages/HomeDashboard').then(module => ({ default: module.HomeDashboard }));
const loadHistoryPage = () => import('./pages/HistoryPage');
const loadMethodsPage = () => import('./pages/MethodsPage');
const loadCreateWorkoutPage = () => import('./pages/CreateWorkoutPage');
const loadProfilePage = () => import('./pages/ProfilePage');
const loadWorkoutsPage = () => import('./pages/WorkoutsPage');
const loadWorkoutExecutionPage = () => import('./pages/WorkoutExecutionPage').then(module => ({ default: module.WorkoutExecutionPage }));
const loadTrainerDashboard = () => import('./pages/TrainerDashboard').then(module => ({ default: module.TrainerDashboard }));
const loadPrivacyPolicyPage = () => import('./pages/PrivacyPolicyPage');
const loadTermsOfUsePage = () => import('./pages/TermsOfUsePage');
const loadBottomNavEnhanced = () => import('./components/navigation/BottomNavEnhanced').then(module => ({ default: module.BottomNavEnhanced }));
const loadPwaUpdatePrompt = () => import('./components/PwaUpdatePrompt').then(module => ({ default: module.PwaUpdatePrompt }));
const loadPwaReinstallNotice = () => import('./components/PwaReinstallNotice').then(module => ({ default: module.PwaReinstallNotice }));

const HomeDashboard = React.lazy(loadHomeDashboard);
const HistoryPage = React.lazy(loadHistoryPage);
const MethodsPage = React.lazy(loadMethodsPage);
const CreateWorkoutPage = React.lazy(loadCreateWorkoutPage);
const ProfilePage = React.lazy(loadProfilePage);
const WorkoutsPage = React.lazy(loadWorkoutsPage);
const WorkoutExecutionPage = React.lazy(loadWorkoutExecutionPage);
const TrainerDashboard = React.lazy(loadTrainerDashboard);
const PrivacyPolicyPage = React.lazy(loadPrivacyPolicyPage);
const TermsOfUsePage = React.lazy(loadTermsOfUsePage);
const BottomNavEnhanced = React.lazy(loadBottomNavEnhanced);
const PwaUpdatePrompt = React.lazy(loadPwaUpdatePrompt);
const PwaReinstallNotice = React.lazy(loadPwaReinstallNotice);

const routePreloadersByTab = {
    home: loadHomeDashboard,
    workouts: loadWorkoutsPage,
    new: loadCreateWorkoutPage,
    history: loadHistoryPage,
    profile: loadProfilePage,
    partners: loadTrainerDashboard
};

function AppAuthedContent() {
    const { user, authLoading, logout } = useAuth();
    const { startWorkout } = useWorkout();
    const navigate = useNavigate();
    const location = useLocation();
    const userId = user?.uid;
    const { isTrainer, resetTrainerStatus } = useTrainerStatus(userId);
    const welcome = useWelcomeModal(user);

    usePredictiveTabPreload({
        userId,
        pathname: location.pathname,
        isTrainer,
        preloadersByTab: routePreloadersByTab
    });

    // Manipuladores
    async function handleLogout() {
        try {
            await logout();
            welcome.dismiss();
            resetTrainerStatus();
            navigate('/login');
        } catch (err) {
            console.error('Logout failed:', err);
        }
    }

    // Auxiliares de Navegação
    function handleCreateWorkout(workoutToEdit = null, context = null) {
        if (workoutToEdit?.id) {
            navigate(`/create?editId=${workoutToEdit.id}`, { state: { initialData: workoutToEdit, creationContext: context } });
        } else {
            navigate('/create', { state: { initialData: workoutToEdit, creationContext: context } });
        }
    }

    function handleOpenHistory(templateName = null, exerciseName = null) {
        let url = '/history';
        const params = new URLSearchParams();
        if (templateName) params.set('template', templateName);
        if (exerciseName) params.set('exercise', exerciseName);
        const search = params.toString();
        if (search) url += `?${search}`;
        navigate(url);
    }

    function handleTabChange(tabId) {
        const currentTab = getActiveTab();
        trackTabTransition(currentTab, tabId);
        routePreloadersByTab[tabId]?.().catch(() => undefined);

        if (tabId === 'home') navigate('/');
        if (tabId === 'workouts') navigate('/workouts');
        if (tabId === 'new') handleCreateWorkout();
        if (tabId === 'history') handleOpenHistory();
        if (tabId === 'profile') navigate('/profile');
        if (tabId === 'partners') navigate('/trainer');
    }

    function getActiveTab() {
        return getTabFromPath(location.pathname);
    }

    if (authLoading) {
        return (
            <div className="app-shell">
                <div className="app-inner"><p>Carregando autenticação...</p></div>
            </div>
        );
    }

    const showHeader = location.pathname !== '/login' && location.pathname !== '/' && !location.pathname.startsWith('/execute');

    return (
        <div className="min-h-screen relative bg-transparent">
            {user && !location.pathname.startsWith('/execute') && location.pathname !== '/login' && (
                <>
                    <DesktopSidebar
                        activeTab={getActiveTab()}
                        onTabChange={handleTabChange}
                        user={user}
                        isTrainer={isTrainer}
                    />
                    <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 pointer-events-none pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex justify-center">
                        <Suspense fallback={
                            <div className="h-16 w-full max-w-md rounded-2xl bg-slate-900/50 border border-slate-800/50" />
                        }>
                            <BottomNavEnhanced
                                activeTab={getActiveTab()}
                                onTabChange={handleTabChange}
                                isTrainer={isTrainer}
                            />
                        </Suspense>
                    </div>
                </>
            )}

            <div className={`w-full min-h-screen transition-all duration-300 relative flex flex-col ${user && !location.pathname.startsWith('/execute') && location.pathname !== '/login'
                ? 'pt-[calc(1rem+env(safe-area-inset-top))] pb-24 lg:pb-8 lg:pt-8 lg:pl-64'
                : ''
                }`}>
                <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex-1">
                    {showHeader && (
                        <header className="sr-only">
                            <h1>Vitalità</h1>
                        </header>
                    )}

                    <Suspense fallback={
                        <div className="flex items-center justify-center min-h-[50vh]">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-500"></div>
                        </div>
                    }>
                        <Routes>
                            <Route path="/login" element={!user ? <Navigate to="/login" /> : <Navigate to="/" />} />
                            <Route path="/privacy" element={<PrivacyPolicyPage />} />
                            <Route path="/terms" element={<TermsOfUsePage />} />

                            <Route path="/" element={
                                <ProtectedRoute>
                                    <HomeDashboard
                                        onNavigateToMethods={() => navigate('/methods')}
                                        onNavigateToCreateWorkout={handleCreateWorkout}
                                        onNavigateToWorkout={startWorkout}
                                        onNavigateToHistory={handleOpenHistory}
                                        onNavigateToMyWorkouts={() => navigate('/workouts')}
                                        user={user}
                                    />
                                </ProtectedRoute>
                            } />

                            <Route path="/workouts" element={
                                <ProtectedRoute>
                                    <WorkoutsPage
                                        onNavigateToCreate={handleCreateWorkout}
                                        onNavigateToWorkout={startWorkout}
                                        user={user}
                                    />
                                </ProtectedRoute>
                            } />

                            <Route path="/create" element={
                                <ProtectedRoute>
                                    <CreateWorkoutPage user={user} />
                                </ProtectedRoute>
                            } />

                            <Route path="/history" element={
                                <ProtectedRoute>
                                    <HistoryPage user={user} />
                                </ProtectedRoute>
                            } />

                            <Route path="/profile" element={
                                <ProtectedRoute>
                                    <ProfilePage
                                        user={user}
                                        onLogout={handleLogout}
                                        onNavigateToHistory={handleOpenHistory}
                                        onNavigateToTrainer={() => navigate('/trainer')}
                                        isTrainer={isTrainer}
                                    />
                                </ProtectedRoute>
                            } />

                            <Route path="/methods" element={
                                <ProtectedRoute>
                                    <MethodsPage />
                                </ProtectedRoute>
                            } />

                            <Route path="/trainer" element={
                                <ProtectedRoute>
                                    <TrainerDashboard
                                        user={user}
                                        onBack={() => navigate('/profile')}
                                        onNavigateToCreateWorkout={handleCreateWorkout}
                                    />
                                </ProtectedRoute>
                            } />

                            <Route path="/execute/:workoutId" element={
                                <ProtectedRoute>
                                    <WorkoutExecutionPage user={user} />
                                </ProtectedRoute>
                            } />

                            <Route path="*" element={<Navigate to="/" replace />} />
                        </Routes>
                    </Suspense>
                </div>
            </div>

            {/*
              * A barra pinta de `top: 0` até abaixo da status bar e põe o
              * texto na faixa sob o relógio. Não é o aviso "voltando pro topo":
              * o que sumia atrás da status bar em #51/#53 era um card curto
              * ancorado a `top-6`, inteiramente dentro daquela zona.
              *
              * Fica na raiz autenticada de propósito — salvar uma ficha volta
              * pra lista no mesmo tique, e o aviso precisa sobreviver à
              * navegação.
              */}
            <TopBanner />

            {user && (
                <Suspense fallback={null}>
                    <PwaUpdatePrompt />
                </Suspense>
            )}

            {/* Independente do prompt acima: quando este aparece, o código novo
                já está rodando — o que ficou para trás é a janela instalada. */}
            {user && (
                <Suspense fallback={null}>
                    <PwaReinstallNotice />
                </Suspense>
            )}

            {welcome.open && (
                <WelcomeModal
                    firstName={welcome.firstName}
                    seconds={welcome.seconds}
                    canceled={welcome.canceled}
                    onGo={welcome.dismiss}
                    onCancel={welcome.cancelCountdown}
                    onOverlayClick={welcome.handleOverlayClick}
                />
            )}
        </div>
    );
}

export default function AppAuthed() {
    return (
        <WorkoutProvider>
            <AppAuthedContent />
        </WorkoutProvider>
    );
}
