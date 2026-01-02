// src/extension.ts
import * as vscode from 'vscode';
import { AgentManager } from './managers/AgentManager';
import { ReviewPanel } from './ui/ReviewPanel';
import { ProjectScanner } from './managers/ProjectScanner';
import { AuthService } from './services/AuthService';
import { SettingsView } from './ui/SettingsView';
import { DeepSeekService } from './services/DeepSeekService';
import { DeepSeekAgentManager } from './managers/DeepSeekAgentManager';
import * as path from 'path';

export class GeminiCodeReviewer {
  private static instance: GeminiCodeReviewer;
  private agentManager: AgentManager;
  private deepSeekAgentManager: DeepSeekAgentManager | null = null;
  private reviewPanel: ReviewPanel;
  private scanner: ProjectScanner;
  private authService: AuthService;
  private settingsView: SettingsView;
  private deepSeekService: DeepSeekService;
  private statusBar: vscode.StatusBarItem;
  private results: Map<string, any> = new Map();
  private context: vscode.ExtensionContext;
  private currentAiService: 'gemini' | 'deepseek' = 'gemini';

  private constructor(context: vscode.ExtensionContext) {
    this.context = context;
    this.agentManager = new AgentManager(context);
    this.reviewPanel = ReviewPanel.getInstance(context);
    this.scanner = new ProjectScanner();
    this.authService = AuthService.getInstance(context);
    this.settingsView = new SettingsView(context);
    this.deepSeekService = DeepSeekService.getInstance();

    this.statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    this.statusBar.tooltip = 'AI Code Reviewer';

    this.registerCommands(context);
    this.setupEventListeners();
    this.initializeExtension();
  }

  static init(context: vscode.ExtensionContext): GeminiCodeReviewer {
    if (!GeminiCodeReviewer.instance) {
      GeminiCodeReviewer.instance = new GeminiCodeReviewer(context);
    }
    return GeminiCodeReviewer.instance;
  }

  private async initializeExtension(): Promise<void> {
    try {
      // Initialize services based on configuration
      const config = vscode.workspace.getConfiguration('geminiReviewer');
      this.currentAiService = config.get<string>('aiService', 'gemini') as 'gemini' | 'deepseek';

      if (this.currentAiService === 'gemini') {
        // Initialize Gemini services
        await this.authService.initialize();
        this.statusBar.text = '$(check) Gemini Ready';
      } else {
        // Initialize DeepSeek services
        await this.initializeDeepSeek();
        this.statusBar.text = '$(check) DeepSeek Ready';
      }

      this.statusBar.show();
      console.log(
        `${this.currentAiService === 'gemini' ? 'Gemini' : 'DeepSeek'} Code Reviewer extension initialized successfully`
      );
    } catch (error) {
      console.error('Failed to initialize extension:', error);
      this.statusBar.text = '$(error) AI Error';
      this.statusBar.show();
    }
  }

  private async initializeDeepSeek(): Promise<void> {
    try {
      const config = vscode.workspace.getConfiguration('deepseekReviewer');
      const projectId = config.get<string>('projectId');
      const region = config.get<string>('region', 'global');
      const enabled = config.get<boolean>('enabled', false);

      if (!enabled) {
        vscode.window.showInformationMessage(
          'DeepSeek AI is disabled. Enable it in settings to use.'
        );
        return;
      }

      if (!projectId) {
        const response = await vscode.window.showWarningMessage(
          'DeepSeek project ID not configured. Please set it in settings.',
          'Open Settings',
          'Cancel'
        );

        if (response === 'Open Settings') {
          await vscode.commands.executeCommand('workbench.action.openSettings', 'deepseekReviewer');
        }
        return;
      }

      await this.deepSeekService.initialize(projectId, region);

      // Test connection
      const isConnected = await this.deepSeekService.testConnection();
      if (isConnected) {
        console.log('DeepSeek service initialized successfully');

        // Initialize DeepSeek agent manager
        this.deepSeekAgentManager = new DeepSeekAgentManager(this.context);

        vscode.window
          .showInformationMessage('DeepSeek AI service connected successfully', 'Test Analysis')
          .then(selection => {
            if (selection === 'Test Analysis') {
              vscode.commands.executeCommand('gemini-reviewer.testConnection');
            }
          });
      } else {
        vscode.window.showErrorMessage('Failed to connect to DeepSeek service');
      }
    } catch (error: any) {
      console.error('Failed to initialize DeepSeek:', error);
      vscode.window.showErrorMessage(`DeepSeek initialization failed: ${error.message}`);
    }
  }

