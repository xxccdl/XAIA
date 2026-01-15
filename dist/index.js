#!/usr/bin/env node
"use strict";
// ============================================
// XAIA - xxccdl-ai-coding-agent
// Main Entry Point
// ============================================
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const commander_1 = require("commander");
const core_1 = require("./core");
const config_1 = require("./config");
const logger_1 = require("./utils/logger");
const chalk_1 = __importDefault(require("chalk"));
const program = new commander_1.Command();
// ASCII Art Banner
const BANNER = chalk_1.default.blue(`
██╗  ██╗ █████╗ ██╗ █████╗ 
╚██╗██╔╝██╔══██╗██║██╔══██╗
 ╚███╔╝ ███████║██║███████║
 ██╔██╗ ██╔══██║██║██╔══██║
██╔╝ ██╗██║  ██║██║██║  ██║
╚═╝  ╚═╝╚═╝  ╚═╝╚═╝╚═╝  ╚═╝
`);
program
    .name('xaia')
    .description('XAIA v1.2(ver.067) - Advanced AI Coding Agent with Enhanced Intelligence')
    .version('1.2.067');
program
    .command('start')
    .alias('s')
    .description('Start the XAIA interactive terminal')
    .option('-d, --debug', 'Enable debug mode')
    .option('-w, --working-dir <path>', 'Set working directory')
    .action(async (options) => {
    if (options.debug) {
        logger_1.logger.setLevel(logger_1.LogLevel.DEBUG);
    }
    if (options.workingDir) {
        process.chdir(options.workingDir);
    }
    try {
        // Start terminal mode
        await core_1.coreEngine.initialize();
        await core_1.coreEngine.start();
    }
    catch (error) {
        console.error(chalk_1.default.red('Failed to start XAIA:'), error);
        process.exit(1);
    }
});
program
    .command('setup')
    .description('Run the setup wizard')
    .action(async () => {
    console.log(BANNER);
    console.log(chalk_1.default.cyan('Running XAIA Setup Wizard...\n'));
    try {
        await config_1.configManager.initialize();
        const { setupWizard } = await Promise.resolve().then(() => __importStar(require('./ui/SetupWizard')));
        const config = await setupWizard.run();
        config_1.configManager.setAIModel(config);
        await config_1.configManager.save();
        console.log(chalk_1.default.green('\nSetup completed successfully!'));
        console.log(chalk_1.default.cyan('Run `xaia start` to begin using XAIA.'));
    }
    catch (error) {
        console.error(chalk_1.default.red('Setup cancelled or failed.'));
        process.exit(1);
    }
});
program
    .command('config')
    .description('Show or modify configuration')
    .option('-s, --show', 'Show current configuration')
    .option('-r, --reset', 'Reset configuration to defaults')
    .action(async (options) => {
    await config_1.configManager.initialize();
    if (options.reset) {
        const { existsSync, unlinkSync } = await Promise.resolve().then(() => __importStar(require('fs')));
        const configPath = config_1.configManager.getConfigDir() + '/config.json';
        if (existsSync(configPath)) {
            unlinkSync(configPath);
            console.log(chalk_1.default.green('Configuration reset. Run `xaia setup` to reconfigure.'));
        }
        return;
    }
    // Default: show config
    const config = config_1.configManager.get();
    console.log(chalk_1.default.cyan('Current Configuration:'));
    console.log(chalk_1.default.gray('─'.repeat(40)));
    console.log(chalk_1.default.yellow('AI Model:'));
    console.log(`  Name: ${config.aiModel.name}`);
    console.log(`  Model: ${config.aiModel.model}`);
    console.log(`  Base URL: ${config.aiModel.baseUrl}`);
    console.log(`  API Key: ${config.aiModel.apiKey ? '****' + config.aiModel.apiKey.slice(-4) : 'Not set'}`);
    console.log(chalk_1.default.yellow('\nPlugins:'));
    if (config.plugins.length === 0) {
        console.log('  No plugins installed');
    }
    else {
        config.plugins.forEach(p => {
            console.log(`  - ${p.name} (${p.enabled ? 'enabled' : 'disabled'})`);
        });
    }
    console.log(chalk_1.default.yellow('\nOther Settings:'));
    console.log(`  Shell: ${config.shell}`);
    console.log(`  Theme: ${config.theme}`);
    console.log(`  Working Directory: ${config.workingDirectory}`);
});
program
    .command('run <command...>')
    .description('Execute a single command with AI assistance')
    .action(async (commandArgs) => {
    const input = commandArgs.join(' ');
    console.log(chalk_1.default.cyan(`Processing: ${input}\n`));
    try {
        await config_1.configManager.initialize();
        if (config_1.configManager.isFirstRun()) {
            console.log(chalk_1.default.yellow('First run detected. Please run `xaia setup` first.'));
            process.exit(1);
        }
        const { AIAgent } = await Promise.resolve().then(() => __importStar(require('./ai')));
        const agent = new AIAgent();
        await agent.initialize(config_1.configManager.getAIModel());
        const response = await agent.chat(input);
        console.log(chalk_1.default.green('XAIA: ') + response.content);
    }
    catch (error) {
        console.error(chalk_1.default.red('Error:'), error);
        process.exit(1);
    }
});
program
    .command('version')
    .description('Show version information')
    .action(() => {
    console.log(BANNER);
    console.log(chalk_1.default.cyan('XAIA v1.2(ver.067) - Advanced AI Coding Agent'));
    console.log(chalk_1.default.gray('Version: 1.2.067'));
    console.log(chalk_1.default.gray('Node.js: ' + process.version));
    console.log(chalk_1.default.gray('Platform: ' + process.platform));
    console.log(chalk_1.default.gray('\nEnhanced Features:'));
    console.log(chalk_1.default.gray('  • Advanced reasoning capabilities'));
    console.log(chalk_1.default.gray('  • Improved error recovery with auto-retry'));
    console.log(chalk_1.default.gray('  • Optimized token management'));
    console.log(chalk_1.default.gray('  • Better complex task handling'));
});
// Default command (no args) - show help
if (process.argv.length === 2) {
    console.log(BANNER);
    console.log(chalk_1.default.cyan('Welcome to XAIA v1.2(ver.067) - Advanced AI Coding Agent!\n'));
    program.help();
}
// Parse arguments
program.parse();
//# sourceMappingURL=index.js.map