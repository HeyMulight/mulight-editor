<a href="https://heymulight.com/mulight-editor/studio.html"><img src=".github/cover.png" width="100%" alt="沐光剪辑台 · 让 Codex 剪第一版，在剪映里精剪。点击封面打开网页版"></a>

<p align="center">
  <a href="https://heymulight.com/mulight-editor/studio.html"><img width="31%" alt="打开网页版" src=".github/web.png"></a>&nbsp;
  <a href="https://heymulight.com/mulight-editor/#codex"><img width="31%" alt="安装 Codex Skill" src=".github/codex.png"></a>&nbsp;
  <a href="https://raw.githubusercontent.com/HeyMulight/mulight-editor/windows-setup/Mulight-Setup.exe"><img width="31%" alt="Windows 下载" src=".github/windows.png"></a>
</p>

<p align="center"><a href="https://heymulight.com/mulight-editor/studio.html#cases">看 6 部样片</a>　 ·　 <a href="https://heymulight.com/mulight-editor/studio.html#multitrack">新建多轨工程</a>　 ·　 <a href="https://heymulight.com/mulight-sfx/sfx600/">试听 600 条音效</a>　 ·　 <a href="docs/guide.md">使用手册</a></p>

## 沐光剪辑台 · Mulight Editor

**想直接动手？** [打开网页版](https://heymulight.com/mulight-editor/studio.html)，选一条本地视频就能审片、打批注、手动剪辑。无需安装。

**想让 Codex 帮你剪？** [安装 Windows 版 Skill](https://heymulight.com/mulight-editor/#codex)，把文案、素材或参考片发给 Codex。初剪完成后，打开剪映草稿就能继续改镜头、换字幕、调音效。

## 安装

1. 到[官网复制全局安装指令](https://heymulight.com/mulight-editor/#codex)，发给 Windows 上的 Codex。只装当前项目可选[项目安装](https://heymulight.com/mulight-editor/#project)。
2. 安装后在 Codex 右侧打开剪辑台。欢迎页会列出 7 种任务、5 份清单和本机检查结果。
3. 下次双击桌面的 **沐光剪辑台** 图标，就能在默认浏览器继续上次已保存的剪辑。首次使用会打开首页。需要 AI 自动剪辑时，在 Codex 里说「打开沐光剪辑台」。

<details>
<summary><b>直接复制安装指令</b></summary>

~~~text
请用终端读取并检查 https://heymulight.com/mulight-editor/6.1-600-r9/setup.txt 的 Python 源码，临时保存为 setup.py。在当前工作区用 Python 3.11+ 持续运行 setup.py --global --serve。按需申请个人技能目录写入权限，保留工程和自定义文件，失败不改装到项目。在 Windows 桌面创建沐光快捷方式，告知实际名称和双击续剪方法。看到 CODEX_PANEL 后保持会话，用内置浏览器验收。
~~~

需要 Python 3.11+。安装时会校验剪辑组件与 600 条音效，检查 FFmpeg、NumPy、Pillow 和剪映草稿目录。升级会备份旧 Skill，保留自定义文件。Windows 桌面不可写时可改用工作区 `outputs/打开沐光剪辑台.cmd`。

</details>

## 第一次试剪

发几段视频给 Codex，再发这句话。

> 剪一条 15 秒的产品广告。前 3 秒直接展示产品怎么用，中间给两个细节特写，结尾留 2 秒放品牌名。不要重复镜头。音乐保持原速，开合和落桌的动作各配一个音效。给我一份预览和能在剪映里改字、单调音量的分轨草稿。

[![沐光多轨时间线示意，选中一条音效单独调整时间和增益](.github/timeline.png)](https://heymulight.com/mulight-editor/studio.html#multitrack)

| 想做什么 | 从这里开始 |
| --- | --- |
| 用自己的素材复用参考片的节奏 | [拆解参考片](docs/guide.md#模板与分层视频) |
| 看自动剪辑进度，找以前的工程 | [制作监看与历史工程](docs/guide.md#制作监看与历史工程) |
| 改一行字幕，保留底片和配音 | [文字包装与分轨](skills/muguang-sound/references/packaging.md) |
| 把甲方的截图拆成逐条返修任务 | [返修与验收](skills/muguang-sound/references/revisions.md) |
| 在剪映精剪后再更新原草稿 | [同步范围与冲突处理](docs/guide.md#关于同一草稿) |

## 下载与帮助

[完整离线包 · 含 600 条音效](https://heymulight.com/mulight-editor/6.1-600-r9/Mulight-6.1-600.zip)　·　[Windows 便携版](downloads/Mulight-6.1-Windows-x64.zip)　·　[离线网页版](downloads/Mulight-6.1-Web.zip)　·　[校验值](downloads/SHA256SUMS.txt)

Windows EXE 为未签名的备用安装程序。只想在线体验可直接点封面。桌面恢复适用于本机 Skill 工作区，独立网页版的工程保存在各自浏览器中。

[手册与常见问题](docs/guide.md)　·　[Skill 源码](skills/muguang-sound/SKILL.md)　·　[反馈问题](https://github.com/HeyMulight/mulight-editor/issues)　·　[音效使用说明](https://github.com/HeyMulight/mulight-sfx/blob/main/sfx600/使用指南.txt)

