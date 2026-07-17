import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ClerkProvider } from '@clerk/nextjs';
import { AgentProvider } from '@/contexts/AgentContext';
import { KingdomThemeProvider } from '@/components/kingdom-theme-provider';

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://mini.blxckchat.jexxx.us"),
  title: "Mini-BLXCKCHAT",
  description: "JEXXXUS Standalone Chat Widget",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider
      publishableKey={process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
    >
      <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
        <head>
        {process.env.NEXT_PUBLIC_GTAG_ID && (
          <script
            dangerouslySetInnerHTML={{
              __html: `(function() {
                var el = document.createElement("script");
                el.async = true;
                el.src = "https://www.googletagmanager.com/gtag/js?id=" + "${process.env.NEXT_PUBLIC_GTAG_ID}";
                document.head.appendChild(el);
                window.dataLayer = window.dataLayer || [];
                window.gtag = window.gtag || function(){dataLayer.push(arguments);}
                gtag('js', new Date());
                gtag('config', "${process.env.NEXT_PUBLIC_GTAG_ID}");
              })();`
            }}
          />
        )}

          <script
            dangerouslySetInnerHTML={{
              __html: `(function(){try{var m=document.cookie.match(/(?:^|; )jexxxus-theme=([^;]*)/);var t=m?decodeURIComponent(m[1]):'system';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.remove('light','dark');document.documentElement.classList.add(d?'dark':'light');document.documentElement.style.colorScheme=d?'dark':'light';if(location.pathname==='/embed')document.documentElement.classList.add('mini-embed');}catch(e){}})();`,
            }}
          />
          {process.env.NEXT_PUBLIC_CLARITY_ID && (
            <script
              dangerouslySetInnerHTML={{
                __html: `(function(c,l,a,r,i,t,y){
            c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
            t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i+"?ref=bwt";
            y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
        })(window, document, "clarity", "script", "${process.env.NEXT_PUBLIC_CLARITY_ID}");`,
              }}
            />
          )}
        </head>
        <body className="min-h-full flex flex-col bg-background text-foreground">
          <KingdomThemeProvider>
            <AgentProvider>
              {children}
            </AgentProvider>
          </KingdomThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
