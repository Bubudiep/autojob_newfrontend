import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { BrowserRouter } from "react-router";

import { ApiError } from "@/api";
import { WorkspaceProvider } from "@/apps/WorkspaceProvider";
import { AuthProvider, useAuth } from "@/auth/AuthProvider";
import { SocketProvider } from "@/socket";

import { AppRoutes } from "./routes";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Lỗi 4xx (quyền, không tồn tại) không cần thử lại
      retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
      refetchOnWindowFocus: false,
      staleTime: 15_000,
    },
  },
});

/** Socket chỉ mở khi đã đăng nhập vào 1 công ty (cần company key). */
function Realtime({ children }: { children: ReactNode }) {
  const { me } = useAuth();
  return <SocketProvider enabled={!!me?.company}>{children}</SocketProvider>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <WorkspaceProvider>
            <Realtime>
              <AppRoutes />
            </Realtime>
          </WorkspaceProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
