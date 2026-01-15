// ============================================
// Setup Wizard - First-time configuration
// ============================================

import * as blessed from 'blessed';
import { EventEmitter } from 'events';
import { AI_MODELS } from '../ai/AIAdapter';
import { AIModelConfig } from '../types';

export class SetupWizard extends EventEmitter {
  private screen: blessed.Widgets.Screen | null = null;
  private currentStep = 0;
  private config: Partial<AIModelConfig> = {};

  async run(): Promise<AIModelConfig> {
    return new Promise((resolve, reject) => {
      this.screen = blessed.screen({
        smartCSR: true,
        title: 'XAIA Setup',
        fullUnicode: true,
      });

      this.showModelSelection(resolve);

      this.screen.key(['escape', 'C-c'], () => {
        this.screen?.destroy();
        reject(new Error('Setup cancelled'));
      });
    });
  }

  private showModelSelection(resolve: (config: AIModelConfig) => void): void {
    if (!this.screen) return;

    const box = blessed.box({
      parent: this.screen,
      top: 'center',
      left: 'center',
      width: '80%',
      height: '80%',
      border: {
        type: 'line',
      },
      style: {
        border: {
          fg: 'blue',
        },
        bg: 'black',
      },
      label: ' XAIA Setup Wizard ',
      tags: true,
    });

    const title = blessed.text({
      parent: box,
      top: 2,
      left: 'center',
      content: '{cyan-fg}Select your AI Model{/cyan-fg}',
      tags: true,
    });

    const modelList = blessed.list({
      parent: box,
      top: 5,
      left: 2,
      width: '96%',
      height: 10,
      items: Object.keys(AI_MODELS).map(name => {
        const model = AI_MODELS[name];
        return `${name} - ${model.model}`;
      }),
      style: {
        selected: {
          bg: 'blue',
          fg: 'white',
        },
        item: {
          fg: 'white',
        },
      },
      keys: true,
      mouse: true,
      border: {
        type: 'line',
      },
    });

    modelList.focus();

    modelList.on('select', (item: blessed.Widgets.BlessedElement, index: number) => {
      const modelName = Object.keys(AI_MODELS)[index];
      this.config = { ...AI_MODELS[modelName] };
      box.destroy();
      this.showAPIKeyInput(resolve);
    });

    this.screen.render();
  }

  private showAPIKeyInput(resolve: (config: AIModelConfig) => void): void {
    if (!this.screen) return;

    const box = blessed.box({
      parent: this.screen,
      top: 'center',
      left: 'center',
      width: '80%',
      height: '50%',
      border: {
        type: 'line',
      },
      style: {
        border: {
          fg: 'blue',
        },
        bg: 'black',
      },
      label: ' API Key Configuration ',
      tags: true,
    });

    blessed.text({
      parent: box,
      top: 2,
      left: 2,
      content: `{cyan-fg}Enter your API key for ${this.config.name}:{/cyan-fg}`,
      tags: true,
    });

    const input = blessed.textbox({
      parent: box,
      top: 5,
      left: 2,
      width: '96%',
      height: 3,
      border: {
        type: 'line',
      },
      style: {
        border: {
          fg: 'green',
        },
        fg: 'white',
      },
      censor: true,
      inputOnFocus: true,
    });

    input.focus();

    input.on('submit', (value: string) => {
      if (value.trim()) {
        this.config.apiKey = value.trim();
        this.screen?.destroy();
        
        const finalConfig: AIModelConfig = {
          name: this.config.name || 'custom',
          apiKey: this.config.apiKey || '',
          baseUrl: this.config.baseUrl || '',
          model: this.config.model || '',
          maxTokens: this.config.maxTokens || 4096,
          temperature: this.config.temperature || 0.7,
        };

        resolve(finalConfig);
      }
    });

    this.screen.render();
  }
}

export const setupWizard = new SetupWizard();
