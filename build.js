#!/usr/bin/env node
/**
 * Electron 应用一键打包脚本
 * 
 * 功能：
 * 1. 检查并安装依赖
 * 2. 设置阿里云镜像源加速下载
 * 3. 清理旧的构建文件
 * 4. 执行 Electron Builder 打包
 * 
 * 使用方法：node build.js [platform]
 * platform 可选参数：win, win-x64, win-x86, win-all, all（默认：win-x64）
 */

const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

// 颜色输出
const colors = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  reset: '\x1b[0m',
  bright: '\x1b[1m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logStep(step, message) {
  log(`\n[${step}] ${message}`, 'cyan');
}

function logSuccess(message) {
  log(`✅ ${message}`, 'green');
}

function logError(message) {
  log(`❌ ${message}`, 'red');
}

function logWarning(message) {
  log(`⚠️  ${message}`, 'yellow');
}

/**
 * 检查 Node.js 版本
 */
function checkNodeVersion() {
  logStep('STEP 1', '检查环境...');
  
  const nodeVersion = process.version;
  const majorVersion = parseInt(nodeVersion.slice(1).split('.')[0]);
  
  log(`Node.js 版本: ${nodeVersion}`);
  
  if (majorVersion < 16) {
    logError('需要 Node.js 16 或更高版本');
    process.exit(1);
  }
  
  logSuccess('Node.js 版本检查通过');
}

/**
 * 设置阿里云镜像源
 */
function setupMirrors() {
  logStep('STEP 2', '配置阿里云镜像源...');
  
  const npmrcPath = path.join(__dirname, '.npmrc');
  const npmrcContent = `registry=https://registry.npmmirror.com
ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/
ELECTRON_CACHE=${path.join(os.homedir(), '.cache', 'electron')}
ELECTRON_BUILDER_CACHE=${path.join(os.homedir(), '.cache', 'electron-builder')}
`;

  try {
    fs.writeFileSync(npmrcPath, npmrcContent, 'utf8');
    logSuccess('镜像源配置完成');
    
    // 设置环境变量
    process.env.ELECTRON_MIRROR = 'https://npmmirror.com/mirrors/electron/';
    process.env.ELECTRON_BUILDER_BINARIES_MIRROR = 'https://npmmirror.com/mirrors/electron-builder-binaries/';
    process.env.ELECTRON_CACHE = path.join(os.homedir(), '.cache', 'electron');
    process.env.ELECTRON_BUILDER_CACHE = path.join(os.homedir(), '.cache', 'electron-builder');
    
  } catch (error) {
    logWarning(`配置镜像源失败: ${error.message}`);
  }
}

/**
 * 检查依赖是否安装
 */
function checkDependencies() {
  logStep('STEP 3', '检查依赖...');
  
  const packageJsonPath = path.join(__dirname, 'package.json');
  if (!fs.existsSync(packageJsonPath)) {
    logError('package.json 文件不存在');
    process.exit(1);
  }
  
  const nodeModulesPath = path.join(__dirname, 'node_modules');
  if (!fs.existsSync(nodeModulesPath)) {
    logWarning('node_modules 不存在，将自动安装依赖');
    return false;
  }
  
  try {
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
    const dependencies = { ...packageJson.dependencies, ...packageJson.devDependencies };
    
    for (const dep of Object.keys(dependencies)) {
      const depPath = path.join(nodeModulesPath, dep);
      if (!fs.existsSync(depPath)) {
        logWarning(`缺少依赖: ${dep}`);
        return false;
      }
    }
    
    logSuccess('依赖检查完成');
    return true;
  } catch (error) {
    logError(`检查依赖时出错: ${error.message}`);
    return false;
  }
}

/**
 * 安装依赖
 */
function installDependencies() {
  logStep('STEP 4', '安装依赖...');
  
  try {
    log('正在安装依赖，请稍候...', 'yellow');
    execSync('npm install', { 
      stdio: 'inherit',
      cwd: __dirname,
      env: { ...process.env }
    });
    logSuccess('依赖安装完成');
  } catch (error) {
    logError('依赖安装失败');
    logError(error.message);
    process.exit(1);
  }
}

/**
 * 清理构建目录
 */
function cleanBuildDir() {
  logStep('STEP 5', '清理构建目录...');
  
  const distPath = path.join(__dirname, 'dist');
  
  try {
    if (fs.existsSync(distPath)) {
      fs.rmSync(distPath, { recursive: true, force: true });
      logSuccess('清理完成');
    } else {
      log('无需清理，构建目录不存在');
    }
  } catch (error) {
    logWarning(`清理构建目录失败: ${error.message}`);
  }
}

/**
 * 执行构建
 */
