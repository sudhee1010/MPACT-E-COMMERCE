import axios from "axios";

const getStoredToken = () => {
  if (typeof window === "undefined") return null;
  // Prefer sessionStorage (short-lived per tab for iOS Safari cross-site fallback);
  // HTTP-only cookie is sent automatically via withCredentials: true.
  return sessionStorage.getItem("authToken") || null;
};

// const isLocalDev =
//   import.meta.env.DEV &&
//   typeof window !== "undefined" &&
//   (window.location.hostname === "localhost" ||
//     window.location.hostname === "127.0.0.1");

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL ||
    // (isLocalDev
    //   ? "http://localhost:5000"
    //   : "https://mpact-e-commerce-2-elbb.onrender.com"),
    "https://mpact-e-commerce-2-elbb.onrender.com",
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = getStoredToken();

  if (token) {
    config.headers = {
      ...(config.headers || {}),
      Authorization: `Bearer ${token}`,
    };
  }

  return config;
});

export default api;
