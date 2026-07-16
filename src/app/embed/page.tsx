import { EnhancedChatbotWidget } from '@/components/ai/EnhancedChatbotWidget';
import { MiniEmbedShell } from '@/components/MiniEmbedShell';

export const metadata = {
  title: 'BLXCKCHAT Mini Embed',
  robots: { index: false, follow: false },
};

export default function EmbedPage() {
  return (
    <MiniEmbedShell>
      <EnhancedChatbotWidget />
    </MiniEmbedShell>
  );
}