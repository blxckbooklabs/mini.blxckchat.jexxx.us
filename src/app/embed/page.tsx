import { EnhancedChatbotWidget } from '@/components/ai/EnhancedChatbotWidget';
import { MiniEmbedShell } from '@/components/MiniEmbedShell';
import { EmbedModeProvider } from '@/contexts/EmbedModeContext';

export const metadata = {
  title: 'BLXCKCHAT Mini Embed',
  robots: { index: false, follow: false },
};

export default function EmbedPage() {
  return (
    <EmbedModeProvider>
      <MiniEmbedShell>
        <EnhancedChatbotWidget />
      </MiniEmbedShell>
    </EmbedModeProvider>
  );
}