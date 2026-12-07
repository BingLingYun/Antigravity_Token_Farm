# Token Farm

Antigravity 侧栏中的像素农场。每天使用 Token，就会种下一株植物；用量越多，作物越大。

- 收集 100 种植物，支持分类浏览。
- 按今日、7 天、30 天或全部记录查看用量、模型统计和最近 100 条请求。

## 界面预览

| 每日农场 | 植物图鉴 |
| :---: | :---: |
| [<img src="plugin/assets/preview-farm.png" width="360" alt="每日农场界面预览">](plugin/assets/preview-farm.png?raw=true) | [<img src="plugin/assets/preview-collection.png" width="360" alt="植物图鉴界面预览">](plugin/assets/preview-collection.png?raw=true) |

## 安装

需要 Windows、支持 Sidecar 面板的 Antigravity 和 Node.js 18+。

关闭 Antigravity，解压安装包，在 `antigravity-token-farm` 文件夹中打开 PowerShell：

```powershell
powershell -NoProfile -File .\install.ps1
```

完成后重新打开 Antigravity。更新时重复安装即可。

## 使用

在插件页依次打开 **Token Farm → UI Plugins → Open in Side Pane**。

悬停或点击作物查看当天用量，切换「图鉴」浏览植物。

<!-- repository-only:start -->
## 从源码构建

下载源码后，在项目根目录运行：

```powershell
npm run build    # 构建插件目录
npm run package  # 生成 Windows 安装包
```

安装包位于 `dist/`。

<!-- repository-only:end -->

## 许可

[Apache-2.0](LICENSE)
