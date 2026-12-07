# Token Farm

Token Farm 是一款运行在 Antigravity 编辑器侧栏中的像素农场插件。每天产生 Token 用量后，农场会种下一株植物，并随着当天用量的增加逐渐长大。你可以查看每天的使用情况，也可以收集不同品种的植物。

## 界面预览

| 每日农场 | 植物图鉴 |
| :---: | :---: |
| [<img src="plugin/assets/preview-farm.png" width="360" alt="每日农场界面预览">](plugin/assets/preview-farm.png?raw=true) | [<img src="plugin/assets/preview-collection.png" width="360" alt="植物图鉴界面预览">](plugin/assets/preview-collection.png?raw=true) |

## 主要功能

- **每日农场**：每天一株作物，大小反映用量；悬停查看明细，点击查看当天详情。
- **植物图鉴**：共 100 种植物，涵盖蔬菜、水果、花卉、谷物和草木，支持分类浏览与收集进度。
- **用量统计**：按今日、7 天、30 天或全部记录查看 Token 总量、模型用量和最近 100 条请求，数据自动更新。

## 安装

以下步骤适用于 Windows。安装前请准备支持 Sidecar 面板的 Antigravity 和 Node.js 18 或以上版本，确保在终端运行 `node --version` 能显示版本号。

关闭 Antigravity，解压 `antigravity-token-farm-1.0.0.zip` 安装包，进入 `antigravity-token-farm` 文件夹。在该文件夹中打开 PowerShell，执行：

```powershell
powershell -NoProfile -File .\install.ps1
```

完成后重新打开 Antigravity。更新插件时，使用新版安装包重复上述步骤即可，安装脚本会备份旧版本。

## 使用方法

在 Antigravity 插件页打开 **Token Farm**，进入 **UI Plugins**，点击 **Open in Side Pane** 即可打开农场侧栏。

在「农场」中切换统计周期，悬停或点击作物查看每日用量。向下滚动可查看模型用量和最近请求；切换到「图鉴」可浏览植物品种及收集状态。

## 统计与隐私

插件会自动汇总本地 Antigravity 记录中的 Token 用量，覆盖当前设备的全部对话。每日统计采用北京时间，总量为 **In + Cache + Out**。

数据读取与统计均在本地完成，无需配置 API Key，不会上传使用记录。

## 开源许可

本项目采用 [Apache-2.0](LICENSE) 许可证。

Token 用量解析基于 [Antigravity Token Monitor](https://github.com/OriginNull/antigravity-token-monitor)，相关声明见 [NOTICE](NOTICE.md)。

<!-- repository-only:start -->
## 源码开发

项目使用原生 JavaScript，无需安装额外的 npm 依赖。克隆或解压源码后，在项目根目录运行：

```powershell
npm test                 # 构建并运行检查
npm run preview          # 在浏览器中预览
npm run package          # 生成 Windows 插件安装包
npm run package:source   # 生成可上传 GitHub 的干净源码包
```

安装包输出到 `dist/`。源码包名为 `antigravity-token-farm-1.0.0-source.zip`，用于保存或上传仓库源码；安装插件请使用不带 `-source` 的 ZIP。

目录结构、开发流程见 [开发说明](docs/development.md)，统计定义见 [数据说明](docs/data.md)。
<!-- repository-only:end -->
