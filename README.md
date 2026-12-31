# 沐光剪辑台 Windows x64 备用安装包 · 6.1 r13

## 6.1 r13 · 视频剪辑入口

在 Codex 桌面端说「帮我剪个视频」，内置浏览器先显示制作监看。可直接进入配音库或音效库，再返回本次监看。完成后在预览上方点「打开多轨剪辑台」继续修改，时间线可返回监看。如果在后台对话中收到「排队」提示，切回这条对话，右侧即可加载监看。只有页面实际可见后才开始剪辑。没有内置浏览器时，自动流程会提示并等候。单独双击 Windows 快捷方式仍支持在系统浏览器手动续剪。

[Windows x64 离线安装器](https://heymulight.com/mulight-editor/6.1-600-r13/Mulight-Setup.exe) · [备用下载](https://raw.githubusercontent.com/HeyMulight/mulight-editor/windows-setup/Mulight-Setup.exe) · [官网安装选项](https://heymulight.com/mulight-editor/#codex)

网络受限时，在浏览器下载安装器，核对官网 SHA-256 后双击。安装器未签名，含 600 条音效。个人版需要可写的个人目录和 Python 3.11+（可用 Codex 自带环境）。不会调整系统权限或自动改装项目版。

勾选「将沐光设为默认视频剪辑工具」才会追加对应范围的 AGENTS.md，原文件会先备份。升级不勾选保留原设置。安装参数为 --default-editor，重新安装时用 --clear-default-editor 可移除未修改过的偏好区段。新入口 $mulight-video-editing 与旧入口 $muguang-sound 共用一份工程引擎和音效库。

新开空白对话只发「帮我剪个视频」。确认可见的制作监看显示「等待素材」。没有发现技能时先重启 Codex。选声时在本机配音库点「本次剪辑使用」，30 分钟内回对话发文案。配音与原创配乐需可用的 Sound 及授权声线，选角预设不含个人声音。音效匹配和分轨在本机执行。剪映本地目录不可用时先交付独立草稿。


Windows 成功安装 Skill 后，双击桌面「沐光剪辑台」即可启动本机服务，在默认浏览器继续上次已保存的工程。需要自动剪辑时在 Codex 里说「打开沐光剪辑台」。桌面不可写时，仍可用工作区 outputs 中的「打开沐光剪辑台.cmd」。

包含分层精剪 Skill 和 600 条音效。安装程序未签名。使用 Codex 安装可跳过 EXE。

[安装说明和源码](https://github.com/HeyMulight/mulight-editor/tree/main#安装)
