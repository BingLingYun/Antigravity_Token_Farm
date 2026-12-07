# 开发说明

## 环境与命令

需要 Node.js 18 或以上版本，无额外 npm 依赖。Sidecar SDK 由 Antigravity 提供，不随仓库分发。

```powershell
npm test          # 构建并运行测试
npm run preview   # 启动本地浏览器预览
npm run build     # 生成插件目录
npm run package   # 生成 Windows 安装包
```

预览仅监听本机地址，使用终端输出的完整链接打开。测试在没有宿主 SDK 时会跳过对应集成检查。Windows 安装和升级检查使用隔离目录运行：

```powershell
powershell -NoProfile -File tests/install.test.ps1
```

## 目录

| 目录 | 内容 |
| --- | --- |
| `src/` | 农场界面、植物库和用量适配 |
| `plugin/` | 插件清单、预览图和 Sidecar 入口 |
| `vendor/token-monitor/` | 第三方解析器及原始许可 |
| `scripts/` | 构建、预览、打包和安装脚本 |
| `tests/` | 用量、接口和安装检查 |
| `docs/` | 开发与统计规则说明 |

构建输出到 `dist/antigravity-token-farm/`，安装包为 `dist/antigravity-token-farm-<版本>.zip`。源码使用 GitHub 自带的 ZIP 下载；本地运行状态、测试临时文件和构建产物已由 `.gitignore` 排除。

## 维护

- 保持植物 ID 和历史日期映射稳定，避免已有作物因更新而改变。
- 第三方解析器保持原样；更新时核对许可证、SHA-256 和统计口径。
- 版本号同步修改根目录、插件清单和 Sidecar 的 `package.json`。
- 安装包当前包含 21 个文件；新增分发文件时同步更新构建、安装和打包清单。
- README 在构建时转换预览图路径并移除开发段落，安装页只保留用户说明。

CI 在 Windows / Linux、Node.js 18 / 22 上运行构建和测试，Windows 额外检查安装；生成的安装包可在 Actions 产物中下载。macOS / Linux 的插件安装流程尚未实测。
