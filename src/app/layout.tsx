import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Script from "next/script";
import { Providers } from "@/components/providers";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Algorithm.ai - Build AI Agents",
  description: "Build AI workforce agents via natural language interviews",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <Script
          id="suppress-supabase-error"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                // Suppress Supabase errors before anything loads
                const originalError = console.error;
                const originalLog = console.log;
                
                console.error = function(...args) {
                  const message = args[0];
                  if (typeof message === 'string' && 
                      (message.includes('Supabase environment variables') || 
                       message.includes('supabaseUrl is required') ||
                       message.includes('Supabase'))) {
                    return; // Suppress Supabase errors (optional for Phase 1)
                  }
                  originalError.apply(console, args);
                };
                
                // Catch uncaught errors
                window.addEventListener('error', function(event) {
                  if (event.message && 
                      (event.message.includes('supabaseUrl is required') || 
                       event.message.includes('Supabase') ||
                       event.message.includes('supabase'))) {
                    event.preventDefault();
                    event.stopPropagation();
                    return false;
                  }
                }, true);
                
                // Catch unhandled promise rejections
                window.addEventListener('unhandledrejection', function(event) {
                  if (event.reason && 
                      (event.reason.message?.includes('supabaseUrl') || 
                       event.reason.message?.includes('Supabase'))) {
                    event.preventDefault();
                    return false;
                  }
                });
              })();
            `,
          }}
        />
      </head>
      <body className={inter.className} suppressHydrationWarning>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}

