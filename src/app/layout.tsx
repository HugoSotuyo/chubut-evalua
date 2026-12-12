
import type {Metadata} from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster"
import { AuthProvider } from '@/context/auth-context';
import { UsersProvider } from '@/context/users-context';
import { SchoolsProvider } from '@/context/schools-context';
import { SearchProvider } from '@/context/search-context';
import { ExamsProvider } from '@/context/exams-context';
import { StudentsProvider } from '@/context/students-context';
import { ResultsProvider } from '@/context/results-context';
import { AuditLogProvider } from '@/context/audit-log-context';
import { SettingsProvider } from '@/context/settings-context';
import { ThemeProvider } from '@/context/theme-context';

export const metadata: Metadata = {
  title: 'Sistema Evaluador Educativo',
  description: 'Plataforma integral de evaluación y análisis de resultados educativos.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="dark" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(localStorage.getItem('app-theme')==='light'){document.documentElement.classList.remove('dark');}}catch(e){}})();`,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="font-body antialiased">
        <ThemeProvider>
          <AuthProvider>
            <AuditLogProvider>
              <UsersProvider>
                  <SchoolsProvider>
                      <SearchProvider>
                        <SettingsProvider>
                          <ExamsProvider>
                              <StudentsProvider>
                                  <ResultsProvider>
                                      {children}
                                      <Toaster />
                                  </ResultsProvider>
                              </StudentsProvider>
                          </ExamsProvider>
                        </SettingsProvider>
                      </SearchProvider>
                  </SchoolsProvider>
              </UsersProvider>
            </AuditLogProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