  private registerCommands(context: vscode.ExtensionContext) {
    // Core commands
    context.subscriptions.push(
      vscode.commands.registerCommand(
        'gemini-reviewer.scanProject',
        async () => await this.scanProject()
      ),
      vscode.commands.registerCommand(
        'gemini-reviewer.scanFile',
        async (uri?: vscode.Uri) => await this.scanFile(uri)
      ),
      vscode.commands.registerCommand('gemini-reviewer.showResults', () => this.reviewPanel.show()),
      vscode.commands.registerCommand('gemini-reviewer.openSettings', () =>
        this.settingsView.show()
      ),
      vscode.commands.registerCommand(
        'gemini-reviewer.testConnection',
        async () => await this.testConnection()
      ),
      vscode.commands.registerCommand(
        'gemini-reviewer.authenticate',
        async () => await this.authenticate()
      ),
      vscode.commands.registerCommand(
        'gemini-reviewer.clearCache',
        async () => await this.clearCache()
      ),
      vscode.commands.registerCommand(
        'gemini-reviewer.exportResults',
        async () => await this.exportResults()
      ),
      vscode.commands.registerCommand('gemini-reviewer.showLogs', () => this.showLogs()),
      vscode.commands.registerCommand('gemini-reviewer.toggleAutoScan', () =>
        this.toggleAutoScan()
      ),
      vscode.commands.registerCommand(
        'gemini-reviewer.switchAIService',
        async () => await this.switchAIService()
      ),
      vscode.commands.registerCommand(
        'gemini-reviewer.deepseekTest',
        async () => await this.deepseekTest()
      )
    );

    // Issue tree commands (same as before)
    context.subscriptions.push(
      vscode.commands.registerCommand(
        'gemini-reviewer.issueTree.dismiss',
        async (issue: any) => await this.dismissIssue(issue)
      ),
      vscode.commands.registerCommand(
        'gemini-reviewer.issueTree.undismiss',
        async (issue: any) => await this.undismissIssue(issue)
      ),
      vscode.commands.registerCommand(
        'gemini-reviewer.issueTree.applyFix',
        async (issue: any) => await this.applyIssueFix(issue)
      ),
      vscode.commands.registerCommand(
        'gemini-reviewer.issueTree.copyMessage',
        async (issue: any) => await this.copyIssueMessage(issue)
      ),
      vscode.commands.registerCommand('gemini-reviewer.issueTree.refresh', () =>
        this.refreshResultsView()
      ),
      vscode.commands.registerCommand('gemini-reviewer.issueTree.filterByType', (type: string) =>
        this.filterResultsByType(type)
      ),
      vscode.commands.registerCommand('gemini-reviewer.issueTree.clearFilters', () =>
        this.clearResultsFilters()
      )
    );
  }

  private setupEventListeners() {
    // Auto-scan on save
    vscode.workspace.onDidSaveTextDocument(async document => {
      if (this.getConfig<boolean>('autoScan')) {
        await this.scanFile(document.uri);
      }
    });

    // Update status on configuration changes
    vscode.workspace.onDidChangeConfiguration(event => {
      if (event.affectsConfiguration('geminiReviewer')) {
        const newAiService = vscode.workspace
          .getConfiguration('geminiReviewer')
          .get<string>('aiService', 'gemini') as 'gemini' | 'deepseek';

        if (newAiService !== this.currentAiService) {
          this.currentAiService = newAiService;
          this.initializeExtension();
        } else {
          this.updateStatusBar();
        }
      }

      if (event.affectsConfiguration('deepseekReviewer')) {
        // Re-initialize DeepSeek if settings changed
        if (this.currentAiService === 'deepseek') {
          this.initializeDeepSeek();
        }
      }
    });
  }

