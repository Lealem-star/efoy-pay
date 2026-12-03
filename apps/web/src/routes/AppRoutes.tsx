import { Navigate, Route, Routes } from "react-router";
import { RootLayout } from "../layouts/RootLayout";
import { LandingPage } from "../pages/LandingPage";

export function AppRoutes() {
  return (
    <RootLayout>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </RootLayout>
  );
}