function build(platform = 'win-x64', environment = 'prod') {
  logStep('STEP 6', `开始构建 (${platform}, ${environment})...`);
  
  const buildCommands = {
    'win': `npm run build-win`,
    'win-x64': `npm run build-win-x64`,
    'win-x86': `npm run build-win-x86`,
    'win-all': `npm run build-win-all`,
    'all': `npm run build`
  };
  
  // 如果指定了环境，使用对应的环境构建命令
  if (environment !== 'prod') {
    const envBuildCommands = {
      'win': `npm run build:${environment}`,
      'win-x64': `npm run build:${environment}`,
      'win-x86': `npm run build:${environment}`,
      'win-all': `npm run build:${environment}`,
      'all': `npm run build:${environment}`
    };
    Object.assign(buildCommands, envBuildCommands);
  }
  
  const command = buildCommands[platform] || buildCommands['win-x64'];

    // 彻底禁用任何代码签名相关变量，避免触发签名流程
    const unsetEnvVars = [
      'WIN_CSC_LINK',
      'WIN_CSC_KEY_PASSWORD',
      'CSC_LINK',
      'CSC_KEY_PASSWORD',
      'CSC_NAME',
      'CSC_FOR_PULL_REQUEST'
    ];
    unsetEnvVars.forEach((k) => delete process.env[k]);
  
  try {
    log(`执行命令: ${command}`, 'blue');
    
    // 设置环境变量以禁用代码签名和相关工具，避免权限问题
    const buildEnv = {
      ...process.env,
      // 设置构建环境
      NODE_ENV: environment,
      // 禁用代码签名
      CSC_IDENTITY_AUTO_DISCOVERY: 'false',
      // 跳过代码签名工具下载
      ELECTRON_BUILDER_ALLOW_UNRESOLVED_DEPENDENCIES: 'true'
    };

    // 彻底移除可能触发签名流程的环境变量
    delete buildEnv.WIN_CSC_LINK;
    delete buildEnv.CSC_LINK;
    delete buildEnv.CSC_KEY_PASSWORD;
    delete buildEnv.WIN_CSC_KEY_PASSWORD;
    delete buildEnv.CSC_NAME;
    delete buildEnv.CSC_FOR_PULL_REQUEST;
    
    execSync(command, { 
      stdio: 'inherit',
      cwd: __dirname,
      env: buildEnv
    });
    logSuccess('构建完成！');
    
    // 显示构建结果
    showBuildResults();
    
  } catch (error) {
    logError('构建失败');
    logError(error.message);
    process.exit(1);
  }
}

/**
 * 显示构建结果
 */
function showBuildResults() {
  logStep('RESULT', '构建结果');
  
  const distPath = path.join(__dirname, 'dist');
  
  if (fs.existsSync(distPath)) {
    try {
      const files = fs.readdirSync(distPath);
      
      log('构建产物:', 'bright');
      files.forEach(file => {
        const filePath = path.join(distPath, file);
        const stats = fs.statSync(filePath);
        const size = (stats.size / 1024 / 1024).toFixed(2);
        log(`  📦 ${file} (${size} MB)`);
      });
      
      log(`\n📂 构建目录: ${distPath}`, 'green');
      
    } catch (error) {
      logWarning(`读取构建结果失败: ${error.message}`);
    }
  } else {
    logWarning('构建目录不存在');
  }
}

/**
 * 显示帮助信息
 */
function showHelp() {
  log('\n咖啡机IoT客户端 - Electron 打包工具', 'bright');
  log('\n使用方法:');
  log('  node build.js [platform] [--env environment]');
  log('\n支持的平台:');
  log('  win      - Windows (自动检测架构)');
  log('  win-x64  - Windows 64位 (默认)');
  log('  win-x86  - Windows 32位');
  log('  win-all  - Windows 所有架构');
  log('  all      - 所有平台');
  log('\n支持的环境:');
  log('  dev      - 开发环境');
  log('  test     - 测试环境');
  log('  prod     - 生产环境 (默认)');
  log('\n环境参数格式:');
  log('  --env dev        # 指定开发环境');
  log('  --env=test       # 指定测试环境');
  log('\n示例:');
  log('  node build.js                    # 构建 Windows 64位生产版本');
  log('  node build.js win-all --env dev  # 构建 Windows 所有架构开发版本');
  log('  node build.js all --env=test     # 构建所有平台测试版本');
  log('  node build.js --env prod         # 构建 Windows 64位生产版本');
}

/**
 * 主函数
 */
function main() {
  const args = process.argv.slice(2);
  
  // 显示帮助
  if (args.includes('--help') || args.includes('-h')) {
    showHelp();
    return;
  }
  
  // 解析参数
  let platform = 'win-x64';
  let environment = 'prod';
  
  // 解析命令行参数
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith('--env=')) {
      environment = arg.split('=')[1];
    } else if (arg === '--env' && i + 1 < args.length) {
      environment = args[i + 1];
      i++; // 跳过下一个参数
    } else if (!arg.startsWith('--')) {
      platform = arg;
    }
  }
  
  // 验证环境参数
  const validEnvs = ['dev', 'test', 'prod'];
  if (!validEnvs.includes(environment)) {
    logWarning(`无效的环境参数: ${environment}，使用默认环境: prod`);
    environment = 'prod';
  }
  
  log('🚀 咖啡机IoT客户端 - Electron 打包工具', 'bright');
  log(`📅 ${new Date().toLocaleString()}`);
  log(`🖥️  平台: ${platform}`);
  log(`🌍 环境: ${environment}`);
  log(`📂 工作目录: ${__dirname}`);
  
  try {
    // 执行构建流程
    checkNodeVersion();
    setupMirrors();
    
    const depsExist = checkDependencies();
    if (!depsExist) {
      installDependencies();
    }
    
    cleanBuildDir();
    build(platform, environment);
    
    log('\n🎉 打包完成！', 'green');
    
  } catch (error) {
    logError(`构建过程中发生错误: ${error.message}`);
    process.exit(1);
  }
}

// 处理未捕获的异常
process.on('uncaughtException', (error) => {
  logError(`未捕获的异常: ${error.message}`);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logError(`未处理的 Promise 拒绝: ${reason}`);
  process.exit(1);
});

// 运行主函数
if (require.main === module) {
  main();
}

module.exports = {
  checkNodeVersion,
  setupMirrors,
  checkDependencies,
  installDependencies,
  cleanBuildDir,
  build,
  showBuildResults
};