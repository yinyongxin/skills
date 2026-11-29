import "@mantine/core/styles.css";
import { createTheme, MantineProvider } from "@mantine/core";
import { QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { routeTree } from "./routeTree.gen";
import "./index.css";
import "./lib/api-client";
import { queryClient } from "./query/client";

// Mantine 9 默认 cursorType=default，交互元素不会显示小手；官方配置项改成 pointer
const theme = createTheme({ cursorType: "pointer" });

// 迁移：旧版本把 token 放 localStorage；改用 httpOnly Cookie 后清掉，避免残留凭证
for (const key of [
  "starter.admin.token",
  "starter.admin.refresh",
  "starter.admin.email",
]) {
  window.localStorage.removeItem(key);
}

const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <MantineProvider theme={theme}>
        <RouterProvider router={router} />
      </MantineProvider>
    </QueryClientProvider>
  </StrictMode>,
);
