@echo off
setlocal enabledelayedexpansion

:: ============================================
:: XAIA Windows 卸载脚本
:: ============================================

echo.
echo ========================================
echo   XAIA 卸载程序
echo   xxccdl-ai-coding-agent
echo ========================================
echo.

:: 检查管理员权限
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo [错误] 请以管理员身份运行此卸载程序
    echo.
    echo 右键点击 uninstall.bat，选择"以管理员身份运行"
    pause
    exit /b 1
)

:: 设置安装目录
set "INSTALL_DIR=%ProgramFiles%\XAIA"

:: 检查是否已安装
if not exist "%INSTALL_DIR%" (
    echo [信息] 未检测到已安装的 XAIA
    echo 安装目录不存在: %INSTALL_DIR%
    pause
    exit /b 0
)

echo [警告] 即将卸载 XAIA
echo 安装位置: %INSTALL_DIR%
echo.
set /p CONFIRM="确认卸载? (Y/N): "
if /i not "!CONFIRM!"=="Y" (
    echo 卸载已取消
    pause
    exit /b 0
)

echo.
echo [1/3] 停止运行中的 XAIA 进程...
taskkill /F /IM node.exe /FI "WINDOWTITLE eq XAIA*" >nul 2>&1
timeout /t 2 /nobreak >nul

echo [2/3] 删除程序文件...
rmdir /s /q "%INSTALL_DIR%" 2>nul
if %errorLevel% neq 0 (
    echo [错误] 无法删除安装目录，可能有文件正在使用
    echo 请关闭所有 XAIA 相关程序后重试
    pause
    exit /b 1
)

echo [3/3] 清理环境变量...

:: 从 PATH 中移除
for /f "tokens=2*" %%a in ('reg query "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment" /v Path 2^>nul') do set "SYSPATH=%%b"

:: 移除 XAIA 路径
set "NEWPATH=!SYSPATH:%INSTALL_DIR%;=!"
set "NEWPATH=!NEWPATH:;%INSTALL_DIR%=!"

:: 更新系统 PATH
setx /M PATH "!NEWPATH!" >nul 2>&1
if %errorLevel% equ 0 (
    echo 环境变量已清理
) else (
    echo [警告] 自动清理环境变量失败
    echo 请手动从系统 PATH 中删除: %INSTALL_DIR%
)

:: 清理用户配置 (可选)
set "CONFIG_DIR=%USERPROFILE%\.xaia"
if exist "!CONFIG_DIR!" (
    echo.
    set /p CLEAN_CONFIG="是否删除用户配置和数据? (Y/N): "
    if /i "!CLEAN_CONFIG!"=="Y" (
        rmdir /s /q "!CONFIG_DIR!" 2>nul
        echo 用户配置已删除
    )
)

:: 卸载完成
echo.
echo ========================================
echo   卸载完成！
echo ========================================
echo.
echo XAIA 已成功卸载
echo.
echo 请重启计算机使环境变量更改生效
echo.
echo 如需重新安装，请运行 install.bat
echo.

pause
