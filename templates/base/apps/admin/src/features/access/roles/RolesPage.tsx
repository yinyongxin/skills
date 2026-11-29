import { PageShell } from "@/components/PageShell";
import { RolesContent } from "./RolesContent";

/** 角色管理：页面壳 + 可复用内容 */
export const RolesPage = () => (
  <PageShell title="角色管理" description="管理部署角色与权限点">
    <RolesContent />
  </PageShell>
);
