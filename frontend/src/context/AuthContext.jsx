import { createContext, useContext, useEffect, useState } from "react";
import api from "../api/axios";
import toast from "react-hot-toast";

const AuthContext = createContext();

const setSessionToken = (token) => {
  if (typeof window === "undefined") return;
  // Never store long-lived auth tokens in localStorage
  localStorage.removeItem("authToken");
  if (token) {
    sessionStorage.setItem("authToken", token);
  } else {
    sessionStorage.removeItem("authToken");
  }
};

const clearSessionToken = () => {
  if (typeof window === "undefined") return;
  localStorage.removeItem("authToken");
  sessionStorage.removeItem("authToken");
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = async () => {
    try {
      const res = await api.get("/api/auth/profile");
      const fetchedUser = res.data?.user || res.data;
      setUser(fetchedUser || null);
      return fetchedUser || null;
    } catch (error) {
      if (error.response?.status !== 401 && error.response?.status !== 403) {
        console.log("Profile fetch error:", error);
      }
      clearSessionToken();
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Migrate away from any legacy localStorage token
    if (typeof window !== "undefined") {
      const legacy = localStorage.getItem("authToken");
      if (legacy && !sessionStorage.getItem("authToken")) {
        sessionStorage.setItem("authToken", legacy);
      }
      localStorage.removeItem("authToken");
    }
    refreshProfile();
  }, []);

  const login = (userData, token) => {
    setUser(userData);
    if (token) {
      setSessionToken(token);
    }
  };

  const logout = async () => {
    try {
      await api.post("/api/auth/logout");
    } catch (error) {
      console.log("Logout error", error);
    } finally {
      clearSessionToken();
      setUser(null);
      toast.success("Logged out successfully");
      window.location.href = "/";
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, setUser, loading, login, logout, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
