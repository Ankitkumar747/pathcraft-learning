import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { RoadmapCreationDraftProvider } from './context/RoadmapCreationDraftContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoadingSkeleton } from './components/LoadingSkeleton';
import { SpatialMotionLayer } from './components/spatial/SpatialMotionLayer';
import { ProtectedRoute } from './routes/ProtectedRoute';

const LandingPage = lazy(() =>
  import('./pages/LandingPage').then(({ LandingPage }) => ({ default: LandingPage })),
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then(({ LoginPage }) => ({ default: LoginPage })),
);
const AdminLoginPage = lazy(() =>
  import('./pages/AdminLoginPage').then(({ AdminLoginPage }) => ({ default: AdminLoginPage })),
);
const SignupPage = lazy(() =>
  import('./pages/SignupPage').then(({ SignupPage }) => ({ default: SignupPage })),
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/ForgotPasswordPage').then(({ ForgotPasswordPage }) => ({
    default: ForgotPasswordPage,
  })),
);
const StudentDashboardPage = lazy(() =>
  import('./pages/StudentDashboardPage').then(({ StudentDashboardPage }) => ({
    default: StudentDashboardPage,
  })),
);
const CreateRoadmapHubPage = lazy(() =>
  import('./pages/CreateRoadmapHubPage').then(({ CreateRoadmapHubPage }) => ({
    default: CreateRoadmapHubPage,
  })),
);
const RoadmapTemplateLibraryPage = lazy(() =>
  import('./pages/RoadmapTemplateLibraryPage').then(({ RoadmapTemplateLibraryPage }) => ({
    default: RoadmapTemplateLibraryPage,
  })),
);
const CreateSkillRoadmapPage = lazy(() =>
  import('./pages/CreateSkillRoadmapPage').then(({ CreateSkillRoadmapPage }) => ({
    default: CreateSkillRoadmapPage,
  })),
);
const CreateSyllabusRoadmapPage = lazy(() =>
  import('./pages/CreateSyllabusRoadmapPage').then(({ CreateSyllabusRoadmapPage }) => ({
    default: CreateSyllabusRoadmapPage,
  })),
);
const RoadmapViewPage = lazy(() =>
  import('./pages/RoadmapViewPage').then(({ RoadmapViewPage }) => ({
    default: RoadmapViewPage,
  })),
);
const TopicLearningPage = lazy(() =>
  import('./pages/TopicLearningPage').then(({ TopicLearningPage }) => ({
    default: TopicLearningPage,
  })),
);
const TopicAssessmentPage = lazy(() =>
  import('./pages/TopicAssessmentPage').then(({ TopicAssessmentPage }) => ({
    default: TopicAssessmentPage,
  })),
);
const AssistantPage = lazy(() =>
  import('./pages/AssistantPage').then(({ AssistantPage }) => ({ default: AssistantPage })),
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then(({ ProfilePage }) => ({ default: ProfilePage })),
);
const StudyPlannerPage = lazy(() =>
  import('./pages/StudyPlannerPage').then(({ StudyPlannerPage }) => ({ default: StudyPlannerPage })),
);
const AdminOverviewPage = lazy(() =>
  import('./pages/admin/AdminOverviewPage').then(({ AdminOverviewPage }) => ({
    default: AdminOverviewPage,
  })),
);
const AdminUsersPage = lazy(() =>
  import('./pages/admin/AdminUsersPage').then(({ AdminUsersPage }) => ({
    default: AdminUsersPage,
  })),
);
const AdminTemplatesPage = lazy(() =>
  import('./pages/admin/AdminTemplatesPage').then(({ AdminTemplatesPage }) => ({
    default: AdminTemplatesPage,
  })),
);
const AdminResourcesPage = lazy(() =>
  import('./pages/admin/AdminResourcesPage').then(({ AdminResourcesPage }) => ({
    default: AdminResourcesPage,
  })),
);
const AdminTopicsPage = lazy(() =>
  import('./pages/admin/AdminTopicsPage').then(({ AdminTopicsPage }) => ({
    default: AdminTopicsPage,
  })),
);
const AdminReportsPage = lazy(() =>
  import('./pages/admin/AdminReportsPage').then(({ AdminReportsPage }) => ({
    default: AdminReportsPage,
  })),
);

function RouteLoadingFallback() {
  return (
    <div className="min-h-screen bg-transparent p-8">
      <div className="mx-auto max-w-4xl">
        <LoadingSkeleton rows={4} />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <RoadmapCreationDraftProvider>
            <BrowserRouter>
              <div className="spatial-app-shell spatial-motion-enabled">
                <SpatialMotionLayer />
                <div className="spatial-app-content">
                  <Suspense fallback={<RouteLoadingFallback />}>
                    <Routes>
              {/* Public Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />

              {/* Student Protected Routes */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <StudentDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/create-roadmap"
                element={
                  <ProtectedRoute>
                    <CreateRoadmapHubPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/create-roadmap/templates"
                element={
                  <ProtectedRoute>
                    <RoadmapTemplateLibraryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/create-roadmap/skill"
                element={
                  <ProtectedRoute>
                    <CreateSkillRoadmapPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/create-roadmap/syllabus"
                element={
                  <ProtectedRoute>
                    <CreateSyllabusRoadmapPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/roadmaps/:roadmapId"
                element={
                  <ProtectedRoute>
                    <RoadmapViewPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/roadmaps/:roadmapId/topics/:topicId"
                element={
                  <ProtectedRoute>
                    <TopicLearningPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/roadmaps/:roadmapId/topics/:topicId/subtopics/:subtopicId"
                element={
                  <ProtectedRoute>
                    <TopicLearningPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/roadmaps/:roadmapId/topics/:topicId/assessment"
                element={
                  <ProtectedRoute>
                    <TopicAssessmentPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/assistant"
                element={
                  <ProtectedRoute>
                    <AssistantPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/study-planner"
                element={
                  <ProtectedRoute>
                    <StudyPlannerPage />
                  </ProtectedRoute>
                }
              />

              {/* Admin Protected Routes */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requireAdmin>
                    <AdminOverviewPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/users"
                element={
                  <ProtectedRoute requireAdmin>
                    <AdminUsersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/templates"
                element={
                  <ProtectedRoute requireAdmin>
                    <AdminTemplatesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/resources"
                element={
                  <ProtectedRoute requireAdmin>
                    <AdminResourcesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/topics"
                element={
                  <ProtectedRoute requireAdmin>
                    <AdminTopicsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/reports"
                element={
                  <ProtectedRoute requireAdmin>
                    <AdminReportsPage />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                  </Suspense>
                </div>
              </div>
            </BrowserRouter>
          </RoadmapCreationDraftProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
