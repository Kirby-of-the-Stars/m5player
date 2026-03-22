import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";
import { invoke } from "@tauri-apps/api/core";

// 页面加载完成后显示窗口并获取文件路径
invoke("show_window").then(() => {
  invoke<string | null>("get_cli_file_path").then((filePath) => {
    if (filePath) {
      // 触发自定义事件，让 App 组件处理
      window.dispatchEvent(new CustomEvent("open-cli-file", { detail: filePath }));
    }
  });
});

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);