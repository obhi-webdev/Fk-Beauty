import {
  useEffect,
  useState,
} from "react";

import api from "../services/api";

import { AuthContext } from "./authStore";

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState("");

  useEffect(() => {
    let active = true;

    api.get("/admin/auth/me")
      .then(({ data }) => {
        if (active) {
          setAdmin(data.admin);
          setSessionError("");
        }
      })
      .catch(error => {
        if (!active) return;

        setAdmin(null);

        if (error.response?.status !== 401) {
          setSessionError(
            "Unable to verify your session. Please try again."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function login(email, password) {
    const { data } = await api.post(
      "/admin/auth/login",
      { email, password }
    );

    setAdmin(data.admin);
    setSessionError("");

    return data.admin;
  }

  async function updateProfile(profile) {

    const { data } = await api.patch(
      "/admin/auth/profile",
      profile
    );

    setAdmin(data.admin);
    setSessionError("");

    return data.admin;

  }

  async function changePassword(credentials) {

    const { data } = await api.patch(
      "/admin/auth/password",
      credentials
    );

    setSessionError("");

    return data;

  }

  async function revokeSessions(currentPassword) {

    const { data } = await api.post(
      "/admin/auth/revoke-sessions",
      { currentPassword }
    );

    setAdmin(null);
    setSessionError("");

    return data;

  }

  async function logout() {
    try {
      await api.post("/admin/auth/logout");
      setAdmin(null);
    } catch (error) {
      if (error.response?.status === 401) {
        setAdmin(null);
        return;
      }

      throw error;
    }
  }

  return (
    <AuthContext.Provider
      value={{
        admin,
        loading,
        sessionError,
        login,
        logout,
        updateProfile,
        changePassword,
        revokeSessions,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
