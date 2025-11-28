# AI Agent Android Demo

这是一个与 AI 智能体进行语音通话的 Android 示例应用，与 Next.js 服务端共用。

## 前提条件

1. Android Studio (推荐最新版本)
2. Next.js 服务端已启动 (`npm run dev`)

## ZEGO Express SDK

SDK 已通过 Maven 自动集成，无需手动下载。Gradle 会自动从 `https://maven.zego.im` 下载。

## 配置

1. 打开 `ZegoConfig.java`，确认 `APP_ID` 与服务端 `.env.local` 中的一致

2. 服务器地址配置：
   - **模拟器**: 使用 `http://10.0.2.2:3000` (默认)
   - **真机**: 使用电脑的局域网 IP，如 `http://192.168.1.100:3000`

## 运行

1. 用 Android Studio 打开 `android` 目录
2. 等待 Gradle 同步完成
3. 确保 Next.js 服务端已启动
4. 连接设备或启动模拟器
5. 运行应用

## 使用说明

1. 输入正确的服务器地址
2. 点击"开始通话"按钮
3. 授权麦克风权限
4. 开始与 AI 智能体对话
5. 点击"结束通话"结束

## 注意事项

- 真机调试时，确保手机和电脑在同一局域网
- 如果使用 HTTP，需要在 AndroidManifest.xml 中设置 `android:usesCleartextTraffic="true"`

