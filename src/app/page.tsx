import { EnhancedChatbotWidget } from '@/components/ai/EnhancedChatbotWidget';

export default function Home() {
  return (
    <main className="min-h-screen bg-transparent relative">
      {/* Blank page as requested, only the widget */}
      <EnhancedChatbotWidget />
    </main>
  );
}
