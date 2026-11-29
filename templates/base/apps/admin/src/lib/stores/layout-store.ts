import { create } from "zustand";
import type { AdminLayoutMode } from "@/components/LayoutMode";

const STORAGE_KEY = "starter.admin.layoutMode";
const MODES: AdminLayoutMode[] = ["nested", "double", "header-mega-menu"];

const readStoredMode = (): AdminLayoutMode => {
  if (typeof window === "undefined") return "nested";
  const value = window.localStorage.getItem(STORAGE_KEY);
  return MODES.includes(value as AdminLayoutMode)
    ? (value as AdminLayoutMode)
    : "nested";
};

type LayoutStore = {
  mode: AdminLayoutMode;
  setMode: (mode: AdminLayoutMode) => void;
};

/** 导航布局模式是纯客户端 UI 状态，放 Zustand 并持久化。 */
export const useLayoutStore = create<LayoutStore>((set) => ({
  mode: readStoredMode(),
  setMode: (mode) => {
    set({ mode });
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, mode);
    }
  },
}));
