#!/bin/bash

# ============================================
# XAIA Linux/macOS 安装脚本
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
echo "  XAIA 安装程序"
echo "  xxccdl-ai-coding-agent"
echo "========================================"
echo ""

# 检查 root 权限
if [ "$EUID" -eq 0 ]; then 
    print_warning "建议不要以 root 用户运行安装程序"
    read -p "是否继续? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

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

CURRENT_DIR="$(cd "$(dirname "$0")" && pwd)"

print_info "[1/6] 准备安装..."
echo "安装位置: $INSTALL_DIR"
echo "链接位置: $BIN_DIR/xaia"
echo ""

# 检查是否已安装
if [ -d "$INSTALL_DIR" ]; then
    print_warning "检测到已安装的 XAIA"
    read -p "是否覆盖安装? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo "安装已取消"
        exit 0
    fi
    print_info "正在卸载旧版本..."
    rm -rf "$INSTALL_DIR"
fi

# 检查 Node.js
print_info "[2/6] 检查依赖..."
if ! command -v node &> /dev/null; then
    print_error "未检测到 Node.js"
    echo "请先安装 Node.js (版本 >= 18.0.0)"
    echo "访问: https://nodejs.org/"
    exit 1
fi

NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    print_error "Node.js 版本过低 (需要 >= 18.0.0)"
    echo "当前版本: $(node --version)"
    exit 1
fi

print_success "Node.js 版本: $(node --version)"

# 创建安装目录
print_info "[3/6] 创建安装目录..."
mkdir -p "$INSTALL_DIR"

if [ "$INSTALL_DIR" = "/opt/xaia" ] && [ ! -w "$INSTALL_DIR" ]; then
    print_warning "需要 sudo 权限创建 $INSTALL_DIR"
    sudo mkdir -p "$INSTALL_DIR"
    sudo chown -R $USER "$INSTALL_DIR"
fi

# 复制文件
print_info "[4/6] 复制程序文件..."
echo "正在复制文件，请稍候..."

# 复制 dist 目录
cp -r "$CURRENT_DIR/dist" "$INSTALL_DIR/"
if [ $? -ne 0 ]; then
    print_error "复制 dist 目录失败"
    exit 1
fi

# 复制 node_modules
echo "正在复制依赖包 (可能需要几分钟)..."
cp -r "$CURRENT_DIR/node_modules" "$INSTALL_DIR/"
if [ $? -ne 0 ]; then
    print_error "复制 node_modules 目录失败"
    exit 1
fi

# 复制配置文件
cp "$CURRENT_DIR/package.json" "$INSTALL_DIR/"
if [ -f "$CURRENT_DIR/.env.example" ]; then
    cp "$CURRENT_DIR/.env.example" "$INSTALL_DIR/"
fi

# 创建启动脚本
print_info "[5/6] 创建启动脚本..."
cat > "$INSTALL_DIR/xaia.sh" << 'EOF'
#!/bin/bash
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
node "$SCRIPT_DIR/dist/index.js" "$@"
EOF

chmod +x "$INSTALL_DIR/xaia.sh"

# 创建符号链接
print_info "[6/6] 配置系统命令..."

if [ ! -w "$BIN_DIR" ]; then
    print_warning "需要 sudo 权限创建系统命令链接"
    sudo ln -sf "$INSTALL_DIR/xaia.sh" "$BIN_DIR/xaia"
else
    ln -sf "$INSTALL_DIR/xaia.sh" "$BIN_DIR/xaia"
fi

if [ $? -eq 0 ]; then
    print_success "系统命令已配置"
else
    print_warning "自动配置命令失败，请手动创建链接:"
    echo "  sudo ln -s $INSTALL_DIR/xaia.sh $BIN_DIR/xaia"
fi

# 验证安装
if command -v xaia &> /dev/null; then
    INSTALLED_VERSION=$(xaia version 2>&1 | grep "Version:" | cut -d':' -f2 | xargs)
    print_success "安装验证成功"
else
    print_warning "命令 'xaia' 不可用，可能需要重新打开终端"
fi

# 安装完成
echo ""
echo "========================================"
echo "  安装完成！"
echo "========================================"
echo ""
print_success "XAIA 已成功安装到: $INSTALL_DIR"
echo ""
echo "使用方法:"
echo "  1. 运行: xaia setup    (首次配置)"
echo "  2. 运行: xaia start    (启动 XAIA)"
echo "  3. 运行: xaia --help   (查看帮助)"
echo ""
echo "如果 'xaia' 命令不可用，请:"
echo "  1. 重新打开终端"
echo "  2. 或手动运行: $INSTALL_DIR/xaia.sh"
echo ""
echo "感谢使用 XAIA！"
echo ""
