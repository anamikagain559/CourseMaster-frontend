import { Navigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { getToken, clearToken } from "../utils/auth";
import { getMe } from "../services/auth.api";

export default function ProtectedRoute({ children }) {
  const token = getToken();
  const [verifiedToken, setVerifiedToken] = useState(null);
  const [isValid, setIsValid] = useState(false);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    getMe()
      .then(() => {
        if (!cancelled) {
          setIsValid(true);
          setVerifiedToken(token);
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearToken();
          setIsValid(false);
          setVerifiedToken(token);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (verifiedToken !== token) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <span className="loading loading-spinner loading-lg"></span>
      </div>
    );
  }

  if (!isValid) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
