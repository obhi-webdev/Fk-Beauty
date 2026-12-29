import { useContext } from "react";
import { AuthContext } from "../context/authStore";

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("AuthProvider is required");
  }

  return context;
}
