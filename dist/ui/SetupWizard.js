"use strict";
// ============================================
// Setup Wizard - First-time configuration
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupWizard = exports.SetupWizard = void 0;
const blessed = __importStar(require("blessed"));
const events_1 = require("events");
const AIAdapter_1 = require("../ai/AIAdapter");
class SetupWizard extends events_1.EventEmitter {
    screen = null;
    currentStep = 0;
    config = {};
    async run() {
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
    showModelSelection(resolve) {
        if (!this.screen)
            return;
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
            items: Object.keys(AIAdapter_1.AI_MODELS).map(name => {
                const model = AIAdapter_1.AI_MODELS[name];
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
        modelList.on('select', (item, index) => {
            const modelName = Object.keys(AIAdapter_1.AI_MODELS)[index];
            this.config = { ...AIAdapter_1.AI_MODELS[modelName] };
            box.destroy();
            this.showAPIKeyInput(resolve);
        });
        this.screen.render();
    }
    showAPIKeyInput(resolve) {
        if (!this.screen)
            return;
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
        input.on('submit', (value) => {
            if (value.trim()) {
                this.config.apiKey = value.trim();
                this.screen?.destroy();
                const finalConfig = {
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
exports.SetupWizard = SetupWizard;
exports.setupWizard = new SetupWizard();
//# sourceMappingURL=SetupWizard.js.map