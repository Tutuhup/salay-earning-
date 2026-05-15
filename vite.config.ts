import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

/** 双击 file:// 打开时，crossorigin 会导致外链 CSS/JS 加载失败 */
function stripCrossorigin(): Plugin {
  return {
    name: "strip-crossorigin-for-file-protocol",
    apply: "build",
    transformIndexHtml(html) {
      return html.replace(/\s+crossorigin(="[^"]*")?/g, "");
    },
  };
}

export default defineConfig({
  plugins: [viteSingleFile(), stripCrossorigin()],
  base: "./",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
  },
});
