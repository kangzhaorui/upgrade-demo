@echo off
echo 设置离线打包环境...

:: 设置镜像源
set ELECTRON_MIRROR=https://cdn.npm.taobao.org/dist/electron/
set ELECTRON_BUILDER_CACHE=%cd%\electron-cache
set ELECTRON_CACHE=%cd%\electron-cache

:: 创建缓存目录
if not exist electron-cache mkdir electron-cache

echo 开始离线打包...
npm run build-win-x64

echo 打包完成！
pause