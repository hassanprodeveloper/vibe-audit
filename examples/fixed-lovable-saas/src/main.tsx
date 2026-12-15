// Fixed counterpart of examples/vulnerable-lovable-saas. Example app, not production-reviewed.
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import Pricing from "@/pages/Pricing";
import Premium from "@/pages/Premium";
import CheckoutSuccess from "@/pages/CheckoutSuccess";
import Admin from "@/pages/Admin";

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<Pricing />} />
      <Route path="/premium" element={<Premium />} />
      <Route path="/checkout/success" element={<CheckoutSuccess />} />
      <Route path="/admin" element={<Admin />} />
    </Routes>
  </BrowserRouter>,
);
