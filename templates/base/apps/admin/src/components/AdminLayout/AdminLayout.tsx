import { Outlet, useLocation } from "@tanstack/react-router";
import { useMediaQuery } from "@mantine/hooks";
import { AdminScrollArea } from "@/components/AdminScrollArea";
import { LayoutModeProvider } from "@/components/LayoutMode";
import { HeaderMegaMenu } from "@/components/header/HeaderMegaMenu";
import { DoubleNavbar } from "@/components/navbar/DoubleNavbar";
import { NavbarNested } from "@/components/navbar/NavbarNested";
import { MeProvider } from "@/lib/me";
import { useLayoutStore } from "@/stores/layout-store";

export const AdminLayout = () => {
  const location = useLocation();
  const mode = useLayoutStore((state) => state.mode);
  const setMode = useLayoutStore((state) => state.setMode);
  // 小屏强制顶栏 + Drawer，避免固定宽度侧栏挤占内容
  const isMobile = useMediaQuery("(max-width: 48em)") ?? false;

  // 登录页使用独立布局，不显示侧边栏/顶栏
  if (location.pathname === "/login") {
    return <Outlet />;
  }

  const isHeader = isMobile || mode === "header-mega-menu";

  return (
    <MeProvider>
      <LayoutModeProvider mode={mode} setMode={setMode}>
        {isHeader ? (
          <div style={{ height: "100vh", display: "flex", flexDirection: "column" }}>
            <HeaderMegaMenu />
            <AdminScrollArea style={{ flex: 1, minHeight: 0 }}>
              <div style={{ padding: "var(--mantine-spacing-md)" }}>
                <Outlet />
              </div>
            </AdminScrollArea>
          </div>
        ) : (
          <div style={{ display: "flex", height: "100vh" }}>
            <div style={{ flexShrink: 0 }}>
              <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
                <div style={{ flex: 1, minHeight: 0 }}>
                  {mode === "nested" ? <NavbarNested /> : <DoubleNavbar />}
                </div>
              </div>
            </div>

            <AdminScrollArea h="100%" style={{ flex: 1, minWidth: 0 }}>
              <div style={{ padding: "var(--mantine-spacing-md)" }}>
                <Outlet />
              </div>
            </AdminScrollArea>
          </div>
        )}
      </LayoutModeProvider>
    </MeProvider>
  );
};
