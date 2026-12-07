# 开发说明

## 项目结构

```text
Antigravity_Form/
├─ .github/workflows/      GitHub 自动检查
├─ docs/                   开发和数据说明
├─ plugin/                 插件清单、图标、预览图、技能和 Sidecar 入口
├─ scripts/                构建、预览、打包和安装脚本
├─ src/
│  ├─ webview/             农场与图鉴的 HTML、CSS、JavaScript
│  └─ usage.mjs            用量汇总与数据适配
├─ tests/                  数据、插件接口与安装检查
├─ vendor/token-monitor/   第三方解析器及原始许可证
├─ LICENSE                 Apache-2.0 许可证
├─ NOTICE.md               第三方来源说明
└─ README.md               插件介绍与使用方法
```

`dist/` 为构建产物，`.runtime/` 为本地预览状态，`.test-runtime/` 为测试临时文件，`.local/` 为本机历史归档。这些目录均不参与 Git 提交或源码打包。

## 开发与检查

需要 Node.js 18 或以上版本。项目无额外 npm 依赖，Antigravity Sidecar SDK 由编辑器提供，不随仓库分发。

```powershell
npm test
npm run preview
```

`npm test` 会先构建插件，再运行测试；若电脑上没有宿主 SDK，对应集成测试会自动跳过。浏览器预览只监听本机地址，使用终端输出的完整链接打开。链接包含临时访问密钥，请勿提交到仓库。

Windows 安装检查使用隔离的临时配置目录，不会修改已安装插件：

```powershell
powershell -NoProfile -File tests/install.test.ps1
powershell -NoProfile -File tests/source-package.test.ps1
```

GitHub Actions 在 Windows 和 Linux 上使用 Node.js 18、22 运行构建及测试；Windows 还会验证安装和升级流程。工作流只检查和生成构建产物，不会发布 Release。

## 构建与发布文件

```powershell
npm run build
npm run package
npm run package:source
```

打包脚本使用 Windows PowerShell。输出位于 `dist/`：

| 产物 | 用途 |
| --- | --- |
| `antigravity-token-farm/` | 可安装插件目录 |
| `antigravity-token-farm-<版本>.zip` | 给用户安装的插件包 |
| `antigravity-token-farm-<版本>-source.zip` | 干净的 GitHub 仓库源码 |

源码打包按 `scripts/package-source.ps1` 中的逐文件清单收录源码、脚本、测试、公共文档、预览图和许可证，不依赖本机 Git 状态。新增源码文件时也需要更新该清单。解压源码包后即可作为仓库根目录上传；`.github/`、`.gitignore` 等文件也包含在内。

构建后插件包含 21 个文件。增加分发文件时，应同步更新 `scripts/install.ps1` 的清单、打包检查和相关测试。源码 README 的预览路径在构建时转换为安装包内路径；只用于仓库的开发段落会从安装版 README 中移除。

## 维护约定

- 界面在 `src/webview/` 中维护；安装目录是构建结果，不应成为源码来源。
- 保留植物 ID、顺序及历史日期映射。修改抽取规则时要考虑历史作物的稳定性。
- 预览图位于 `plugin/assets/`，使用实际界面截图，避免包含账号、会话内容或访问密钥。
- `vendor/token-monitor/token-monitor.mjs` 保留上游原样，Git 不转换其换行格式；更新时一并核对版本、许可证、SHA-256 和统计口径。
- 更新版本时同步修改根目录 `package.json`、`plugin/plugin.json` 和 Sidecar 的 `package.json`。

Windows 安装与编辑器侧栏已验证。macOS / Linux 可运行数据测试和本地预览，插件安装流程尚未在这两种系统实测。
