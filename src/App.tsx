import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { AppLayout } from "@/components/AppLayout";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import Dashboard from "./pages/Dashboard";
import AnalysesPage from "./pages/AnalysesPage";
import NewAnalysisPage from "./pages/NewAnalysisPage";
import AnalysisDetailPage from "./pages/AnalysisDetailPage";
import MaterialsPage from "./pages/MaterialsPage";
import StandardTracesPage from "./pages/StandardTracesPage";
import TraceProductPage from "./pages/TraceProductPage";
import TraceEditorPage from "./pages/TraceEditorPage";
import ProductionPage from "./pages/ProductionPage";
import ProductionLajePage from "./pages/ProductionLajePage";
import PistaMetricsPage from "./pages/PistaMetricsPage";
import RupturesPage from "./pages/RupturesPage";
import RuptureDetailPage from "./pages/RuptureDetailPage";
import ReportsPage from "./pages/ReportsPage";
import SettingsPage from "./pages/SettingsPage";
import QualityReportPage from "./pages/QualityReportPage";
import CostReportPage from "./pages/CostReportPage";
import MonthlyReportPage from "./pages/MonthlyReportPage";
import AnnualReportPage from "./pages/AnnualReportPage";
import GranulometriaPage from "./pages/GranulometriaPage";
import UnauthorizedPage from "./pages/UnauthorizedPage";
import LoginPage from "./pages/LoginPage";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={
              <ProtectedRoute allowedRoles={["ADMIN", "PRODUCAO", "VENDAS", "GERENTE", "LABORATORIO"]}>
                <Dashboard />
              </ProtectedRoute>
            } />
            <Route path="/analyses" element={
              <ProtectedRoute allowedRoles={["ADMIN", "VENDAS", "GERENTE", "LABORATORIO"]}>
                <AnalysesPage categoria="bloco_paver" />
              </ProtectedRoute>
            } />
            <Route path="/analyses-laje" element={
              <ProtectedRoute allowedRoles={["ADMIN", "VENDAS", "GERENTE", "LABORATORIO"]}>
                <AnalysesPage categoria="laje" />
              </ProtectedRoute>
            } />
            <Route path="/analyses-laje/new" element={
              <ProtectedRoute allowedRoles={["ADMIN", "LABORATORIO"]}>
                <NewAnalysisPage />
              </ProtectedRoute>
            } />
            <Route path="/analyses/new" element={
              <ProtectedRoute allowedRoles={["ADMIN", "LABORATORIO"]}>
                <NewAnalysisPage />
              </ProtectedRoute>
            } />
            <Route path="/analyses-laje/:codigo" element={
              <ProtectedRoute allowedRoles={["ADMIN", "VENDAS", "GERENTE", "LABORATORIO"]}>
                <AnalysisDetailPage />
              </ProtectedRoute>
            } />
            <Route path="/analyses/:codigo" element={
              <ProtectedRoute allowedRoles={["ADMIN", "VENDAS", "GERENTE", "LABORATORIO"]}>
                <AnalysisDetailPage />
              </ProtectedRoute>
            } />
            <Route path="/materials" element={
              <ProtectedRoute allowedRoles={["ADMIN", "LABORATORIO"]}>
                <MaterialsPage />
              </ProtectedRoute>
            } />
            <Route path="/standard-traces" element={
              <ProtectedRoute allowedRoles={["ADMIN", "LABORATORIO"]}>
                <StandardTracesPage />
              </ProtectedRoute>
            } />
            <Route path="/standard-traces/novo" element={
              <ProtectedRoute allowedRoles={["ADMIN", "LABORATORIO"]}>
                <TraceEditorPage />
              </ProtectedRoute>
            } />
            <Route path="/standard-traces/:productId" element={
              <ProtectedRoute allowedRoles={["ADMIN", "LABORATORIO"]}>
                <TraceProductPage />
              </ProtectedRoute>
            } />
            <Route path="/production" element={
              <ProtectedRoute allowedRoles={["ADMIN", "PRODUCAO", "VENDAS", "GERENTE"]}>
                <ProductionPage />
              </ProtectedRoute>
            } />
            <Route path="/production-laje" element={
              <ProtectedRoute allowedRoles={["ADMIN", "PRODUCAO", "VENDAS", "GERENTE"]}>
                <ProductionLajePage />
              </ProtectedRoute>
            } />
            <Route path="/pista-metrics" element={
              <ProtectedRoute allowedRoles={["ADMIN", "PRODUCAO", "VENDAS", "GERENTE"]}>
                <PistaMetricsPage />
              </ProtectedRoute>
            } />
            <Route path="/ruptures" element={
              <ProtectedRoute allowedRoles={["ADMIN", "PRODUCAO", "VENDAS", "GERENTE", "LABORATORIO"]}>
                <RupturesPage categoria="bloco_paver" />
              </ProtectedRoute>
            } />
            <Route path="/ruptures-laje" element={
              <ProtectedRoute allowedRoles={["ADMIN", "PRODUCAO", "VENDAS", "GERENTE", "LABORATORIO", "ROMPIMENTOS_LAJE"]}>
                <RupturesPage categoria="laje" />
              </ProtectedRoute>
            } />
            <Route path="/ruptures-laje/:scheduleId" element={
              <ProtectedRoute allowedRoles={["ADMIN", "LABORATORIO", "PRODUCAO", "VENDAS", "GERENTE", "ROMPIMENTOS_LAJE"]}>
                <RuptureDetailPage />
              </ProtectedRoute>
            } />
            <Route path="/ruptures/:scheduleId" element={
              <ProtectedRoute allowedRoles={["ADMIN", "LABORATORIO", "PRODUCAO", "VENDAS", "GERENTE"]}>
                <RuptureDetailPage />
              </ProtectedRoute>
            } />
            <Route path="/reports" element={
              <ProtectedRoute allowedRoles={["ADMIN", "VENDAS", "GERENTE", "LABORATORIO"]}>
                <ReportsPage />
              </ProtectedRoute>
            } />
            <Route path="/reports/batch/:batchId" element={
              <ProtectedRoute allowedRoles={["ADMIN", "VENDAS", "GERENTE", "LABORATORIO"]}>
                <QualityReportPage />
              </ProtectedRoute>
            } />
            <Route path="/reports/costs" element={
              <ProtectedRoute allowedRoles={["ADMIN", "VENDAS", "GERENTE", "LABORATORIO"]}>
                <CostReportPage />
              </ProtectedRoute>
            } />
            <Route path="/reports/monthly" element={
              <ProtectedRoute allowedRoles={["ADMIN", "GERENTE", "LABORATORIO"]}>
                <MonthlyReportPage />
              </ProtectedRoute>
            } />
            <Route path="/reports/annual" element={
              <ProtectedRoute allowedRoles={["ADMIN", "GERENTE", "LABORATORIO"]}>
                <AnnualReportPage />
              </ProtectedRoute>
            } />
            <Route path="/granulometria" element={
              <ProtectedRoute allowedRoles={["ADMIN", "LABORATORIO", "GERENTE"]}>
                <GranulometriaPage />
              </ProtectedRoute>
            } />
            <Route path="/settings" element={
              <ProtectedRoute allowedRoles={["ADMIN"]}>
                <SettingsPage />
              </ProtectedRoute>
            } />
            <Route path="/unauthorized" element={<UnauthorizedPage />} />
          </Route>
          <Route path="/login" element={<LoginPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
