import { BookOpen } from 'lucide-react';
import { PageScaffold } from '../components/PageScaffold';

export default function About() {
  return (
    <PageScaffold
      title="About AURELLE"
      eyebrow="System Architecture"
      description="AURELLE — AI Fashion Intelligence: Personalized Fashion Recommendation System with Domain-Restricted AI Chatbot, Role-Based Admin Panel, and Real-Time WebSocket Customer Support."
      icon={BookOpen}
      backendEndpoint="/api/system/overview"
      plannedFeatures={[
        'Role-based JWT authentication with bcrypt password hashing (User & Admin)',
        'Real-time WebSocket customer support with presence, typing indicators & read receipts',
        'Domain-restricted AI Style Assistant grounded in SQLite catalog & preferences',
      ]}
    />
  );
}
