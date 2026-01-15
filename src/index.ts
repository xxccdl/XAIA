#!/usr/bin/env node
// ============================================
// XAIA - xxccdl-ai-coding-agent
// Main Entry Point
// ============================================

import { Command } from 'commander';
import { coreEngine } from './core';
import { configManager } from './config';
import { logger, LogLevel } from './utils/logger';
import chalk from 'chalk';

const program = new Command();

// ASCII Art Banner
const BANNER = chalk.blue(`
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
      logger.setLevel(LogLevel.DEBUG);
    }

    if (options.workingDir) {
      process.chdir(options.workingDir);
    }

    try {
      // Start terminal mode
      await coreEngine.initialize();
      await coreEngine.start();
    } catch (error) {
      console.error(chalk.red('Failed to start XAIA:'), error);
      process.exit(1);
    }
  });

program
  .command('setup')
  .description('Run the setup wizard')
  .action(async () => {
    console.log(BANNER);
    console.log(chalk.cyan('Running XAIA Setup Wizard...\n'));
    
    try {
      await configManager.initialize();
      const { setupWizard } = await import('./ui/SetupWizard');
      const config = await setupWizard.run();
      configManager.setAIModel(config);
      await configManager.save();
      console.log(chalk.green('\nSetup completed successfully!'));
      console.log(chalk.cyan('Run `xaia start` to begin using XAIA.'));
    } catch (error) {
      console.error(chalk.red('Setup cancelled or failed.'));
      process.exit(1);
    }
  });

program
  .command('config')
  .description('Show or modify configuration')
  .option('-s, --show', 'Show current configuration')
  .option('-r, --reset', 'Reset configuration to defaults')
  .action(async (options) => {
    await configManager.initialize();

    if (options.reset) {
      const { existsSync, unlinkSync } = await import('fs');
      const configPath = configManager.getConfigDir() + '/config.json';
      if (existsSync(configPath)) {
        unlinkSync(configPath);
        console.log(chalk.green('Configuration reset. Run `xaia setup` to reconfigure.'));
      }
      return;
    }

    // Default: show config
    const config = configManager.get();
    console.log(chalk.cyan('Current Configuration:'));
    console.log(chalk.gray('─'.repeat(40)));
    console.log(chalk.yellow('AI Model:'));
    console.log(`  Name: ${config.aiModel.name}`);
    console.log(`  Model: ${config.aiModel.model}`);
    console.log(`  Base URL: ${config.aiModel.baseUrl}`);
    console.log(`  API Key: ${config.aiModel.apiKey ? '****' + config.aiModel.apiKey.slice(-4) : 'Not set'}`);
    console.log(chalk.yellow('\nPlugins:'));
    if (config.plugins.length === 0) {
      console.log('  No plugins installed');
    } else {
      config.plugins.forEach(p => {
        console.log(`  - ${p.name} (${p.enabled ? 'enabled' : 'disabled'})`);
      });
    }
    console.log(chalk.yellow('\nOther Settings:'));
    console.log(`  Shell: ${config.shell}`);
    console.log(`  Theme: ${config.theme}`);
    console.log(`  Working Directory: ${config.workingDirectory}`);
  });

program
  .command('run <command...>')
  .description('Execute a single command with AI assistance')
  .action(async (commandArgs) => {
    const input = commandArgs.join(' ');
    console.log(chalk.cyan(`Processing: ${input}\n`));
    
    try {
      await configManager.initialize();
      
      if (configManager.isFirstRun()) {
        console.log(chalk.yellow('First run detected. Please run `xaia setup` first.'));
        process.exit(1);
      }

      const { AIAgent } = await import('./ai');
      const agent = new AIAgent();
      await agent.initialize(configManager.getAIModel());
      
      const response = await agent.chat(input);
      console.log(chalk.green('XAIA: ') + response.content);
    } catch (error) {
      console.error(chalk.red('Error:'), error);
      process.exit(1);
    }
  });

program
  .command('version')
  .description('Show version information')
  .action(() => {
    console.log(BANNER);
    console.log(chalk.cyan('XAIA v1.2(ver.067) - Advanced AI Coding Agent'));
    console.log(chalk.gray('Version: 1.2.067'));
    console.log(chalk.gray('Node.js: ' + process.version));
    console.log(chalk.gray('Platform: ' + process.platform));
    console.log(chalk.gray('\nEnhanced Features:'));
    console.log(chalk.gray('  • Advanced reasoning capabilities'));
    console.log(chalk.gray('  • Improved error recovery with auto-retry'));
    console.log(chalk.gray('  • Optimized token management'));
    console.log(chalk.gray('  • Better complex task handling'));
  });

// Default command (no args) - show help
if (process.argv.length === 2) {
  console.log(BANNER);
  console.log(chalk.cyan('Welcome to XAIA v1.2(ver.067) - Advanced AI Coding Agent!\n'));
  program.help();
}

// Parse arguments
program.parse();
