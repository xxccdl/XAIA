#!/bin/bash

# ============================================
# XAIA Linux/macOS 卸载脚本
# ============================================

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 打印带颜色的消息
print_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 欢迎信息
echo ""
echo "========================================"
echo "  XAIA 卸载程序"
echo "  xxccdl-ai-coding-agent"
echo "========================================"
echo ""

# 检测操作系统
OS="$(uname -s)"
case "$OS" in
    Linux*)     SYSTEM=Linux;;
    Darwin*)    SYSTEM=Mac;;
    *)          print_error "不支持的操作系统: $OS"; exit 1;;
esac

print_info "检测到操作系统: $SYSTEM"

# 设置安装目录
if [ "$SYSTEM" = "Mac" ]; then
    INSTALL_DIR="$HOME/Applications/XAIA"
    BIN_DIR="/usr/local/bin"
else
    INSTALL_DIR="/opt/xaia"
    BIN_DIR="/usr/local/bin"
fi

# 检查是否已安装
if [ ! -d "$INSTALL_DIR" ]; then
    print_info "未检测到已安装的 XAIA"
    echo "安装目录不存在: $INSTALL_DIR"
    exit 0
fi

print_warning "即将卸载 XAIA"
echo "安装位置: $INSTALL_DIR"
echo ""
read -p "确认卸载? (y/N): " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "卸载已取消"
    exit 0
fi

echo ""
print_info "[1/3] 停止运行中的 XAIA 进程..."
pkill -f "node.*xaia" 2>/dev/null || true
sleep 1

print_info "[2/3] 删除程序文件..."
if [ "$INSTALL_DIR" = "/opt/xaia" ] && [ ! -w "$INSTALL_DIR" ]; then
    print_warning "需要 sudo 权限删除 $INSTALL_DIR"
    sudo rm -rf "$INSTALL_DIR"
else
    rm -rf "$INSTALL_DIR"
fi

if [ $? -eq 0 ]; then
    print_success "程序文件已删除"
else
    print_error "删除程序文件失败"
    exit 1
fi

print_info "[3/3] 清理系统命令..."
if [ -L "$BIN_DIR/xaia" ]; then
    if [ ! -w "$BIN_DIR" ]; then
        print_warning "需要 sudo 权限删除系统命令"
        sudo rm -f "$BIN_DIR/xaia"
    else
        rm -f "$BIN_DIR/xaia"
    fi
    
    if [ $? -eq 0 ]; then
        print_success "系统命令已删除"
    else
        print_warning "删除系统命令失败"
    fi
fi

# 清理用户配置 (可选)
CONFIG_DIR="$HOME/.xaia"
if [ -d "$CONFIG_DIR" ]; then
    echo ""
    read -p "是否删除用户配置和数据? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        rm -rf "$CONFIG_DIR"
        print_success "用户配置已删除"
    fi
fi

# 卸载完成
echo ""
echo "========================================"
echo "  卸载完成！"
echo "========================================"
echo ""
print_success "XAIA 已成功卸载"
echo ""
echo "如需重新安装，请运行: ./install.sh"
echo ""
