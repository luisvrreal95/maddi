import { useEffect, Suspense, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/useAuth";
import { MapboxTokenProvider } from "@/contexts/MapboxTokenContext";
import LoadingState from "@/components/ui/LoadingState";
import OnboardingModal from "@/components/OnboardingModal";
import NotFound from "@/pages/NotFound";
import { reportLovableError } from "@/lib/lovable-error-reporting";
import appCss from "../styles.css?url";

const TITLE = "Maddi — Marketplace de espectaculares en Mexicali y Tijuana";
const DESCRIPTION =
  "Encuentra, compara y reserva espectaculares en Mexicali y Tijuana con datos reales de tráfico. Maddi conecta anunciantes con propietarios de espacios publicitarios.";
const SHORT_DESCRIPTION =
  "Encuentra, compara y reserva espectaculares en Mexicali y Tijuana con datos reales de tráfico.";

// Toda la app es clara salvo el inicio y el panel de administración.
const isDarkPath = (pathname: string) => pathname === "/" || pathname.startsWith("/admin");

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1.0" },
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { name: "author", content: "Maddi" },
      { name: "theme-color", content: "#050B08" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: SHORT_DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@MaddiMX" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: SHORT_DESCRIPTION },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFound,
  errorComponent: RootError,
});

function RootShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // La clase va en <body> para que diálogos y menús (que se montan fuera del árbol) también sean claros.
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className={isDarkPath(pathname) ? "theme-dark" : "theme-light"} suppressHydrationWarning>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

const ThemeByRoute = () => {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => {
    const dark = isDarkPath(pathname);
    document.body.classList.toggle("theme-light", !dark);
    document.body.classList.toggle("theme-dark", dark);
  }, [pathname]);
  return null;
};

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <MapboxTokenProvider>
            <Sonner />
            <ThemeByRoute />
            <OnboardingModal />
            <Suspense fallback={<LoadingState fullScreen />}>
              <Outlet />
            </Suspense>
          </MapboxTokenProvider>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

function RootError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  useEffect(() => {
    console.error(error);
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 text-foreground">
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-bold">This page didn't load</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Algo salió mal al cargar esta página. Inténtalo de nuevo.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            Try again
          </button>
          <Link
            to="/"
            className="rounded-xl border border-border px-5 py-2.5 text-sm font-semibold text-foreground"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
