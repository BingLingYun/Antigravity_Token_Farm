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

## 使用

在插件页依次打开 **Installed → Token Farm → UI Plugins → Token Farm → Open in Side Pane**，农场就会显示在编辑器右侧。也可以在对话中输入「打开 Token Farm 农场」，点击返回的入口。

在「农场」中选择统计周期，悬停或点击作物查看当天用量；模型用量和实时请求位于农场下方。切换到「图鉴」即可浏览植物品种和收集进度。

## 数据说明

用量来自这台电脑上已有的 Antigravity 记录，汇总本机全部对话，按北京时间划分日期。总量为 **In + Cache + Out**。插件无需 API Key，也不会上传用量记录。

本项目采用 Apache-2.0 许可。数据读取组件基于 Antigravity Token Monitor，第三方来源和许可说明见 [NOTICE](NOTICE.md) 与 [LICENSE](LICENSE)。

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
