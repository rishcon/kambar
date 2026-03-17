import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import App from "./App";
import "./index.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 1000 * 30,
    },
  },
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={queryClient}>
    <App />
    <Toaster
      theme="dark"
      position="top-right"
      richColors
      expand
      closeButton
      toastOptions={{
        duration: 2800,
        classNames: {
          toast: "kambar-toast",
          title: "kambar-toast__title",
          description: "kambar-toast__description",
          icon: "kambar-toast__icon",
          success: "kambar-toast--success",
          error: "kambar-toast--error",
          info: "kambar-toast--info",
          warning: "kambar-toast--warning",
          closeButton: "kambar-toast__close",
          actionButton: "kambar-toast__action",
          cancelButton: "kambar-toast__cancel",
        },
      }}
    />
  </QueryClientProvider>
);
