'use client';

import { QueryClient, QueryClientProvider, QueryCache, MutationCache } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';

export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            refetchOnWindowFocus: false,
            retry: 1, // Retry failed requests once before showing error
          },
        },
        queryCache: new QueryCache({
          onError: (error, query) => {
            // Only show toast if the component didn't handle it
            if (query?.meta?.errorMessage) {
               toast.error(query.meta.errorMessage as string);
            } else if (!query?.meta?.hideGlobalError) {
               toast.error(`Data loading failed: ${error.message}`);
            }
          },
        }),
        mutationCache: new MutationCache({
          onError: (error) => {
            toast.error(`Action failed: ${error.message}`);
          },
        }),
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}
