import { QueryClient } from "@tanstack/react-query";

// The app's one TanStack Query client (main.jsx provides it). A module of its own so that code outside React can look
// at the cache too: the novel page's route asks for the novel early only when the cache doesn't have it (routes.jsx).
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Don't refetch on window focus by default
      refetchOnWindowFocus: false,
      // Don't refetch on reconnect by default
      refetchOnReconnect: false,
      // Retry once on failure
      retry: 1,
      // Keep data in cache for 5 minutes even when unused
      staleTime: 1000 * 60 * 5,
    },
  },
});