  private async scanProject(): Promise<void> {
    if (this.currentAiService === 'gemini') {
      if (!(await this.validateAuthentication())) {
        return;
      }
    } else if (this.currentAiService === 'deepseek') {
      if (!this.deepSeekAgentManager) {
        vscode.window
          .showWarningMessage(
            'DeepSeek service not initialized. Please configure DeepSeek settings.',
            'Open Settings'
          )
          .then(selection => {
            if (selection === 'Open Settings') {
              this.settingsView.show();
            }
          });
        return;
      }
    }

    this.statusBar.text = '$(sync~spin) Scanning project...';
    this.statusBar.show();

    try {
      // Scan project and get files with content
      const scanResult = await this.scanner.scanProject();

      // Read content for each file
      const filesWithContent: Array<{ path: string; content: string }> = [];

      for (const file of scanResult.files) {
        try {
          if (file.size > this.getConfig<number>('maxFileSize')) {
            vscode.window.showWarningMessage(
              `Skipping ${file.relativePath}: file too large (${file.size} bytes)`
            );
            continue;
          }

          const content = await this.scanner.getFileContent(file.path);
          filesWithContent.push({
            path: file.path,
            content: content,
          });
        } catch (error) {
          console.warn(`Failed to read file ${file.path}:`, error);
        }
      }

      if (filesWithContent.length === 0) {
        vscode.window.showInformationMessage('No files to analyze');
        return;
      }

      // Show progress
      const progressOptions = {
        location: vscode.ProgressLocation.Notification,
        title: `Analyzing Project with ${this.currentAiService === 'gemini' ? 'Gemini' : 'DeepSeek'}`,
        cancellable: true,
      };

      await vscode.window.withProgress(progressOptions, async (progress, token) => {
        token.onCancellationRequested(() => {
          console.log('Analysis cancelled by user');
        });

        progress.report({ message: 'Analyzing files...', increment: 0 });

        // Analyze the files
        let results;
        if (this.currentAiService === 'gemini') {
          results = await this.agentManager.analyzeProject(filesWithContent);
        } else {
          results = await this.deepSeekAgentManager!.analyzeProject(filesWithContent);
        }

        this.results = results;
        this.reviewPanel.updateResults(results);

        // Show completion notification
        if (this.getConfig<boolean>('showNotifications')) {
          const totalIssues = this.getTotalIssueCount();
          const message =
            totalIssues > 0
              ? `Found ${totalIssues} issues in ${filesWithContent.length} files`
              : 'No issues found in project';

          vscode.window.showInformationMessage(message, 'View Results').then(selection => {
            if (selection === 'View Results') {
              this.reviewPanel.show();
            }
          });
        }
      });

      this.statusBar.text = `$(check) ${this.currentAiService === 'gemini' ? 'Gemini' : 'DeepSeek'} Scan complete`;
    } catch (error: any) {
      vscode.window.showErrorMessage(`Scan failed: ${error.message}`);
      this.statusBar.text = '$(error) Scan failed';
    } finally {
      setTimeout(() => this.statusBar.hide(), 3000);
    }
  }

