import { EnhancedChatbotWidget } from '@/components/ai/EnhancedChatbotWidget';
import { UserButton } from '@clerk/nextjs';
import { CrtOverlay } from '@/components/crt-overlay';
import { ShootingStars } from '@/components/decorations/shooting-stars';
import { StarBackground } from '@/components/decorations/star-background';
import { ThemeToggle } from '@/components/theme-toggle';

export default function Home() {
  return (
    <main className="min-h-screen bg-transparent relative overflow-hidden">
      <div className="vhs-rainbow-strip fixed top-0 z-50" />
      <CrtOverlay />
      
      <div className="absolute inset-0 bg-white dark:bg-[#0a0a0a] transition-colors duration-300 z-[-2]">
        <div className="opacity-0 dark:opacity-100 transition-opacity duration-300 absolute inset-0">
          <StarBackground />
          <ShootingStars />
        </div>
      </div>

      <div className="fixed top-6 right-6 z-50 flex items-center space-x-4">
        <ThemeToggle />
        <UserButton />
      </div>

      {/* Blank page as requested, only the widget */}
      <EnhancedChatbotWidget />
    </main>
  );
}
