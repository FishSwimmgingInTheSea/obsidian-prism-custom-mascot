# obsidian-prism-custom-mascot

专为 **Google Antigravity** 的开源 UI 插件 **[Obsidian Prism](https://github.com/RMvdesi/obsidian-prism)** 打造的通用**自定义二次元 / 像素桌宠 Skill**（同时附带全平台可复用的 3:4 桌宠生图提示词与零依赖抠图工具）。

只需上传任意角色图片，即可在 Antigravity 对话输入框上方拥有会**自由巡逻迈步、60fps 衣领悬垂软体拖拽、释放角色标志性技能特效、且免重启热更新**的专属桌面宠物。

> **前置依赖 & 声明**
> - 自动替换与热重载功能依赖已安装的 **[RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)** 插件（本项目为独立社区扩展 Skill，非官方出品）。
> - 本仓库**仅包含纯文本开源脚本与通用提示词模板**，不包含任何受版权保护的动漫角色图片。

---

## 核心特性

- **通用 3:4 竖版生图提示词模板**：内置高清 Q 版（2.5 头身，中/英双语）与 16-bit 像素风通用提示词，支持任意动漫/游戏/OC 角色参考图；绿发/绿衣角色支持切换品红幕（`#FF00FF`）。
- **零依赖智能抠图 + 坐标标定（Windows 开箱即用）**：基于系统自带 `.NET System.Drawing`，无需安装 Python/Pillow：
  - 支持绿幕（`green`）、品红幕（`magenta`）与纯色底自动采样（`auto`）；
  - 最大连通分量过滤，**自动清除角落 AI 水印**；
  - 自动边缘去溢色并输出**深浅双背景预览图**与 **10×10 归一化坐标网格**（用于精准对齐眼睛与手部特效）。
- **60fps 衣领悬垂软体拖拽物理**：拎起时自动把旋转支点切到衣领（`48px 24px`），四段关节拆解渲染（头部 + 躯干微滞后 + 左右双腿交替凌空扑腾），悬停阻尼自然回垂，松手落地自动切回脚底弹性回弹。
- **自主巡逻 + 交替迈步**：解除原版 `cat`/`whale` 槽位每 9 秒强制趴窝（`loaf`）限制，自动左右巡逻、遇边掉头、朝向跟随与双腿交替迈步。
- **内置 5 套技能特效预设（支持任意扩展）**：
  - `lightning`：点击/跳跃触发雷遁电弧、拖拽触发紫炎骨架气场、AI 回复中触发黑炎 + 写轮眼红瞳（正确挂载真实回复态 `streaming || pose === 'write'`，杜绝空闲常亮）
  - `flame`：烈焰爆发与工作态火苗
  - `sakura`：樱花光晕与爱心互动
  - `starlight`：星光粒子与微光气场
  - `minimal`：纯净无额外特效模式
- **安全可逆 + 免重启热更新**：自动备份原版 `dual-mascot-rig.js.bak`，支持一键还原；部署前强制通过 `node --check` 与 Obsidian Prism 内置编译器（`cdp.js`）双重校验；通过配置切换实现免重启热重载。

---

## 快速安装

### 方式一：发给 Antigravity 自动安装（最简单）

复制下面这段话直接发给你的 Antigravity：

> 请将 `https://github.com/FishSwimmgingInTheSea/obsidian-prism-custom-mascot.git` 克隆到 `~/.agents/skills/obsidian-prism-custom-mascot`，并确认 `SKILL.md` 和 `scripts/` 文件完整就绪。

### 方式二：终端手动安装

**Windows (PowerShell)：**
```powershell
git clone https://github.com/FishSwimmgingInTheSea/obsidian-prism-custom-mascot.git "$env:USERPROFILE\.agents\skills\obsidian-prism-custom-mascot"
```

**macOS / Linux：**
```bash
git clone https://github.com/FishSwimmgingInTheSea/obsidian-prism-custom-mascot.git ~/.agents/skills/obsidian-prism-custom-mascot
```

安装完成后，**新开对话**即可自动发现 `obsidian-prism-custom-mascot` Skill。

---

## 使用示例

安装后，在 Antigravity 中直接自然语言对话即可触发：

- **获取通用生图提示词**：
  > 给我一份桌宠生图提示词（想要 3:4 像素风 / Q 版二次元）
- **上传角色图直接做成桌宠**：
  > 用 `obsidian-prism-custom-mascot` 把这张图做成桌宠，替换 `cat` 槽位，加上 `lightning`（或 `sakura` / `flame` / `starlight`）技能特效
- **排查桌宠不显示问题**：
  > 我开启了 Obsidian Prism 桌宠但界面看不到，帮我检查 `features.mascot` 配置
- **一键恢复原版像素宠物**：
  > 帮我把自定义桌宠撤回还原成 Obsidian Prism 原版

---

## 命令行单独调用（可选）

### 1. 绿幕 / 纯色图抠图 + 生成预览与坐标网格
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/extract-sprite.ps1 `
  -SrcPath "input.jpg" `
  -OutPngPath "pet_sprite.png" `
  -PreviewPath "pet_preview.png" `
  -GridPath "pet_grid.png" `
  -Mode green `
  -TargetHeight 192
```

### 2. 生成替换脚本并校验语法
```powershell
node scripts/patch-mascot.mjs `
  --png "pet_sprite.png" `
  --out "dual-mascot-rig.custom.js" `
  --slot cat `
  --label "MyPet" `
  --height 72 `
  --faces left `
  --fx starlight
```

### 3. 一键还原原版
```powershell
node scripts/restore-mascot.mjs
```

---

## 目录结构

```text
obsidian-prism-custom-mascot/
├── SKILL.md                         # Antigravity Skill 核心运行手册
├── README.md                        # 项目介绍与安装指南
├── LICENSE                          # MIT 开源协议
├── references/
│   └── prompt-templates.md          # 3:4 竖版通用生图提示词模板（中/英 + 像素风）
└── scripts/
    ├── extract-sprite.ps1           # Windows 零依赖抠图、去水印与 10x10 坐标网格工具
    ├── patch-mascot.mjs             # 多槽位桌宠注入、物理动画与技能特效打包脚本
    └── restore-mascot.mjs           # 一键从 .bak 还原原版桌宠脚本
```

---

## 致谢与协议

- 桌宠宿主框架适配自开源项目 **[RMvdesi/obsidian-prism](https://github.com/RMvdesi/obsidian-prism)**。
- 本仓库脚本与文档采用 **[MIT License](./LICENSE)** 开源，欢迎自由使用与二次创作。