  private async scanFile(uri?: vscode.Uri): Promise<void> {
    if (this.currentAiService === 'gemini') {
      if (!(await this.validateAuthentication())) {
        return;
      }
    } else if (this.currentAiService === 'deepseek') {
      if (!this.deepSeekAgentManager) {
        vscode.window
          .showWarningMessage(
            'DeepSeek service not initialized. Please configure DeepSeek settings.',
            'Open Settings'
          )
          .then(selection => {
            if (selection === 'Open Settings') {
              this.settingsView.show();
            }
          });
        return;
      }
    }

    const targetUri = uri || vscode.window.activeTextEditor?.document.uri;
    if (!targetUri) {
      vscode.window.showWarningMessage('No active editor found');
      return;
    }

    this.statusBar.text = `$(sync~spin) ${this.currentAiService === 'gemini' ? 'Gemini' : 'DeepSeek'} Analyzing...`;
    this.statusBar.show();

    try {
      // Get file content
      const fileContent = await vscode.workspace.fs.readFile(targetUri);
      const content = new TextDecoder().decode(fileContent);

      // Check file size
      if (content.length > this.getConfig<number>('maxFileSize')) {
        vscode.window.showWarningMessage(
          `File too large (${content.length} bytes). Maximum size is ${this.getConfig<number>('maxFileSize')} bytes.`
        );
        return;
      }

      // Analyze the file
      let results;
      if (this.currentAiService === 'gemini') {
        results = await this.agentManager.analyzeFile(targetUri.fsPath, content);
      } else {
        results = await this.deepSeekAgentManager!.analyzeFile(targetUri.fsPath, content);
      }

      this.results.set(targetUri.fsPath, results);
      this.reviewPanel.updateFileResults(targetUri.fsPath, results);

      // Show notification if enabled
      if (this.getConfig<boolean>('showNotifications')) {
        const totalIssues = Object.values(results as Record<string, any>).reduce(
          (sum: number, result: any) =>
            sum + (result.issues && Array.isArray(result.issues) ? result.issues.length : 0),
          0
        );

        if (totalIssues > 0) {
          vscode.window
            .showInformationMessage(
              `Found ${totalIssues} issues in ${path.basename(targetUri.fsPath)}`,
              'View Results'
            )
            .then(selection => {
              if (selection === 'View Results') {
                this.reviewPanel.show();
              }
            });
        } else {
          vscode.window.showInformationMessage('No issues found in file');
        }
      }

      this.statusBar.text = `$(check) ${this.currentAiService === 'gemini' ? 'Gemini' : 'DeepSeek'} Analysis complete`;
    } catch (error: any) {
      vscode.window.showErrorMessage(`Analysis failed: ${error.message}`);
      this.statusBar.text = '$(error) Analysis failed';
    } finally {
      setTimeout(() => this.statusBar.hide(), 3000);
    }
  }

  private async testConnection(): Promise<void> {
    try {
      this.statusBar.text = '$(sync~spin) Testing connection...';
      this.statusBar.show();

      let isConnected = false;
      let serviceName = '';

      if (this.currentAiService === 'gemini') {
        serviceName = 'Gemini';
        isConnected = await this.authService.authenticate();
      } else {
        serviceName = 'DeepSeek';
        isConnected = this.deepSeekService ? await this.deepSeekService.testConnection() : false;
      }

      if (isConnected) {
        vscode.window
          .showInformationMessage(
            `✅ Successfully connected to ${serviceName} API`,
            'Open Settings'
          )
          .then(selection => {
            if (selection === 'Open Settings') {
              this.settingsView.show();
            }
          });
        this.statusBar.text = '$(check) Connected';
      } else {
        vscode.window
          .showWarningMessage(
            `Failed to authenticate with ${serviceName} API. Please check your configuration.`,
            'Open Settings'
          )
          .then(selection => {
            if (selection === 'Open Settings') {
              this.settingsView.show();
            }
          });
        this.statusBar.text = '$(error) Connection failed';
      }
    } catch (error: any) {
      vscode.window.showErrorMessage(`Connection test failed: ${error.message}`);
      this.statusBar.text = '$(error) Connection failed';
    } finally {
      setTimeout(() => this.statusBar.hide(), 3000);
    }
  }

  private async authenticate(): Promise<void> {
    try {
      if (this.currentAiService === 'gemini') {
        const isAuthenticated = await this.authService.authenticate();

        if (isAuthenticated) {
          vscode.window.showInformationMessage('Successfully authenticated with Gemini API');
          this.updateStatusBar();
        }
      } else {
        vscode.window.showInformationMessage(
          'DeepSeek uses Google Cloud authentication. Your gcloud credentials are automatically used.'
        );
      }
    } catch (error: any) {
      vscode.window.showErrorMessage(`Authentication failed: ${error.message}`);
    }
  }

  private async switchAIService(): Promise<void> {
    const config = vscode.workspace.getConfiguration('geminiReviewer');
    const currentService = config.get<string>('aiService', 'gemini');

    const newService = await vscode.window.showQuickPick(
      [
        { label: 'Google Gemini', description: 'Uses Google Gemini API', value: 'gemini' },
        { label: 'DeepSeek AI', description: 'Uses DeepSeek via Google Cloud', value: 'deepseek' },
      ],
      {
        placeHolder: `Current: ${currentService === 'gemini' ? 'Google Gemini' : 'DeepSeek AI'}. Select new AI service:`,
      }
    );

    if (newService) {
      await config.update('aiService', newService.value, vscode.ConfigurationTarget.Global);

      this.currentAiService = newService.value as 'gemini' | 'deepseek';
      await this.initializeExtension();

      vscode.window
        .showInformationMessage(
          `Switched to ${newService.value === 'gemini' ? 'Google Gemini' : 'DeepSeek AI'}`,
          'Test Connection',
          'Open Settings'
        )
        .then(selection => {
          if (selection === 'Test Connection') {
            vscode.commands.executeCommand('gemini-reviewer.testConnection');
          } else if (selection === 'Open Settings') {
            vscode.commands.executeCommand('gemini-reviewer.openSettings');
          }
        });
    }
  }

