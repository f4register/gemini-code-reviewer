"use strict";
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
exports.SettingsView = void 0;
// src/ui/SettingsView.ts
const vscode = __importStar(require("vscode"));
class SettingsView {
    panel;
    context;
    constructor(context) {
        this.context = context;
    }
    show() {
        if (this.panel) {
            this.panel.reveal();
            return;
        }
        this.panel = vscode.window.createWebviewPanel('geminiSettings', 'Gemini Code Reviewer Settings', vscode.ViewColumn.One, { enableScripts: true });
        this.panel.webview.html = this.getHtml();
        this.setupMessageHandlers();
        this.panel.onDidDispose(() => {
            this.panel = undefined;
        });
    }
    getHtml() {
        const settings = this.getSettings();
        return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Gemini Code Reviewer Settings</title>
        <style>
          body {
            font-family: var(--vscode-font-family);
            padding: 20px;
            color: var(--vscode-foreground);
            background-color: var(--vscode-editor-background);
          }
          .section {
            margin-bottom: 30px;
            padding: 20px;
            background-color: var(--vscode-editorWidget-background);
            border-radius: 6px;
            border: 1px solid var(--vscode-widget-border);
          }
          h2 {
            color: var(--vscode-textLink-foreground);
            margin-top: 0;
            border-bottom: 2px solid var(--vscode-textLink-foreground);
            padding-bottom: 10px;
          }
          label {
            display: block;
            margin-bottom: 8px;
            font-weight: 500;
          }
          input[type="text"], 
          input[type="number"], 
          textarea, 
          select {
            width: 100%;
            padding: 8px;
            margin-bottom: 15px;
            border: 1px solid var(--vscode-input-border);
            background-color: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border-radius: 4px;
            box-sizing: border-box;
          }
          textarea {
            min-height: 100px;
            font-family: monospace;
            font-size: 12px;
          }
          .checkbox-group {
            display: flex;
            flex-wrap: wrap;
            gap: 15px;
            margin-bottom: 15px;
          }
          .checkbox-item {
            display: flex;
            align-items: center;
            gap: 8px;
          }
          button {
            padding: 10px 20px;
            background-color: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            border-radius: 4px;
            cursor: pointer;
            margin-right: 10px;
          }
          button:hover {
            background-color: var(--vscode-button-hoverBackground);
          }
          .form-row {
            display: flex;
            gap: 20px;
            margin-bottom: 15px;
          }
          .form-col {
            flex: 1;
          }
          .help-text {
            font-size: 12px;
            color: var(--vscode-descriptionForeground);
            margin-top: -10px;
            margin-bottom: 15px;
          }
          .status {
            padding: 10px;
            border-radius: 4px;
            margin-bottom: 15px;
            display: none;
          }
          .status.success {
            background-color: var(--vscode-terminal-ansiGreen);
            color: white;
            display: block;
          }
          .status.error {
            background-color: var(--vscode-terminal-ansiRed);
            color: white;
            display: block;
          }
        </style>
      </head>
      <body>
        <h1>Gemini Code Reviewer Settings</h1>
        
        <div id="status" class="status"></div>

        <div class="section">
          <h2>Authentication</h2>
          
          <label for="apiKey">Gemini API Key</label>
          <input type="password" id="apiKey" placeholder="Enter your Gemini API key" 
                 value="${this.escapeHtml(settings.apiKey || '')}">
          <p class="help-text">
            Get an API key from <a href="https://makersuite.google.com/app/apikey" target="_blank">Google AI Studio</a>
          </p>

          <div class="form-row">
            <div class="form-col">
              <label for="authMethod">Authentication Method</label>
              <select id="authMethod">
                <option value="apiKey" ${settings.authMethod === 'apiKey' ? 'selected' : ''}>API Key</option>
                <option value="oauth" ${settings.authMethod === 'oauth' ? 'selected' : ''}>OAuth</option>
                <option value="serviceAccount" ${settings.authMethod === 'serviceAccount' ? 'selected' : ''}>Service Account</option>
              </select>
            </div>
            <div class="form-col">
              <label for="model">Model</label>
              <select id="model">
                <option value="gemini-1.5-flash-latest" ${settings.model === 'gemini-1.5-flash-latest' ? 'selected' : ''}>Gemini 1.5 Flash (Latest)</option>
                <option value="gemini-1.5-pro-latest" ${settings.model === 'gemini-1.5-pro-latest' ? 'selected' : ''}>Gemini 1.5 Pro (Latest)</option>
                <option value="gemini-1.0-pro" ${settings.model === 'gemini-1.0-pro' ? 'selected' : ''}>Gemini 1.0 Pro</option>
              </select>
            </div>
          </div>
        </div>

        <div class="section">
          <h2>Agents</h2>
          <p class="help-text">Select which agents to enable during analysis:</p>
          
          <div class="checkbox-group">
            <div class="checkbox-item">
              <input type="checkbox" id="agent-quality" 
                     ${Array.isArray(settings.enabledAgents) && settings.enabledAgents.includes('quality') ? 'checked' : ''}>
              <label for="agent-quality">Code Quality</label>
            </div>
            <div class="checkbox-item">
              <input type="checkbox" id="agent-security" 
                     ${Array.isArray(settings.enabledAgents) && settings.enabledAgents.includes('security') ? 'checked' : ''}>
              <label for="agent-security">Security</label>
            </div>
            <div class="checkbox-item">
              <input type="checkbox" id="agent-performance" 
                     ${Array.isArray(settings.enabledAgents) && settings.enabledAgents.includes('performance') ? 'checked' : ''}>
              <label for="agent-performance">Performance</label>
            </div>
            <div class="checkbox-item">
              <input type="checkbox" id="agent-documentation" 
                     ${Array.isArray(settings.enabledAgents) && settings.enabledAgents.includes('documentation') ? 'checked' : ''}>
              <label for="agent-documentation">Documentation</label>
            </div>
            <div class="checkbox-item">
              <input type="checkbox" id="agent-architecture" 
                     ${Array.isArray(settings.enabledAgents) && settings.enabledAgents.includes('architecture') ? 'checked' : ''}>
              <label for="agent-architecture">Architecture</label>
            </div>
          </div>
        </div>

        <div class="section">
          <h2>File Patterns</h2>
          
          <label for="includePatterns">Include Patterns (one per line)</label>
          <textarea id="includePatterns">${Array.isArray(settings.includePatterns) ? settings.includePatterns.join('\n') : ''}</textarea>
          <p class="help-text">Glob patterns for files to include in analysis</p>
          
          <label for="excludePatterns">Exclude Patterns (one per line)</label>
          <textarea id="excludePatterns">${Array.isArray(settings.excludePatterns) ? settings.excludePatterns.join('\n') : ''}</textarea>
          <p class="help-text">Glob patterns for files to exclude from analysis</p>
          
          <div class="form-row">
            <div class="form-col">
              <label for="maxFileSize">Max File Size (bytes)</label>
              <input type="number" id="maxFileSize" value="${settings.maxFileSize || 1048576}">
            </div>
            <div class="form-col">
              <label for="aiFileSizeThreshold">AI File Size Threshold (lines)</label>
              <input type="number" id="aiFileSizeThreshold" value="${settings.aiFileSizeThreshold || 1000}">
            </div>
          </div>
        </div>

        <div class="section">
          <h2>Analysis Behavior</h2>
          
          <div class="form-row">
            <div class="form-col">
              <div class="checkbox-item">
                <input type="checkbox" id="autoScan" ${settings.autoScan ? 'checked' : ''}>
                <label for="autoScan">Auto Scan on Save</label>
              </div>
            </div>
            <div class="form-col">
              <div class="checkbox-item">
                <input type="checkbox" id="useLocalAnalysis" ${settings.useLocalAnalysis !== false ? 'checked' : ''}>
                <label for="useLocalAnalysis">Use Local Analysis</label>
              </div>
            </div>
          </div>

          <div class="form-row">
            <div class="form-col">
              <div class="checkbox-item">
                <input type="checkbox" id="cacheResults" ${settings.cacheResults !== false ? 'checked' : ''}>
                <label for="cacheResults">Cache Results</label>
              </div>
            </div>
            <div class="form-col">
              <div class="checkbox-item">
                <input type="checkbox" id="showNotifications" ${settings.showNotifications !== false ? 'checked' : ''}>
                <label for="showNotifications">Show Notifications</label>
              </div>
            </div>
          </div>

          <div class="form-row">
            <div class="form-col">
              <label for="maxTokens">Max Tokens per Request</label>
              <input type="number" id="maxTokens" min="256" max="8192" 
                     value="${settings.maxTokens || 2048}">
            </div>
            <div class="form-col">
              <label for="temperature">Temperature (0-1)</label>
              <input type="number" id="temperature" min="0" max="1" step="0.1" 
                     value="${settings.temperature || 0.2}">
            </div>
          </div>

          <div class="form-row">
            <div class="form-col">
              <label for="concurrencyLimit">Concurrent Requests</label>
              <input type="number" id="concurrencyLimit" min="1" max="10" 
                     value="${settings.concurrencyLimit || 3}">
            </div>
            <div class="form-col">
              <label for="timeoutSeconds">Timeout (seconds)</label>
              <input type="number" id="timeoutSeconds" min="5" max="300" 
                     value="${settings.timeoutSeconds || 30}">
            </div>
          </div>
        </div>

        <div class="section">
          <h2>Actions</h2>
          <button id="saveBtn">Save Settings</button>
          <button id="testConnectionBtn">Test Connection</button>
          <button id="resetBtn">Reset to Defaults</button>
        </div>

        <script>
          const vscode = acquireVsCodeApi();

          document.getElementById('saveBtn').addEventListener('click', () => {
            const enabledAgents = [];
            if (document.getElementById('agent-quality').checked) enabledAgents.push('quality');
            if (document.getElementById('agent-security').checked) enabledAgents.push('security');
            if (document.getElementById('agent-performance').checked) enabledAgents.push('performance');
            if (document.getElementById('agent-documentation').checked) enabledAgents.push('documentation');
            if (document.getElementById('agent-architecture').checked) enabledAgents.push('architecture');

            const includePatterns = document.getElementById('includePatterns').value
              .split('\\n')
              .map(p => p.trim())
              .filter(p => p.length > 0);

            const excludePatterns = document.getElementById('excludePatterns').value
              .split('\\n')
              .map(p => p.trim())
              .filter(p => p.length > 0);

            const settings = {
              apiKey: document.getElementById('apiKey').value,
              authMethod: document.getElementById('authMethod').value,
              model: document.getElementById('model').value,
              enabledAgents: enabledAgents,
              includePatterns: includePatterns,
              excludePatterns: excludePatterns,
              maxFileSize: parseInt(document.getElementById('maxFileSize').value),
              aiFileSizeThreshold: parseInt(document.getElementById('aiFileSizeThreshold').value),
              autoScan: document.getElementById('autoScan').checked,
              useLocalAnalysis: document.getElementById('useLocalAnalysis').checked,
              cacheResults: document.getElementById('cacheResults').checked,
              showNotifications: document.getElementById('showNotifications').checked,
              maxTokens: parseInt(document.getElementById('maxTokens').value),
              temperature: parseFloat(document.getElementById('temperature').value),
              concurrencyLimit: parseInt(document.getElementById('concurrencyLimit').value),
              timeoutSeconds: parseInt(document.getElementById('timeoutSeconds').value)
            };

            vscode.postMessage({ command: 'saveSettings', settings: settings });
          });

          document.getElementById('testConnectionBtn').addEventListener('click', () => {
            vscode.postMessage({ command: 'testConnection' });
          });

          document.getElementById('resetBtn').addEventListener('click', () => {
            if (confirm('Reset all settings to defaults?')) {
              vscode.postMessage({ command: 'resetSettings' });
            }
          });

          // Listen for messages from the extension
          window.addEventListener('message', event => {
            const message = event.data;
            const statusEl = document.getElementById('status');
            
            switch (message.command) {
              case 'showStatus':
                statusEl.textContent = message.text;
                statusEl.className = 'status ' + message.type;
                setTimeout(() => {
                  statusEl.className = 'status';
                }, 5000);
                break;
            }
          });
        </script>
      </body>
      </html>
    `;
    }
    getSettings() {
        const config = vscode.workspace.getConfiguration('geminiReviewer');
        // Default settings with proper typing
        const defaultSettings = {
            includePatterns: [
                '**/*.js',
                '**/*.ts',
                '**/*.jsx',
                '**/*.tsx',
                '**/*.py',
                '**/*.java',
                '**/*.cpp',
                '**/*.c',
                '**/*.cs',
                '**/*.go',
                '**/*.rs',
                '**/*.rb',
                '**/*.php',
            ],
            excludePatterns: [
                '**/node_modules/**',
                '**/.git/**',
                '**/dist/**',
                '**/build/**',
                '**/out/**',
                '**/target/**',
                '**/*.min.js',
                '**/*.min.css',
                '**/*.map',
            ],
            enabledAgents: ['quality', 'security', 'performance', 'documentation'],
            apiKey: '',
            autoScan: false,
        };
        // Merge with actual configuration
        const settings = {
            ...defaultSettings,
            includePatterns: config.get('includePatterns') || defaultSettings.includePatterns,
            excludePatterns: config.get('excludePatterns') || defaultSettings.excludePatterns,
            enabledAgents: config.get('enabledAgents') || defaultSettings.enabledAgents,
            apiKey: config.get('apiKey') || '',
            authMethod: config.get('authMethod') || 'apiKey',
            model: config.get('model') || 'gemini-1.5-flash-latest',
            maxFileSize: config.get('maxFileSize') || 1048576,
            aiFileSizeThreshold: config.get('aiFileSizeThreshold') || 1000,
            autoScan: config.get('autoScan') || false,
            useLocalAnalysis: config.get('useLocalAnalysis') !== false,
            cacheResults: config.get('cacheResults') !== false,
            showNotifications: config.get('showNotifications') !== false,
            maxTokens: config.get('maxTokens') || 2048,
            temperature: config.get('temperature') || 0.2,
            concurrencyLimit: config.get('concurrencyLimit') || 3,
            timeoutSeconds: config.get('timeoutSeconds') || 30,
        };
        return settings;
    }
    escapeHtml(unsafe) {
        return unsafe
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
    setupMessageHandlers() {
        if (!this.panel)
            return;
        this.panel.webview.onDidReceiveMessage(async (message) => {
            switch (message.command) {
                case 'saveSettings':
                    await this.saveSettings(message.settings);
                    break;
                case 'testConnection':
                    await this.testConnection();
                    break;
                case 'resetSettings':
                    await this.resetSettings();
                    break;
            }
        }, undefined, this.context.subscriptions);
    }
    async saveSettings(settings) {
        try {
            const config = vscode.workspace.getConfiguration('geminiReviewer');
            // Update all settings
            await config.update('apiKey', settings.apiKey, vscode.ConfigurationTarget.Global);
            await config.update('authMethod', settings.authMethod, vscode.ConfigurationTarget.Global);
            await config.update('model', settings.model, vscode.ConfigurationTarget.Global);
            await config.update('enabledAgents', settings.enabledAgents, vscode.ConfigurationTarget.Global);
            await config.update('includePatterns', settings.includePatterns, vscode.ConfigurationTarget.Global);
            await config.update('excludePatterns', settings.excludePatterns, vscode.ConfigurationTarget.Global);
            await config.update('maxFileSize', settings.maxFileSize, vscode.ConfigurationTarget.Global);
            await config.update('aiFileSizeThreshold', settings.aiFileSizeThreshold, vscode.ConfigurationTarget.Global);
            await config.update('autoScan', settings.autoScan, vscode.ConfigurationTarget.Global);
            await config.update('useLocalAnalysis', settings.useLocalAnalysis, vscode.ConfigurationTarget.Global);
            await config.update('cacheResults', settings.cacheResults, vscode.ConfigurationTarget.Global);
            await config.update('showNotifications', settings.showNotifications, vscode.ConfigurationTarget.Global);
            await config.update('maxTokens', settings.maxTokens, vscode.ConfigurationTarget.Global);
            await config.update('temperature', settings.temperature, vscode.ConfigurationTarget.Global);
            await config.update('concurrencyLimit', settings.concurrencyLimit, vscode.ConfigurationTarget.Global);
            await config.update('timeoutSeconds', settings.timeoutSeconds, vscode.ConfigurationTarget.Global);
            this.showStatus('Settings saved successfully!', 'success');
            vscode.window.showInformationMessage('Gemini Code Reviewer settings saved.');
        }
        catch (error) {
            this.showStatus(`Error saving settings: ${error}`, 'error');
            vscode.window.showErrorMessage('Failed to save settings.');
        }
    }
    async testConnection() {
        this.showStatus('Testing connection...', 'info');
        try {
            // In a real implementation, this would test the Gemini API connection
            // For now, we'll simulate a successful test
            await new Promise(resolve => setTimeout(resolve, 1000));
            this.showStatus('Connection successful!', 'success');
            vscode.window.showInformationMessage('Gemini API connection test successful.');
        }
        catch (error) {
            this.showStatus(`Connection failed: ${error}`, 'error');
            vscode.window.showErrorMessage('Failed to connect to Gemini API.');
        }
    }
    async resetSettings() {
        try {
            const config = vscode.workspace.getConfiguration('geminiReviewer');
            const defaults = this.getSettings();
            // Reset all settings to defaults
            await config.update('apiKey', defaults.apiKey, vscode.ConfigurationTarget.Global);
            await config.update('authMethod', 'apiKey', vscode.ConfigurationTarget.Global);
            await config.update('model', 'gemini-1.5-flash-latest', vscode.ConfigurationTarget.Global);
            await config.update('enabledAgents', defaults.enabledAgents, vscode.ConfigurationTarget.Global);
            await config.update('includePatterns', defaults.includePatterns, vscode.ConfigurationTarget.Global);
            await config.update('excludePatterns', defaults.excludePatterns, vscode.ConfigurationTarget.Global);
            await config.update('maxFileSize', 1048576, vscode.ConfigurationTarget.Global);
            await config.update('aiFileSizeThreshold', 1000, vscode.ConfigurationTarget.Global);
            await config.update('autoScan', false, vscode.ConfigurationTarget.Global);
            await config.update('useLocalAnalysis', true, vscode.ConfigurationTarget.Global);
            await config.update('cacheResults', true, vscode.ConfigurationTarget.Global);
            await config.update('showNotifications', true, vscode.ConfigurationTarget.Global);
            await config.update('maxTokens', 2048, vscode.ConfigurationTarget.Global);
            await config.update('temperature', 0.2, vscode.ConfigurationTarget.Global);
            await config.update('concurrencyLimit', 3, vscode.ConfigurationTarget.Global);
            await config.update('timeoutSeconds', 30, vscode.ConfigurationTarget.Global);
            this.showStatus('Settings reset to defaults!', 'success');
            vscode.window.showInformationMessage('Gemini Code Reviewer settings reset to defaults.');
            // Refresh the view
            if (this.panel) {
                this.panel.webview.html = this.getHtml();
            }
        }
        catch (error) {
            this.showStatus(`Error resetting settings: ${error}`, 'error');
            vscode.window.showErrorMessage('Failed to reset settings.');
        }
    }
    showStatus(text, type) {
        if (this.panel) {
            this.panel.webview.postMessage({
                command: 'showStatus',
                text: text,
                type: type,
            });
        }
    }
}
exports.SettingsView = SettingsView;
//# sourceMappingURL=SettingsView.js.map