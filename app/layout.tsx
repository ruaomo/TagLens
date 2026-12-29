import type { Metadata } from "next";
import "./globals.css";
import "./mobile.css";
import "./selection.css";
import "./upgrade.css";

export const metadata: Metadata = {
  title: "TagLens · 图片与文字转 Tag",
  description: "上传动漫图片或输入中英文描述，分步识别角色、穿搭、动作与场景。查询 Danbooru 标签，编辑并复制单行提示词。",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