  private async deepseekTest(): Promise<void> {
    try {
      if (!this.deepSeekService.getProjectId()) {
        vscode.window.showWarningMessage(
          'DeepSeek service not initialized. Please configure DeepSeek settings first.',
          'Open Settings'
        );
        return;
      }

      const result = await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: 'Testing DeepSeek AI',
          cancellable: false,
        },
        async progress => {
          progress.report({ message: 'Sending test request to DeepSeek...' });

          const response = await this.deepSeekService.generateContent(
            'Hello, can you write a simple "Hello, World!" program in Python?',
            'You are a helpful coding assistant. Respond with just the code.'
          );

          return response;
        }
      );

      if (result.choices && result.choices[0] && result.choices[0].message) {
        const code = result.choices[0].message.content;

        // Show in a new document
        const doc = await vscode.workspace.openTextDocument({
          content: code,
          language: 'python',
        });
        await vscode.window.showTextDocument(doc);

        vscode.window.showInformationMessage(
          'DeepSeek test successful! Generated Python code in new tab.'
        );
      } else {
        vscode.window.showWarningMessage('DeepSeek responded but no code found in response.');
      }
    } catch (error: any) {
      vscode.window.showErrorMessage(`DeepSeek test failed: ${error.message}`);
    }
  }

  private async clearCache(): Promise<void> {
    try {
      // Clear agent manager cache
      (this.agentManager as any).clearCache?.();

      // Clear DeepSeek agent manager cache
      if (this.deepSeekAgentManager) {
        (this.deepSeekAgentManager as any).clearCache?.();
      }

      // Clear scanner cache
      this.scanner.clearCache?.();

      // Clear review panel results
      this.reviewPanel.clearResults();

      // Clear local results
      this.results.clear();

      vscode.window.showInformationMessage('Cache cleared successfully');
    } catch (error: any) {
      vscode.window.showErrorMessage(`Failed to clear cache: ${error.message}`);
    }
  }

  private async exportResults(): Promise<void> {
    if (this.results.size === 0) {
      vscode.window.showWarningMessage('No results to export');
      return;
    }

    try {
      const saveUri = await vscode.window.showSaveDialog({
        filters: {
          JSON: ['json'],
          HTML: ['html'],
          Markdown: ['md'],
          CSV: ['csv'],
        },
        title: 'Export Code Review Results',
      });

      if (!saveUri) return;

      const format = path.extname(saveUri.fsPath).slice(1);
      await this.exportResultsToFile(saveUri.fsPath, format);

      vscode.window
        .showInformationMessage(`Results exported to ${path.basename(saveUri.fsPath)}`, 'Open File')
        .then(selection => {
          if (selection === 'Open File') {
            vscode.commands.executeCommand('vscode.open', saveUri);
          }
        });
    } catch (error: any) {
      vscode.window.showErrorMessage(`Export failed: ${error.message}`);
    }
  }

  private async exportResultsToFile(filePath: string, format: string): Promise<void> {
    const issues = this.getAllIssues();
    const summary = this.getSummary();

    switch (format.toLowerCase()) {
      case 'json':
        await this.exportAsJson(filePath, issues, summary);
        break;
      case 'html':
        await this.exportAsHtml(filePath, issues, summary);
        break;
      case 'md':
        await this.exportAsMarkdown(filePath, issues, summary);
        break;
      case 'csv':
        await this.exportAsCsv(filePath, issues);
        break;
      default:
        throw new Error(`Unsupported format: ${format}`);
    }
  }

  private async exportAsJson(filePath: string, issues: any[], summary: any): Promise<void> {
    const data = {
      timestamp: new Date().toISOString(),
      aiService: this.currentAiService,
      summary: summary,
      issues: issues,
      files: Array.from(this.results.keys()),
    };

    await vscode.workspace.fs.writeFile(
      vscode.Uri.file(filePath),
      Buffer.from(JSON.stringify(data, null, 2), 'utf-8')
    );
  }

  private async exportAsHtml(filePath: string, issues: any[], summary: any): Promise<void> {
    // Basic HTML report implementation
    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Code Review Report</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 40px; }
    .header { 
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 20px;
      border-radius: 5px;
      margin-bottom: 30px;
    }
    .ai-badge {
      display: inline-block;
      background: ${this.currentAiService === 'gemini' ? '#4285F4' : '#1a73e8'};
      color: white;
      padding: 5px 10px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: bold;
      margin-left: 10px;
    }
    .summary { background: #f5f5f5; padding: 20px; border-radius: 5px; margin-bottom: 30px; }
    .issue { border: 1px solid #ddd; padding: 15px; margin-bottom: 10px; border-radius: 3px; }
    .critical { border-left: 4px solid #dc3545; }
    .error { border-left: 4px solid #fd7e14; }
    .warning { border-left: 4px solid #ffc107; }
    .suggestion { border-left: 4px solid #17a2b8; }
    .info { border-left: 4px solid #6c757d; }
  </style>
</head>
<body>
  <div class="header">
    <h1>Code Review Report</h1>
    <p>Generated: ${new Date().toLocaleString()} 
      <span class="ai-badge">${this.currentAiService === 'gemini' ? 'Google Gemini' : 'DeepSeek AI'}</span>
    </p>
  </div>
  
  <div class="summary">
    <h2>Summary</h2>
    <p>AI Service: ${this.currentAiService === 'gemini' ? 'Google Gemini' : 'DeepSeek AI'}</p>
    <p>Files Analyzed: ${summary.totalFiles}</p>
    <p>Total Issues: ${summary.totalIssues}</p>
    <p>Critical: ${summary.critical}, Errors: ${summary.error}, Warnings: ${summary.warning}</p>
  </div>
  
  <h2>Issues</h2>
  ${issues
    .map(
      issue => `
    <div class="issue ${issue.type}">
      <h3>${issue.type.toUpperCase()}: ${issue.message}</h3>
      <p>File: ${issue.filePath}${issue.line ? `:${issue.line}` : ''}</p>
      <p>Agent: ${issue.sourceAgent || 'Unknown'}</p>
      ${issue.suggestion ? `<p><strong>Suggestion:</strong> ${issue.suggestion}</p>` : ''}
      <p>Confidence: ${Math.round(issue.confidence * 100)}%</p>
    </div>
  `
    )
    .join('')}
</body>
</html>`;

    await vscode.workspace.fs.writeFile(vscode.Uri.file(filePath), Buffer.from(html, 'utf-8'));
  }

  private async exportAsMarkdown(filePath: string, issues: any[], summary: any): Promise<void> {
    const markdown = `# Code Review Report

Generated: ${new Date().toLocaleString()}
AI Service: ${this.currentAiService === 'gemini' ? 'Google Gemini' : 'DeepSeek AI'}

## Summary
- Files Analyzed: ${summary.totalFiles}
- Total Issues: ${summary.totalIssues}
- Critical: ${summary.critical}
- Errors: ${summary.error}
- Warnings: ${summary.warning}
- Suggestions: ${summary.suggestion}
- Info: ${summary.info}

## Issues

${issues
  .map(
    issue => `
### ${issue.type.toUpperCase()}: ${issue.message}

- **File:** ${issue.filePath}${issue.line ? `:${issue.line}` : ''}
- **Agent:** ${issue.sourceAgent || 'Unknown'}
- **Confidence:** ${Math.round(issue.confidence * 100)}%
${issue.suggestion ? `- **Suggestion:** ${issue.suggestion}` : ''}
${issue.tags && issue.tags.length > 0 ? `- **Tags:** ${issue.tags.join(', ')}` : ''}

---
`
  )
  .join('\n')}`;

    await vscode.workspace.fs.writeFile(vscode.Uri.file(filePath), Buffer.from(markdown, 'utf-8'));
  }

  private async exportAsCsv(filePath: string, issues: any[]): Promise<void> {
    const headers = [
      'Type',
      'Message',
      'File',
      'Line',
      'Agent',
      'Confidence',
      'Suggestion',
      'Tags',
    ];
    const rows = issues.map(issue => [
      issue.type,
      `"${issue.message.replace(/"/g, '""')}"`,
      issue.filePath,
      issue.line || '',
      issue.sourceAgent || '',
      Math.round(issue.confidence * 100),
      issue.suggestion ? `"${issue.suggestion.replace(/"/g, '""')}"` : '',
      issue.tags ? `"${issue.tags.join(', ').replace(/"/g, '""')}"` : '',
    ]);

    const csv = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');

    await vscode.workspace.fs.writeFile(vscode.Uri.file(filePath), Buffer.from(csv, 'utf-8'));
  }

  private showLogs(): void {
    // In a real implementation, this would open a log panel or output channel
    const outputChannel = vscode.window.createOutputChannel('AI Code Reviewer Logs');
    outputChannel.show();

    outputChannel.appendLine(`=== AI Code Reviewer Logs ===`);
    outputChannel.appendLine(`Timestamp: ${new Date().toISOString()}`);
    outputChannel.appendLine(`AI Service: ${this.currentAiService}`);
    outputChannel.appendLine(`Results count: ${this.results.size}`);
    outputChannel.appendLine(`Total issues: ${this.getAllIssues().length}`);
    outputChannel.appendLine('---');
  }

  private toggleAutoScan(): void {
    const config = vscode.workspace.getConfiguration('geminiReviewer');
    const currentValue = config.get<boolean>('autoScan') || false;
    config.update('autoScan', !currentValue, vscode.ConfigurationTarget.Global);

    vscode.window.showInformationMessage(`Auto-scan ${!currentValue ? 'enabled' : 'disabled'}`);
  }

  private async dismissIssue(issue: any): Promise<void> {
    // Store dismissed issue
    const dismissedIssues = this.context.workspaceState.get<string[]>('dismissedIssues') || [];
    dismissedIssues.push(issue.id);
    await this.context.workspaceState.update('dismissedIssues', dismissedIssues);

    vscode.window.showInformationMessage(`Issue dismissed`);
  }

  private async undismissIssue(issue: any): Promise<void> {
    const dismissedIssues = this.context.workspaceState.get<string[]>('dismissedIssues') || [];
    const updated = dismissedIssues.filter(id => id !== issue.id);
    await this.context.workspaceState.update('dismissedIssues', updated);

    vscode.window.showInformationMessage(`Issue restored`);
  }

  private async applyIssueFix(issue: any): Promise<void> {
    if (!issue.fix || !issue.filePath) {
      vscode.window.showWarningMessage('No fix available for this issue');
      return;
    }

    try {
      const uri = vscode.Uri.file(issue.filePath);
      const edit = new vscode.WorkspaceEdit();

      const [startLine, startCol, endLine, endCol] = issue.fix.range;
      const range = new vscode.Range(
        new vscode.Position(startLine - 1, startCol - 1),
        new vscode.Position(endLine - 1, endCol - 1)
      );

      edit.replace(uri, range, issue.fix.replacement);
      await vscode.workspace.applyEdit(edit);

      vscode.window.showInformationMessage('Fix applied successfully');
    } catch (error: any) {
      vscode.window.showErrorMessage(`Failed to apply fix: ${error.message}`);
    }
  }

  private async copyIssueMessage(issue: any): Promise<void> {
    const text = `${issue.type.toUpperCase()}: ${issue.message}\nFile: ${issue.filePath}${issue.line ? `:${issue.line}` : ''}\nSuggestion: ${issue.suggestion || 'None'}`;
    await vscode.env.clipboard.writeText(text);
    vscode.window.showInformationMessage('Issue details copied to clipboard');
  }

  private refreshResultsView(): void {
    this.reviewPanel.show();
    vscode.window.showInformationMessage('Results view refreshed');
  }

  private filterResultsByType(type: string): void {
    // This would be implemented in the ReviewPanel
    vscode.window.showInformationMessage(`Filtering by ${type} issues`);
  }

  private clearResultsFilters(): void {
    // This would be implemented in the ReviewPanel
    vscode.window.showInformationMessage('Filters cleared');
  }

  private getAllIssues(): any[] {
    const issues: any[] = [];

    for (const [filePath, agentResults] of this.results.entries()) {
      for (const [agentName, result] of Object.entries(agentResults as Record<string, any>)) {
        if (result.issues) {
          result.issues.forEach((issue: any) => {
            issues.push({
              ...issue,
              sourceAgent: agentName,
              filePath: filePath,
            });
          });
        }
      }
    }

    return issues;
  }

  private getSummary(): any {
    const issues = this.getAllIssues();
    return {
      aiService: this.currentAiService,
      totalFiles: this.results.size,
      totalIssues: issues.length,
      critical: issues.filter((i: any) => i.type === 'critical').length,
      error: issues.filter((i: any) => i.type === 'error').length,
      warning: issues.filter((i: any) => i.type === 'warning').length,
      suggestion: issues.filter((i: any) => i.type === 'suggestion').length,
      info: issues.filter((i: any) => i.type === 'info').length,
    };
  }

  private getTotalIssueCount(): number {
    let total = 0;
    for (const agentResults of this.results.values()) {
      for (const result of Object.values(agentResults)) {
        total += (result as any).issues?.length || 0;
      }
    }
    return total;
  }

  private async validateAuthentication(): Promise<boolean> {
    if (this.currentAiService === 'deepseek') {
      // DeepSeek uses Google Cloud authentication
      return true;
    }

    try {
      const apiKey = this.getConfig<string>('apiKey');

      if (!apiKey) {
        const response = await vscode.window.showWarningMessage(
          'Gemini API key is required. Would you like to configure it now?',
          'Open Settings',
          'Cancel'
        );

        if (response === 'Open Settings') {
          this.settingsView.show();
        }
        return false;
      }

      return true;
    } catch (error) {
      vscode.window.showErrorMessage(`Authentication validation failed: ${error}`);
      return false;
    }
  }

  private updateStatusBar(): void {
    if (this.currentAiService === 'gemini') {
      const apiKey = this.getConfig<string>('apiKey');
      if (apiKey) {
        this.statusBar.text = '$(check) Gemini Ready';
        this.statusBar.tooltip = 'Gemini Code Reviewer - Ready';
      } else {
        this.statusBar.text = '$(warning) Gemini Needs API Key';
        this.statusBar.tooltip = 'Click to configure Gemini API key';
      }
    } else {
      if (this.deepSeekService.getProjectId()) {
        this.statusBar.text = '$(check) DeepSeek Ready';
        this.statusBar.tooltip = 'DeepSeek AI Code Reviewer - Ready';
      } else {
        this.statusBar.text = '$(warning) DeepSeek Needs Config';
        this.statusBar.tooltip = 'Click to configure DeepSeek project';
      }
    }
    this.statusBar.show();
  }

  private getConfig<T>(key: string): T {
    return vscode.workspace.getConfiguration('geminiReviewer').get<T>(key, <T>(<any>null));
  }
}

export function activate(context: vscode.ExtensionContext): GeminiCodeReviewer | undefined {
  console.log('AI Code Reviewer extension is now active');

  try {
    const extension = GeminiCodeReviewer.init(context);

    // Show welcome message
    const config = vscode.workspace.getConfiguration('geminiReviewer');
    const aiService = config.get<string>('aiService', 'gemini');
    const serviceName = aiService === 'gemini' ? 'Gemini' : 'DeepSeek';

    vscode.window
      .showInformationMessage(
        `${serviceName} Code Reviewer is ready! Use Ctrl+Shift+G to scan current file.`,
        'Scan Project',
        'Open Settings',
        'Test Connection'
      )
      .then(selection => {
        if (selection === 'Scan Project') {
          vscode.commands.executeCommand('gemini-reviewer.scanProject');
        } else if (selection === 'Open Settings') {
          vscode.commands.executeCommand('gemini-reviewer.openSettings');
        } else if (selection === 'Test Connection') {
          vscode.commands.executeCommand('gemini-reviewer.testConnection');
        }
      });

    return extension;
  } catch (error) {
    console.error('Failed to activate extension:', error);
    vscode.window.showErrorMessage(
      'Failed to activate AI Code Reviewer extension. Please check the logs.'
    );
    return undefined;
  }
}

export function deactivate() {
  console.log('AI Code Reviewer extension is now deactivated');
}
