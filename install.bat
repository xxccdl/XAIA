@echo off
setlocal enabledelayedexpansion

:: ============================================
:: XAIA Windows 安装脚本
:: ============================================

echo.
echo ========================================
echo   XAIA 安装程序
echo   xxccdl-ai-coding-agent
echo ========================================
echo.

:: 检查管理员权限
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo [错误] 请以管理员身份运行此安装程序
    echo.
    echo 右键点击 install.bat，选择"以管理员身份运行"
    pause
    exit /b 1
)

:: 设置安装目录
set "INSTALL_DIR=%ProgramFiles%\XAIA"
set "CURRENT_DIR=%~dp0"

echo [1/5] 准备安装...
echo 安装位置: %INSTALL_DIR%
echo.

:: 检查是否已安装
if exist "%INSTALL_DIR%" (
    echo [警告] 检测到已安装的 XAIA
    set /p OVERWRITE="是否覆盖安装? (Y/N): "
    if /i not "!OVERWRITE!"=="Y" (
        echo 安装已取消
        pause
        exit /b 0
    )
    echo 正在卸载旧版本...
    rmdir /s /q "%INSTALL_DIR%" 2>nul
)

:: 创建安装目录
echo [2/5] 创建安装目录...
mkdir "%INSTALL_DIR%" 2>nul
if %errorLevel% neq 0 (
    echo [错误] 无法创建安装目录
    pause
    exit /b 1
)

:: 复制文件
echo [3/5] 复制程序文件...
echo 正在复制文件，请稍候...

:: 复制 dist 目录
xcopy /E /I /Y "%CURRENT_DIR%dist" "%INSTALL_DIR%\dist" >nul
if %errorLevel% neq 0 (
    echo [错误] 复制 dist 目录失败
    pause
    exit /b 1
)

:: 复制 node_modules
echo 正在复制依赖包 (可能需要几分钟)...
xcopy /E /I /Y "%CURRENT_DIR%node_modules" "%INSTALL_DIR%\node_modules" >nul
if %errorLevel% neq 0 (
    echo [错误] 复制 node_modules 目录失败
    pause
    exit /b 1
)

:: 复制配置文件
copy /Y "%CURRENT_DIR%package.json" "%INSTALL_DIR%\" >nul
if exist "%CURRENT_DIR%.env.example" (
    copy /Y "%CURRENT_DIR%.env.example" "%INSTALL_DIR%\" >nul
)

:: 创建启动脚本
echo [4/5] 创建启动脚本...

:: 创建 xaia.bat 启动器
(
echo @echo off
echo node "%INSTALL_DIR%\dist\index.js" %%*
) > "%INSTALL_DIR%\xaia.bat"

:: 添加到环境变量
echo [5/5] 配置环境变量...

:: 检查是否已在 PATH 中
echo %PATH% | find /i "%INSTALL_DIR%" >nul
if %errorLevel% equ 0 (
    echo PATH 已包含 XAIA 目录
) else (
    echo 正在添加到系统 PATH...
    
    :: 添加到系统 PATH (需要管理员权限)
    for /f "tokens=2*" %%a in ('reg query "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment" /v Path 2^>nul') do set "SYSPATH=%%b"
    
    :: 添加到 PATH (如果不存在)
    setx /M PATH "%SYSPATH%;%INSTALL_DIR%" >nul 2>&1
    if %errorLevel% equ 0 (
        echo 环境变量已配置
    ) else (
        echo [警告] 自动配置环境变量失败，请手动添加
        echo 请将以下路径添加到系统 PATH:
        echo %INSTALL_DIR%
    )
)

:: 安装完成
echo.
echo ========================================
echo   安装完成！
echo ========================================
echo.
echo XAIA 已成功安装到: %INSTALL_DIR%
echo.
echo 使用方法:
echo   1. 重新打开命令提示符或 PowerShell
echo   2. 运行: xaia setup    (首次配置)
echo   3. 运行: xaia start    (启动 XAIA)
echo   4. 运行: xaia --help   (查看帮助)
echo.
echo 如果 'xaia' 命令不可用，请:
echo   1. 重启计算机使环境变量生效
echo   2. 或手动运行: "%INSTALL_DIR%\xaia.bat"
echo.
echo 感谢使用 XAIA！
echo.

pause
