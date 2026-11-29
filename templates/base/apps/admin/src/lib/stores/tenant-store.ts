import { create } from "zustand";

const STORAGE_KEY = "starter.admin.tenantId";

const readStoredTenantId = (): string | null => {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(STORAGE_KEY);
};

type TenantStore = {
  tenantId: string | null;
  setTenantId: (id: string | null) => void;
};

/**
 * 当前选中的租户是客户端状态，放 Zustand；租户列表本身是服务端状态，放 Query。
 *
 * 沿用旧 localStorage key，已有用户的选择不会丢。
 */
export const useTenantStore = create<TenantStore>((set) => ({
  tenantId: readStoredTenantId(),
  setTenantId: (tenantId) => {
    set({ tenantId });
    if (typeof window === "undefined") return;
    if (tenantId) window.localStorage.setItem(STORAGE_KEY, tenantId);
    else window.localStorage.removeItem(STORAGE_KEY);
  },
}));
