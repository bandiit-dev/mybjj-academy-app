"use client";

import { ToastContainer } from "react-toastify/unstyled";

export function PortalToasts() {
  return (
    <ToastContainer
      aria-label="Notificações do portal"
      position="top-right"
      autoClose={4500}
      limit={3}
    />
  );
}
