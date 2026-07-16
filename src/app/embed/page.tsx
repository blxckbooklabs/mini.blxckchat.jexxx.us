import { EnhancedChatbotWidget } from '@/components/ai/EnhancedChatbotWidget';
import { MiniEmbedShell } from '@/components/MiniEmbedShell';

export const metadata = {
  title: 'BLXCKCHAT Mini Embed',
  robots: { index: false, follow: false },
};

/** Same widget as mini.blxckchat.jexxx.us — hosts iframe it in a transparent shell. */
export default function EmbedPage() {
  return (
    <MiniEmbedShell>
      <EnhancedChatbotWidget />
    </MiniEmbedShell>
  );
}