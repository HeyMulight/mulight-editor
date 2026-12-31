# 沐光剪辑台 6.1 · 完整离线包

## 6.1 r13 · 视频剪辑入口

在 Codex 桌面端说「帮我剪个视频」，内置浏览器先显示制作监看。可直接进入配音库或音效库，再返回本次监看。完成后在预览上方点「打开多轨剪辑台」继续修改，时间线可返回监看。如果在后台对话中收到「排队」提示，切回这条对话，右侧即可加载监看。只有页面实际可见后才开始剪辑。没有内置浏览器时，自动流程会提示并等候。单独双击 Windows 快捷方式仍支持在系统浏览器手动续剪。

[Windows x64 离线安装器](https://heymulight.com/mulight-editor/6.1-600-r13/Mulight-Setup.exe) · [备用下载](https://raw.githubusercontent.com/HeyMulight/mulight-editor/windows-setup/Mulight-Setup.exe) · [官网安装选项](https://heymulight.com/mulight-editor/#codex)

网络受限时，在浏览器下载安装器，核对官网 SHA-256 后双击。安装器未签名，含 600 条音效。个人版需要可写的个人目录和 Python 3.11+（可用 Codex 自带环境）。不会调整系统权限或自动改装项目版。

勾选「将沐光设为默认视频剪辑工具」才会追加对应范围的 AGENTS.md，原文件会先备份。升级不勾选保留原设置。安装参数为 --default-editor，重新安装时用 --clear-default-editor 可移除未修改过的偏好区段。新入口 $mulight-video-editing 与旧入口 $muguang-sound 共用一份工程引擎和音效库。

新开空白对话只发「帮我剪个视频」。确认可见的制作监看显示「等待素材」。没有发现技能时先重启 Codex。选声时在本机配音库点「本次剪辑使用」，30 分钟内回对话发文案。配音与原创配乐需可用的 Sound 及授权声线，选角预设不含个人声音。音效匹配和分轨在本机执行。剪映本地目录不可用时先交付独立草稿。


Windows 成功安装 Skill 后，双击桌面「沐光剪辑台」即可启动本机服务，在默认浏览器继续上次已保存的工程。需要自动剪辑时在 Codex 里说「打开沐光剪辑台」。桌面不可写时，仍可用工作区 outputs 中的「打开沐光剪辑台.cmd」。

此 ZIP 使用 LZMA 压缩，请用 Python 3.11+ 的 zipfile 或 7-Zip 解压。

全局安装供当前用户跨项目使用。将 ZIP 和以下指令一起发给 Codex。若只安装到当前项目，请使用官网的项目指令或将安装参数 --global 改为 --project，并指明仅当前项目。

请用 Python 3.11+ 的 zipfile 将所附沐光完整包解压到新目录，检查源码后在持续命令会话中运行 install.py --global --codex --serve --workspace "当前工作区绝对路径"。保留工程和自定义文件，按需申请个人技能目录写入权限，失败不改装到项目。保持会话并在内置浏览器验收 CODEX_PANEL。

本地已解压时，直接让 Codex 运行此目录的 install.py --global --codex --serve 并保持命令会话，打开返回的本机面板。下次对 Codex 说「打开沐光剪辑台」。离线使用可直接打开 studio.html，完整剪辑需要 Python 3.11+、NumPy、Pillow 和 FFmpeg。云端配音需另有可用账号。请保留素材及第三方依赖的来源说明。


[查看安装指令](https://heymulight.com/mulight-editor/#codex) · [主仓库](https://github.com/HeyMulight/mulight-editor/tree/main)


开剪时在 Codex 右侧查看实时制作进度。点击首页「制作监看」可查本工作区旧工程。监看、审片和生成工程的多轨页均可回首页。独立手动版需要选择本机工程目录。仅查看记录不会改动剪映草稿。


创作室支持宣传片、口播和软件实操演示，在案例库中选择方法后，可以用自己的素材初剪。打开 https://heymulight.com/mulight-editor/studio.html#cases 观看 6 部公开成片。完整视频按需播放，九份制作经验保存在 Skill 的 references/case-lessons.md。个人案例请保留 .mlcase 备份，勿上传公共仓库。

6.1 r13 · 多轨与剪映分层
安装成功后，从本次 Codex 工作区链接进入项目。选 V1 剪镜头，点 T1 或「文字包装」改标题，在「字幕与旁白」编辑台词。修改后保存参数交给 Codex。
新生成的剪映分层草稿将新增文字、透明图形和音频与主画面分开。旧片中已压入的文字需要原始素材。打开旧页面不会自动升级。
