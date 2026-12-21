import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import FormsPage from "./FormsPage.jsx";
import "./styles.css";

const isFormsRoute =
  typeof window !== "undefined" && /^\/forms\/?$/i.test(window.location.pathname);

createRoot(document.getElementById("root")).render(
  <React.StrictMode>{isFormsRoute ? <FormsPage /> : <App />}</React.StrictMode>,
);
