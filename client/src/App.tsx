import { BrowserRouter } from "react-router";
import { AuthProvider } from "./context/AuthContext";
import { LanguageProvider } from "./i18n/LanguageProvider";
import { AppRoutes } from "./routes/AppRoutes";

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <LanguageProvider>
          <AppRoutes />
        </LanguageProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
