import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SettingsProvider } from './context/SettingsContext';
import AppLayout from './components/Layout/AppLayout';
import LoginPage from './components/Auth/LoginPage';
import Dashboard from './components/Dashboard/Dashboard';
import CustomersPage from './components/Customers/CustomersPage';
import CustomerDetail from './components/Customers/CustomerDetail';
import VehiclesPage from './components/Vehicles/VehiclesPage';
import DriversPage from './components/Drivers/DriversPage';
import DeliveriesPage from './components/Deliveries/DeliveriesPage';
import DeliveryDetail from './components/Deliveries/DeliveryDetail';
import NewDelivery from './components/Deliveries/NewDelivery';
import PaymentsPage from './components/Payments/PaymentsPage';
import ReportsPage from './components/Reports/ReportsPage';
import SettingsPage from './components/Settings/SettingsPage';

function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <SettingsProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<PrivateRoute><AppLayout /></PrivateRoute>}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard"           element={<Dashboard />} />
              <Route path="customers"           element={<CustomersPage />} />
              <Route path="customers/:id"       element={<CustomerDetail />} />
              <Route path="vehicles"            element={<VehiclesPage />} />
              <Route path="drivers"             element={<DriversPage />} />
              <Route path="deliveries"          element={<DeliveriesPage />} />
              <Route path="deliveries/new"      element={<NewDelivery />} />
              <Route path="deliveries/:id"      element={<DeliveryDetail />} />
              <Route path="payments"            element={<PaymentsPage />} />
              <Route path="reports"             element={<ReportsPage />} />
              <Route path="settings"            element={<SettingsPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </SettingsProvider>
    </AuthProvider>
  );
}
