import React, { useEffect, useState } from "react";
import { Gift } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";

const FuelEarnShareFloat = () => {
  const [hovered, setHovered] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [label, setLabel] = useState("Fuel • Share • Earn");
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    const loadConfig = async () => {
      try {
        const { data } = await api.get("/api/fuel-earn-share");
        if (!cancelled && data) {
          setEnabled(data.floatingButtonEnabled !== false);
          if (data.floatingButtonText) {
            setLabel(data.floatingButtonText);
          } else if (data.pageTitle) {
            setLabel(data.pageTitle);
          }
        }
      } catch {
        // Keep default floating button on network error
      }
    };
    loadConfig();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!enabled) return null;

  return (
    <div
      onClick={() => navigate("/fuel-earn-share")}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: "fixed",
        bottom: "25px",
        left: "20px",
        zIndex: 999,
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
      }}
    >
      {/* Icon Button (Always Visible) */}
      <div
        style={{
          width: "55px",
          height: "55px",
          borderRadius: "50%",
          background: "linear-gradient(135deg, #facc15, #eab308)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 0 15px rgba(250, 204, 21, 0.8)",
          animation: "pulse 2s infinite",
          flexShrink: 0,
          zIndex: 2,
        }}
      >
        <Gift size={24} color="black" />
      </div>

      {/* Expanding Text (Opens to Right) */}
      <div
        style={{
          backgroundColor: "#facc15",
          color: "black",
          fontWeight: "bold",
          borderRadius: "0 25px 25px 0",
          whiteSpace: "nowrap",
          overflow: "hidden",
          height: "53px",
          display: "flex",
          alignItems: "center",
          marginLeft: "-20px", // slight overlap behind circle
          paddingLeft: hovered ? "20px" : "0px",
          paddingRight: hovered ? "18px" : "0px",
          maxWidth: hovered ? "240px" : "0px",
          opacity: hovered ? 1 : 0,
          transition: "all 0.35s ease",
          fontFamily: "'Bebas Neue', cursive",
          letterSpacing: "1px",
        }}
      >
        {label}
      </div>

      {/* Pulse Animation */}
      <style>
        {`
          @keyframes pulse {
            0% { box-shadow: 0 0 0 0 rgba(250, 204, 21, 0.7); }
            70% { box-shadow: 0 0 0 15px rgba(250, 204, 21, 0); }
            100% { box-shadow: 0 0 0 0 rgba(250, 204, 21, 0); }
          }
        `}
      </style>
    </div>
  );
};

export default FuelEarnShareFloat;
