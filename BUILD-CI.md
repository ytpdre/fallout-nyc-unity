# Unity 原生构建（GameCI + GitHub Actions）

本仓库是《Fallout: New York》Unity 原生版的**全自动构建仓库**。推送 `v*` 标签即触发 GitHub Actions：用 GameCI 在无头环境构建 Android APK，并自动上传到该标签的 Release。

> 源码与美术资产来自 `aztcd/fallout-nyc-debug`（AtomGit）的 `Android` 分支。此仓库仅用于 CI 构建。项目本身说明见 `README.md`。

## 构建链路

```
push tag v*  →  actions/checkout (含 Git LFS 真实资产)
             →  game-ci/unity-builder@v4  (Unity 6000.5.0f1, Android, executeMethod=CIBuild.BuildAndroid)
             →  build/Android/FalloutNYC.apk
             →  softprops/action-gh-release@v2 上传到 Release
```

- Unity 版本：**6000.5.0f1**
- 构建场景：`Assets/FalloutPort/Scenes/Vault120.unity`（由 `CIBuild.BuildAndroid` 显式指定，不走默认 EditorBuildSettings 里的 SampleScene）
- 构建脚本：`Assets/FalloutPort/Editor/CIBuild.cs`
- Workflow：`.github/workflows/build-android.yml`
- APK 输出：`build/Android/FalloutNYC.apk`

## 需要的 GitHub Secrets（Settings → Secrets and variables → Actions）

| Secret | 说明 |
|--------|------|
| `UNITY_LICENSE` | Unity 离线许可证 `.ulf` 文件的**完整文本内容**（Personal 免费版即可） |
| `UNITY_EMAIL` | Unity 账号邮箱 |
| `UNITY_PASSWORD` | Unity 账号密码 |

`GITHUB_TOKEN` 由 Actions 自动提供，用于上传 Release，无需手动配置。

## 离线许可证（.ulf）获取步骤

1. 本机装 Unity Hub，登录 Unity 账号，激活 **Personal 免费许可证**。
2. 找到 `.ulf` 文件：
   - Windows：`C:\ProgramData\Unity\Unity_lic.ulf`
   - macOS：`/Library/Application Support/Unity/Unity_lic.ulf`
   - Linux：`~/.local/share/unity3d/Unity/Unity_lic.ulf`
3. 把文件**内容**原样粘贴到 `UNITY_LICENSE` secret。
4. 复制后从 Unity Hub **登出**（归还席位，避免占用 CI 许可证）。

> GameCI 文档：https://game.ci/docs/github/activation

## 触发构建

```bash
git tag v1.0.0
git push origin v1.0.0
```

或在 Actions 页面手动 `Run workflow`（已启用 workflow_dispatch，会在**当前分支最新提交**上构建，但 release 需要一个 tag；建议用 tag 方式）。

构建完成后，APK 出现在对应 tag 的 Release：`FalloutNYC.apk` + `FalloutNYC.apk.sha256`。

## 资产说明

`.gitattributes` 把 `*.png/*.fbx/*.mp3/*.bytes` 等设为 Git LFS，仓库里是**真实资产**（非 131 字节指针），通过 LFS 存储。GitHub LFS 免费额度 10GB，本项目约 2.7GB，够用。

Workflow 构建前会校验 `texture_0.png` > 1000 字节，确保 LFS 资产已拉取。

## 待配置（用户提供许可证后）

- [ ] 设置 `UNITY_LICENSE` / `UNITY_EMAIL` / `UNITY_PASSWORD` 三个 Secrets
- [ ] 推送首个 `v*` tag 触发构建
- [ ] 验证 Release 中 APK 生成

## 版权提示

《辐射》(Fallout) 为 Bethesda/ZeniMax 商标。本项目为非商业粉丝移植，不含 Bethesda 原始资产。公开分发前请自行评估合规风险。
