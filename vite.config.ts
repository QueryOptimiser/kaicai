import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

// 只准载入本站自己的东西: 没有广告、没有追踪、没有外部字体。
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

function listFiles(dir: string, prefix = ''): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix + entry.name;
    if (entry.isDirectory()) out.push(...listFiles(join(dir, entry.name), rel + '/'));
    else out.push(rel);
  }
  return out.sort();
}

/** 成绩 (data/) 不放进清单: 它常常变, 由 app 自己下载和保存。
 * build 完以后生成 dist/sw.js: 列出所有文件, 并用文件内容算出版本号。内容一变, 版本号就变, 手机就会更新。 */
function offlinePlugin(): Plugin {
  let outDir = 'dist';
  let root = '.';
  return {
    name: 'kaicai-offline',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const files = listFiles(outDir).filter((f) => f !== 'sw.js' && !f.startsWith('data/'));
      const hash = createHash('sha256');
      for (const file of files) {
        hash.update(file);
        hash.update(readFileSync(join(outDir, file)));
      }
      const template = readFileSync(resolve(root, 'sw/sw.js'), 'utf8');
      hash.update(template);
      const version = hash.digest('hex').slice(0, 16);
      const sw = template
        .replace("'__VERSION__'", JSON.stringify(version))
        .replace('__FILES__', JSON.stringify(files.map((f) => './' + f)));
      writeFileSync(join(outDir, 'sw.js'), sw);
      console.log(`\n离线清单: ${files.length} 个文件, 版本 ${version}`);
    },
  };
}

function cspPlugin(): Plugin {
  return {
    name: 'kaicai-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}" />`,
      );
    },
  };
}

export default defineConfig({
  // 相对路径: 放在 GitHub Pages 的任何子目录都能用
  base: './',
  plugins: [cspPlugin(), offlinePlugin()],
  build: {
    target: 'es2020',
  },
});
