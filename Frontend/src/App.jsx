import AppRoutes from "./routes/AppRoutes";
import PageTitle from "./components/PageTitle";
import CapacitorBackButton from "./components/CapacitorBackButton";
import { useLocation } from "react-router-dom";

function App() {
  const { pathname } = useLocation();
  const isCustomerRoute =
    /^\/(home|category\/|product\/|cart|checkout|payment-success\/|orders|profile|addresses|settings|help|notifications|logout|track-order\/|my-service-bookings|shop\/|privacy-policy)/.test(pathname);

  return (
    <div className={isCustomerRoute ? "customer-side" : ""}>
      <CapacitorBackButton />
      <PageTitle />
      <AppRoutes />
    </div>
  );
}

export default App;