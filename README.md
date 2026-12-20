[English](README.en.md) | 简体中文

# Firefox 双击标签分离窗口（可合并回原窗口）

一个 [userChrome.js](https://github.com/MrOtherGuy/fx-autoconfig) 脚本：双击标签页把它分离成一个**普通（不最大化）窗口**；在分离出来的窗口里双击任意标签（哪怕窗口里只剩一个标签），整个窗口**合并回来源窗口**，标签顺序和当前选中项都会保留。

- 主窗口只剩一个标签时，双击不动作
- 多选多个标签时双击，会把这些标签一起分离
- 在分离窗口里合并时，如果来源窗口已经关闭，则不做任何事
- 本仓库自带完整的 fx-autoconfig 文件，装好即可用，不需要再单独装加载器

在 Firefox 161.0.1（Windows）上开发和测试；理论上适用于所有支持 fx-autoconfig 的桌面版 Firefox。

## 工作原理

- 在标签栏上捕获 `dblclick`，定位被双击的 `.tabbrowser-tab`
- 普通窗口且有多个标签时调用 `gBrowser.replaceTabsWithWindow(tab, options)` 分离；浏览器自带的“标签分离”会让新窗口跟随母窗口的最大化状态，所以母窗口最大化时把居中后的 `width`/`height` 作为窗口 features 传进去，新窗口从第一帧起就是普通尺寸（事后 `restore()` 总会晚一帧，看起来就是先最大化再缩回）
- 分离窗口再次双击时，用 `Tabbrowser.adoptTab()` 把每个标签逐个迁回来源窗口，再关闭分离窗口

## 安装（Windows）

1. 下载或克隆本仓库
2. 在仓库目录运行（会弹一次 UAC）：

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\install-windows.ps1
   ```

   脚本会：
   - 自动找到 Firefox 安装目录（注册表 → `C:\Program Files\Mozilla Firefox`）
   - 自动找到默认配置文件夹（`profiles.ini` 里的默认 profile）
   - 把 `chrome/` 复制进配置文件夹（不需要管理员）
   - 把 `config.js` 和 `defaults/pref/config-prefs.js` 复制进安装目录（自动请求 UAC）

3. **完全退出 Firefox**（托盘里也要退），再启动。

### 手动安装

| 复制到 | 来源 |
| --- | --- |
| `Firefox 安装目录\config.js` | `program/config.js` |
| `Firefox 安装目录\defaults\pref\config-prefs.js` | `program/defaults/pref/config-prefs.js` |
| `<配置文件夹>\chrome\JS\double-click-tab-detach.uc.js` | `chrome/JS/double-click-tab-detach.uc.js` |
| `<配置文件夹>\chrome\utils\*` | `chrome/utils/*`（6 个文件） |

配置文件夹路径：Firefox 里打开 `about:support`，看“配置文件夹”一栏。

其他平台：

- macOS：`Firefox.app/Contents/Resources/config.js`、`Firefox.app/Contents/Resources/defaults/pref/config-prefs.js`
- Linux：一般是 `/usr/lib/firefox/`（视发行版而定），其余同上；配置文件夹仍在 `~/.mozilla/firefox/<profile>/`

## 验证

1. 启动后打开 `about:config`，搜索 `userChromeJS`，应看到 `userChromeJS.enabled = true`（首次启动会由加载器自动写入）
2. 双击一个标签：应得到一个未最大化的新窗口
3. 在新窗口里双击任意标签：新窗口消失，标签回到原窗口

如果没反应，依次检查：

- `chrome/utils` 是否放在配置文件夹的 `chrome` 下（不是 `chrome/utils/utils`）
- 安装目录的两个文件是否就位
- 是否完全退出了旧进程（Windows 任务管理器确认没有 firefox.exe）
- 打开浏览器工具箱（Ctrl+Alt+Shift+I，需先把 `devtools.chrome.enabled` 设为 true）看控制台是否有 `[double-click-tab-detach]` 报错

## 卸载

删除以下任意一项即可停用脚本：

- `<配置文件夹>\chrome\JS\double-click-tab-detach.uc.js`

想彻底移除加载器，再删除：

- `<配置文件夹>\chrome\utils\`
- `Firefox 安装目录\config.js`
- `Firefox 安装目录\defaults\pref\config-prefs.js`

## 注意事项

- 写入 Firefox 安装目录需要管理员权限，且 Firefox 大版本更新后可能被覆盖，需要重新运行安装脚本
- `config-prefs.js` 关闭了 autoconfig 的沙盒（`general.config.sandbox_enabled = false`），这是该加载器工作的前提，也意味着 `config.js` 中的代码以完整权限运行。只使用可信来源的加载器文件
- 本脚本与标签管理类扩展（如 Tree Style Tab 等）可能存在行为重叠，出现异常时先禁用同类扩展排查

## 许可证与来源

- 本仓库自己的内容（`chrome/JS/double-click-tab-detach.uc.js`、`install-windows.ps1`、README 等）采用 **MIT** 许可证，全文见根目录 [`LICENSE`](LICENSE)
- `chrome/utils/` 与 `program/` 取自 [fx-autoconfig](https://github.com/MrOtherGuy/fx-autoconfig)（作者 MrOtherGuy，版本 0.10.16），仍采用 **MPL-2.0**，不在 MIT 许可范围内；许可证全文见 `third-party/fx-autoconfig/LICENSE`，文件清单与抓取日期见同目录 `SOURCE.md`
