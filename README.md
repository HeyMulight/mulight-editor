<a href="https://heymulight.com/mulight-editor/studio.html"><img src=".github/cover.png" width="100%" alt="沐光剪辑台 · 让 Codex 剪第一版，在剪映里精剪。点击封面打开网页版"></a>

<p align="center">
  <a href="https://heymulight.com/mulight-editor/studio.html"><img width="31%" alt="打开网页版" src=".github/web.png"></a>&nbsp;
  <a href="https://heymulight.com/mulight-editor/#codex"><img width="31%" alt="安装 Codex Skill" src=".github/codex.png"></a>&nbsp;
  <a href="https://raw.githubusercontent.com/HeyMulight/mulight-editor/windows-setup/Mulight-Setup.exe"><img width="31%" alt="Windows 下载" src=".github/windows.png"></a>
</p>

<p align="center"><a href="https://heymulight.com/mulight-editor/studio.html#firstcut">新手试剪</a>　 ·　 <a href="https://heymulight.com/mulight-editor/studio.html#cases">看 6 部样片</a>　 ·　 <a href="https://heymulight.com/mulight-editor/studio.html#multitrack">新建多轨工程</a>　 ·　 <a href="https://heymulight.com/mulight-sfx/sfx600/">试听 600 条音效</a>　 ·　 <a href="docs/guide.md">使用手册</a></p>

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
请在终端用 Python 3.11+ 读取检查 https://heymulight.com/mulight-editor/6.1-600-r14/setup.txt ，网络失败重试并可改用同版本镜像 https://raw.githubusercontent.com/HeyMulight/HeyMulight.github.io/main/mulight-editor/6.1-600-r14/setup.txt 。临时保存为 setup.py，在当前工作区持续运行 setup.py --global --serve。按需申请联网、写入和桌面快捷方式权限。全局安装保留自定义文件和工程，失败不改装项目。若执行环境禁止安装，直接给出 Windows 双击安装器 https://heymulight.com/mulight-editor/6.1-600-r14/Mulight-Setup.exe 。报告实际桌面入口，保持 CODEX_PANEL 会话并用内置浏览器验收。回复保留本机入口、新手试剪链接与四种风格、七项任务和五份清单。
~~~

需要 Python 3.11+。安装时会校验剪辑组件与 600 条音效，检查 FFmpeg、NumPy、Pillow 和剪映草稿目录。升级会备份旧 Skill，保留自定义文件。Windows 桌面不可写时可改用工作区 `outputs/打开沐光剪辑台.cmd`。

</details>

## 6.1 r14 · 新手试剪与视频剪辑入口

在 Codex 桌面端说「帮我剪个视频」，内置浏览器先显示制作监看。可直接进入配音库或音效库，再返回本次监看。完成后在预览上方点「打开多轨剪辑台」继续修改，时间线可返回监看。如果在后台对话中收到「排队」提示，切回这条对话，右侧即可加载监看。只有页面实际可见后才开始剪辑。没有内置浏览器时，自动流程会提示并等候。单独双击 Windows 快捷方式仍支持在系统浏览器手动续剪。

[Windows x64 离线安装器](https://heymulight.com/mulight-editor/6.1-600-r14/Mulight-Setup.exe) · [备用下载](https://raw.githubusercontent.com/HeyMulight/mulight-editor/windows-setup/Mulight-Setup.exe) · [官网安装选项](https://heymulight.com/mulight-editor/#codex)

网络受限时，在浏览器下载安装器，核对官网 SHA-256 后双击。安装器未签名，含 600 条音效。个人版需要可写的个人目录和 Python 3.11+（可用 Codex 自带环境）。不会调整系统权限或自动改装项目版。

勾选「将沐光设为默认视频剪辑工具」才会追加对应范围的 AGENTS.md，原文件会先备份。升级不勾选保留原设置。安装参数为 --default-editor，重新安装时用 --clear-default-editor 可移除未修改过的偏好区段。新入口 $mulight-video-editing 与旧入口 $muguang-sound 共用一份工程引擎和音效库。

新开空白对话只发「帮我剪个视频」。确认可见的制作监看显示「等待素材」。没有发现技能时先重启 Codex。选声时在本机配音库点「本次剪辑使用」，30 分钟内回对话发文案。配音与原创配乐需可用的 Sound 及授权声线，选角预设不含个人声音。音效匹配和分轨在本机执行。剪映本地目录不可用时先交付独立草稿。

## 第一次试剪

**已安装 Skill**　在本机剪辑台点主按钮旁边的「新手试剪」。选风格后点「交给 Codex 试剪」，选择本地视频或对话素材。没有素材就点「用练习片」。回当前工作区的 Codex 对话说「开始试剪」即可。点击选择不会发送聊天消息或自动开始剪辑。

选择有效期为 30 分钟，后选的任务替代之前的任务。每次最多 40 个视频，单个最大 4 GiB。视频副本保存在当前工作区的 work/mulight-codex/firstcut/media，不会上传到官网。有效期只限制读取选择，不会自动删除副本。

**未安装 Skill**　网页版支持预览、复制指令和下载练习片。

[先看 4 种风格](https://heymulight.com/mulight-editor/studio.html#firstcut)　电影感 Vlog、音乐卡点混剪、口播精剪＋字幕、治愈系日常。点开样片才会加载。选好后，把指令和视频一起发给装有沐光的 Codex。还没素材可以下载练习片，或按「今天就能拍」拍三个镜头。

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

[完整离线包 · 含 600 条音效](https://heymulight.com/mulight-editor/6.1-600-r14/Mulight-6.1-600.zip)　·　[Windows 便携版](downloads/Mulight-6.1-Windows-x64.zip)　·　[离线网页版](downloads/Mulight-6.1-Web.zip)　·　[校验值](downloads/SHA256SUMS.txt)

Windows EXE 为未签名的备用安装程序。只想在线体验可直接点封面。桌面恢复适用于本机 Skill 工作区，独立网页版的工程保存在各自浏览器中。

[手册与常见问题](docs/guide.md)　·　[Skill 源码](skills/muguang-sound/SKILL.md)　·　[反馈问题](https://github.com/HeyMulight/mulight-editor/issues)　·　[音效使用说明](https://github.com/HeyMulight/mulight-sfx/blob/main/sfx600/使用指南.txt)

