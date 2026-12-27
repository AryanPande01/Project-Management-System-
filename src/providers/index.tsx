"use client";

import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

/**
 * App-wide client providers: React Query (data fetching + caching + polling),
 * next-themes (dark/light/system), Radix tooltips, and the sonner Toaster.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Longer stale window + a generous cache so navigating BACK to a
            // page you've already opened renders instantly from cache instead of
            // refetching and flashing a skeleton every time.
            staleTime: 60_000,
            gcTime: 5 * 60_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
        <Toaster
          position="bottom-right"
          toastOptions={{ className: "text-sm" }}
          closeButton
          richColors
        />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
