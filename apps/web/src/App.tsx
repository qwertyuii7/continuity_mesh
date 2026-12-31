import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { LoadingSkeleton } from "./components/ui/Feedback";
import { AgentsPage } from "./features/agents/AgentsPage";
import { ApprovalDetailPage } from "./features/approvals/ApprovalDetailPage";
import { ApprovalsListPage } from "./features/approvals/ApprovalsListPage";
import { AuditPage } from "./features/audit/AuditPage";
import { LoginPage } from "./features/auth/LoginPage";
import { IncidentDetailPage } from "./features/incidents/IncidentDetailPage";
import { IncidentsListPage } from "./features/incidents/IncidentsListPage";
import { LandingPage } from "./features/landing/LandingPage";
import { OverviewPage } from "./features/overview/OverviewPage";
import { ServicesPage } from "./features/services/ServicesPage";
import { SettingsPage } from "./features/settings/SettingsPage";
import { apiRequest } from "./lib/api-client";
import type { AuthSessionResponse } from "./types/api";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 5000,
    },
  },
});

function AuthenticatedRoutes() {
  const { data: session, isLoading, error } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: () => apiRequest<AuthSessionResponse>("/auth/me"),
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-2xl p-8">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (error || !session) {
    return <Navigate to="/login" replace />;
  }

  return (
    <Routes>
      <Route path="/overview" element={<OverviewPage session={session} />} />
      <Route path="/incidents" element={<IncidentsListPage session={session} />} />
      <Route path="/incidents/:incidentId" element={<IncidentDetailPage session={session} />} />
      <Route path="/services" element={<ServicesPage session={session} />} />
      <Route path="/agents" element={<AgentsPage session={session} />} />
      <Route path="/approvals" element={<ApprovalsListPage session={session} />} />
      <Route path="/approvals/:planId" element={<ApprovalDetailPage session={session} />} />
      <Route path="/audit" element={<AuditPage session={session} />} />
      <Route path="/settings" element={<SettingsPage session={session} />} />
      <Route path="*" element={<Navigate to="/overview" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/*" element={<AuthenticatedRoutes />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
