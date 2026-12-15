import { AIAssistantWidget } from '../components/AIAssistantWidget';
import { DashboardLayout } from '../layouts/DashboardLayout';

export function AssistantPage() {
  return (
    <DashboardLayout
      breadcrumb="AI Tutor"
      hideTutorAction
      fullHeightContent
      disableTutorWidget
    >
      <AIAssistantWidget presentation="workspace" />
    </DashboardLayout>
  );
}
