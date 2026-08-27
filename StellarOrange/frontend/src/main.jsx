import React from "react";
import ReactDOM from "react-dom/client";
import { Buffer } from "buffer";
import App from "./App";
import ErrorBoundary from "./components/ErrorBoundary";
import "./index.css";

// Полифилл node-глобалов для stellar-sdk/StellarWalletsKit в браузере.
window.Buffer = window.Buffer || Buffer;
window.global = window.global || window;

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
