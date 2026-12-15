import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { RoadmapCreationDraftProvider } from './context/RoadmapCreationDraftContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProtectedRoute } from './routes/ProtectedRoute';

import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { SignupPage } from './pages/SignupPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';

import { StudentDashboardPage } from './pages/StudentDashboardPage';
import { CreateRoadmapHubPage } from './pages/CreateRoadmapHubPage';
import { RoadmapTemplateLibraryPage } from './pages/RoadmapTemplateLibraryPage';
import { CreateSkillRoadmapPage } from './pages/CreateSkillRoadmapPage';
import { CreateSyllabusRoadmapPage } from './pages/CreateSyllabusRoadmapPage';
import { RoadmapViewPage } from './pages/RoadmapViewPage';
import { TopicLearningPage } from './pages/TopicLearningPage';
import { TopicAssessmentPage } from './pages/TopicAssessmentPage';
import { AssistantPage } from './pages/AssistantPage';
import { ProfilePage } from './pages/ProfilePage';

import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminTemplatesPage } from './pages/admin/AdminTemplatesPage';
import { AdminResourcesPage } from './pages/admin/AdminResourcesPage';
import { AdminTopicsPage } from './pages/admin/AdminTopicsPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <RoadmapCreationDraftProvider>
            <BrowserRouter>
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
            </BrowserRouter>
          </RoadmapCreationDraftProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
