import { BrowserRouter, Route, Routes } from "react-router-dom";
import { CartProvider } from "./context/CartContext.jsx";
import Layout from "./components/Layout.jsx";
import PageMeta from "./components/PageMeta.jsx";
import FafdaClub from "./FafdaClub.jsx";
import MenuPage from "./pages/MenuPage.jsx";
import StoryPage from "./pages/StoryPage.jsx";
import VisitPage from "./pages/VisitPage.jsx";
import CartPage from "./pages/CartPage.jsx";
import CheckoutPage from "./pages/CheckoutPage.jsx";
import OrderConfirmationPage from "./pages/OrderConfirmationPage.jsx";
import AdminPage from "./pages/AdminPage.jsx";
import CounterPage from "./pages/CounterPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";

export default function App() {
  return (
    <CartProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route
              path="/"
              element={
                <>
                  <PageMeta
                    title=""
                    description="The Fafda Club serves the complete Gujarati fafda plate: crisp besan fafda, warm jalebi, kadhi chutney, papaya sambharo, and fried marcha."
                  />
                  <FafdaClub />
                </>
              }
            />
            <Route
              path="/menu"
              element={
                <>
                  <PageMeta
                    title="Menu & Rate Board"
                    description="Build your fafda plate by weight or add jalebi, kadhi chutney, papaya sambharo, fried marcha, and masala chai from the rate board."
                  />
                  <MenuPage />
                </>
              }
            />
            <Route
              path="/story"
              element={
                <>
                  <PageMeta
                    title="Our Story"
                    description="Learn about the complete Gujarati fafda plate and the Sunday morning and Dussehra custom."
                  />
                  <StoryPage />
                </>
              }
            />
            <Route
              path="/visit"
              element={
                <>
                  <PageMeta
                    title="Visit Us"
                    description="Counter pickup details, hours, map area, and contact form for The Fafda Club."
                  />
                  <VisitPage />
                </>
              }
            />
            <Route
              path="/cart"
              element={
                <>
                  <PageMeta
                    title="Your Cart"
                    description="Review your selected fafda plate and items before pickup checkout."
                    noIndex
                  />
                  <CartPage />
                </>
              }
            />
            <Route
              path="/checkout"
              element={
                <>
                  <PageMeta
                    title="Pickup Checkout"
                    description="Choose a morning pickup slot (IST) and pay cash or UPI at the counter."
                    noIndex
                  />
                  <CheckoutPage />
                </>
              }
            />
            <Route
              path="/order/:orderNumber"
              element={
                <>
                  <PageMeta
                    title="Order Confirmation"
                    description="Your pickup order confirmation slip from The Fafda Club."
                    noIndex
                  />
                  <OrderConfirmationPage />
                </>
              }
            />
            <Route
              path="/admin"
              element={
                <>
                  <PageMeta
                    title="Owner Dashboard"
                    description="Owner dashboard for The Fafda Club."
                    noIndex
                  />
                  <AdminPage />
                </>
              }
            />
            <Route
              path="/admin/counter"
              element={
                <>
                  <PageMeta
                    title="Counter Screen"
                    description="Counter order confirmation, payment tracking, and 80 mm thermal receipt printing."
                    noIndex
                  />
                  <CounterPage />
                </>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </CartProvider>
  );
}
