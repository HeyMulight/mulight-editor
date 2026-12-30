# 沐光剪辑台 6.1 · 完整离线包

此 ZIP 使用 LZMA 压缩，请用 Python 3.11+ 的 zipfile 或 7-Zip 解压。

全局安装供当前用户跨项目使用。将 ZIP 和以下指令一起发给 Codex。若只安装到当前项目，请使用官网的项目指令或将安装参数 --global 改为 --project，并指明仅当前项目。

请用 Python 3.11+ 的 zipfile 将所附沐光完整包解压到新目录，检查源码后在持续命令会话中运行 install.py --global --codex --serve --workspace "当前工作区绝对路径"。保留工程和自定义文件，按需申请个人技能目录写入权限，失败不改装到项目。保持会话并在内置浏览器验收 CODEX_PANEL。

本地已解压时，直接让 Codex 运行此目录的 install.py --global --codex --serve 并保持命令会话，打开返回的本机面板。下次对 Codex 说「打开沐光剪辑台」。离线使用可直接打开 studio.html，完整剪辑需要 Python 3.11+、NumPy、Pillow 和 FFmpeg。云端配音需另有可用账号。请保留素材及第三方依赖的来源说明。


[查看安装指令](https://heymulight.com/mulight-editor/#codex) · [主仓库](https://github.com/HeyMulight/mulight-editor/tree/main)


开剪时在 Codex 右侧查看实时制作进度。点击首页「制作监看」可查本工作区旧工程。监看、审片和生成工程的多轨页均可回首页。独立手动版需要选择本机工程目录。仅查看记录不会改动剪映草稿。


创作室支持宣传片、口播和软件实操演示，在案例库中选择方法后，可以用自己的素材初剪。打开 https://heymulight.com/mulight-editor/studio.html#cases 观看 6 部公开成片。完整视频按需播放，九份制作经验保存在 Skill 的 references/case-lessons.md。个人案例请保留 .mlcase 备份，勿上传公共仓库。

6.1 r8 · 多轨与剪映分层
安装成功后，从本次 Codex 工作区链接进入项目。选 V1 剪镜头，点 T1 或「文字包装」改标题，在「字幕与旁白」编辑台词。修改后保存参数交给 Codex。
新生成的剪映分层草稿将新增文字、透明图形和音频与主画面分开。旧片中已压入的文字需要原始素材。打开旧页面不会自动升级。

打开本机剪辑台后可收藏「继续上次剪辑」。临时断连时保留当前页，服务恢复后自动补存。如果整个服务已关闭，Windows 用户可双击工作区 outputs 下的「打开沐光剪辑台.cmd」。手剪文件和替换素材保存在原浏览器内，请使用原浏览器并另存工程备份。
