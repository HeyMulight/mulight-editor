# 沐光剪辑台 6.1  离线工作区（含 600 条音效）

1. 将整个 ZIP 解压到一个新的短路径文件夹，保留 .agents 目录。用 Codex 打开包含 studio.html 和 .agents 的这一层文件夹。
2. 复制下方一段话给 Codex，输出安装验收结果和五份清单。

请读取本项目 .agents/skills/muguang-sound/SKILL.md，直接使用随包提供的 Skill 和音效。当前进程若已有 MULIGHT_SOUND_BANK 请临时取消，使用 Python 3.11+ 从项目根目录执行 .agents/skills/muguang-sound/scripts/bank.py --welcome。校验 600 条后展示欢迎页和五份清单。不要联网、不要写个人技能目录、不要覆盖已有工程。若缺依赖，只列出未通过项。

3. 下次在这个项目里说「打开沐光剪辑台」。断网时直接双击 studio.html，或说「打开本项目的 studio.html」。
4. 附上素材后说「用这些素材剪成一条 30 秒短片，音乐原速，音效分轨，交付可重开的工程。先不写入剪映」。

说明
这是一套项目级工作区。没有修改个人 Skill、系统权限或已有剪映草稿。若已存在同名 Skill，请明确指定本项目内的 SKILL.md。
离线版包含剪辑工具和完整本地音效。仍需电脑上已有的 Python 3.11+、NumPy、Pillow、FFmpeg。使用 Codex 或云端声音服务需要相应的网络与账号。写入剪映草稿还需另有目录权限。
请保留素材和依赖附带的来源与使用说明。


[打开沐光剪辑台](https://heymulight.com/mulight-editor/) · [主仓库](https://github.com/HeyMulight/mulight-editor/tree/main)
