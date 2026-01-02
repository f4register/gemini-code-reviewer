// src/ui/IssueTree.ts
import * as vscode from 'vscode';
import * as path from 'path';

export interface Issue {
  id: string;
  type: 'critical' | 'error' | 'warning' | 'info' | 'suggestion';
  message: string;
  filePath?: string;
  line?: number;
  column?: number;
  endLine?: number;
  endColumn?: number;
  codeSnippet?: string;
  suggestion?: string;
  fix?: {
    range: [number, number, number, number];
    replacement: string;
  };
  confidence: number;
  tags: string[];
  relatedIssues?: string[];
  sourceAgent?: string;
  timestamp?: number;
}

export interface IssueGroup {
  id: string;
  name: string;
  type: string;
  icon: string;
  color: string;
  issues: Issue[];
  collapsed?: boolean;
}

export class IssueTreeItem extends vscode.TreeItem {
  constructor(
    public readonly id: string,
    public readonly label: string,
    public readonly collapsibleState: vscode.TreeItemCollapsibleState,
    public readonly parentId?: string,
    public children?: IssueTreeItem[],
    public readonly iconPath?: vscode.ThemeIcon | string,
    public readonly tooltip?: string,
    public readonly command?: vscode.Command,
    public readonly contextValue?: string,
    public readonly issue?: Issue,
    public readonly group?: IssueGroup
  ) {
    super(label, collapsibleState);

    this.id = id;
    this.tooltip = tooltip || this.createTooltip();
    this.description = this.createDescription();
    this.iconPath = iconPath || this.createIconPath();
    this.command = command || this.createCommand();
    this.contextValue = contextValue || this.createContextValue();

    // Set resource URI for file navigation
    if (issue?.filePath) {
      this.resourceUri = vscode.Uri.file(issue.filePath);
    }
  }

  private createTooltip(): string {
    if (this.issue) {
      const lines = [
        `**${this.issue.type.toUpperCase()}**: ${this.issue.message}`,
        `**Confidence**: ${Math.round(this.issue.confidence * 100)}%`,
        `**Agent**: ${this.issue.sourceAgent || 'Unknown'}`,
        `**File**: ${this.issue.filePath || 'Unknown'}`,
      ];

      if (this.issue.line) {
        lines.push(`**Location**: Line ${this.issue.line}`);
      }

      if (this.issue.suggestion) {
        lines.push(`\n**Suggestion**: ${this.issue.suggestion}`);
      }

      if (this.issue.tags && this.issue.tags.length > 0) {
        lines.push(`**Tags**: ${this.issue.tags.join(', ')}`);
      }

      return lines.join('\n');
    } else if (this.group) {
      return `${this.group.name}\n${this.group.issues.length} issues`;
    }

    return this.label;
  }

  private createDescription(): string {
    if (this.issue) {
      if (this.issue.filePath) {
        const fileName = path.basename(this.issue.filePath);
        return this.issue.line ? `${fileName}:${this.issue.line}` : fileName;
      }
      return this.issue.sourceAgent || '';
    } else if (this.group) {
      return `${this.group.issues.length} issues`;
    }

    return '';
  }

  private createIconPath(): vscode.ThemeIcon {
    if (this.issue) {
      const iconMap: Record<string, string> = {
        critical: 'error',
        error: 'error',
        warning: 'warning',
        suggestion: 'lightbulb',
        info: 'info',
      };

      const iconName = iconMap[this.issue.type] || 'circle-outline';
      const color = this.getSeverityColor(this.issue.type);
      return new vscode.ThemeIcon(iconName, new vscode.ThemeColor(color));
    } else if (this.group) {
      return new vscode.ThemeIcon(this.group.icon, new vscode.ThemeColor(this.group.color));
    }

    return new vscode.ThemeIcon('folder');
  }

  private getSeverityColor(type: string): string {
    const colorMap: Record<string, string> = {
      critical: 'errorForeground',
      error: 'errorForeground',
      warning: 'warningForeground',
      suggestion: 'textLink.foreground',
      info: 'descriptionForeground',
    };
    return colorMap[type] || 'foreground';
  }

  private createCommand(): vscode.Command | undefined {
    if (this.issue?.filePath && this.issue.line) {
      return {
        command: 'vscode.open',
        title: 'Open File',
        arguments: [
          vscode.Uri.file(this.issue.filePath),
          {
            selection: new vscode.Range(
              new vscode.Position(this.issue.line - 1, this.issue.column || 0),
              new vscode.Position(
                this.issue.endLine || this.issue.line - 1,
                this.issue.endColumn || 100
              )
            ),
          },
        ],
      };
    }
    return undefined;
  }

  private createContextValue(): string {
    if (this.issue) {
      const values = ['issue'];
      values.push(`type-${this.issue.type}`);

      if (this.issue.fix) {
        values.push('has-fix');
      }

      if (this.issue.sourceAgent) {
        values.push(`agent-${this.issue.sourceAgent.toLowerCase()}`);
      }

      return values.join(' ');
    } else if (this.group) {
      return 'group';
    }

    return 'root';
  }
}

export class IssueTreeDataProvider implements vscode.TreeDataProvider<IssueTreeItem> {
  private _onDidChangeTreeData: vscode.EventEmitter<IssueTreeItem | undefined | null | void> =
    new vscode.EventEmitter<IssueTreeItem | undefined | null | void>();
  readonly onDidChangeTreeData: vscode.Event<IssueTreeItem | undefined | null | void> =
    this._onDidChangeTreeData.event;

  private issueGroups: IssueGroup[] = [];
  private issueItems: IssueTreeItem[] = [];
  private parentMap: Map<string, IssueTreeItem> = new Map();
  private groupingMode: 'type' | 'agent' | 'file' | 'tag' = 'type';

  constructor() {
    // Initialize with empty data
    this.updateGroupingMode('type');
  }

  refresh(): void {
    this._onDidChangeTreeData.fire();
  }

  updateIssues(issues: Issue[]): void {
    this.issueGroups = this.groupIssues(issues);
    this.rebuildTree();
    this.refresh();
  }

  updateGroupingMode(mode: 'type' | 'agent' | 'file' | 'tag'): void {
    this.groupingMode = mode;
    this.rebuildTree();
    this.refresh();
  }

  clearIssues(): void {
    this.issueGroups = [];
    this.issueItems = [];
    this.parentMap.clear();
    this.refresh();
  }

  getTreeItem(element: IssueTreeItem): vscode.TreeItem {
    return element;
  }

  getChildren(element?: IssueTreeItem): vscode.ProviderResult<IssueTreeItem[]> {
    if (!element) {
      // Return root items (groups)
      return this.issueItems.filter(item => !item.parentId);
    }

    // Return children of the element
    return element.children || [];
  }

  getParent(element: IssueTreeItem): vscode.ProviderResult<IssueTreeItem> {
    // Use the parent map for efficient lookup
    return this.parentMap.get(element.id) || null;
  }

  private rebuildTree(): void {
    this.issueItems = [];
    this.parentMap.clear();

    if (this.issueGroups.length === 0) {
      // Create empty state item
      const emptyItem = new IssueTreeItem(
        'empty',
        'No issues found',
        vscode.TreeItemCollapsibleState.None,
        undefined,
        undefined,
        new vscode.ThemeIcon('check'),
        'Run a code scan to find issues'
      );
      this.issueItems.push(emptyItem);
      return;
    }

    // Create group items
    for (const group of this.issueGroups) {
      const groupItem = new IssueTreeItem(
        group.id,
        group.name,
        group.collapsed
          ? vscode.TreeItemCollapsibleState.Collapsed
          : vscode.TreeItemCollapsibleState.Expanded,
        undefined,
        [],
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        group
      );

      // Create issue items for this group
      const issueItems = group.issues.map(issue => {
        const issueItem = new IssueTreeItem(
          issue.id,
          issue.message,
          vscode.TreeItemCollapsibleState.None,
          group.id,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          issue
        );

        // Add to parent map
        this.parentMap.set(issue.id, groupItem);

        return issueItem;
      });

      groupItem.children = issueItems;
      this.issueItems.push(groupItem);

      // Also add sub-grouping if needed (e.g., by file within type)
      if (this.groupingMode === 'type') {
        this.addFileSubGroups(groupItem, group);
      }
    }
  }

  private addFileSubGroups(groupItem: IssueTreeItem, group: IssueGroup): void {
    // Group issues by file within this type group
    const issuesByFile = new Map<string, Issue[]>();

    for (const issue of group.issues) {
      if (issue.filePath) {
        const fileName = path.basename(issue.filePath);
        if (!issuesByFile.has(fileName)) {
          issuesByFile.set(fileName, []);
        }
        issuesByFile.get(fileName)!.push(issue);
      }
    }

    // If we have issues from multiple files, create file subgroups
    if (issuesByFile.size > 1) {
      const fileItems: IssueTreeItem[] = [];

      for (const [fileName, fileIssues] of issuesByFile.entries()) {
        const fileGroupItem = new IssueTreeItem(
          `${group.id}-${fileName}`,
          fileName,
          vscode.TreeItemCollapsibleState.Collapsed,
          group.id,
          [],
          new vscode.ThemeIcon('file-code'),
          `${fileIssues.length} issues in ${fileName}`
        );

        // Create issue items for this file
        const fileIssueItems = fileIssues.map(issue => {
          const issueItem = new IssueTreeItem(
            issue.id,
            issue.message,
            vscode.TreeItemCollapsibleState.None,
            fileGroupItem.id,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            issue
          );

          // Update parent map
          this.parentMap.set(issue.id, fileGroupItem);

          return issueItem;
        });

        fileGroupItem.children = fileIssueItems;
        fileItems.push(fileGroupItem);
      }

      // Replace direct issue children with file group children
      groupItem.children = fileItems;

      // Update parent map for file groups
      for (const fileItem of fileItems) {
        this.parentMap.set(fileItem.id, groupItem);
      }
    }
  }

  private groupIssues(issues: Issue[]): IssueGroup[] {
    switch (this.groupingMode) {
      case 'type':
        return this.groupByType(issues);
      case 'agent':
        return this.groupByAgent(issues);
      case 'file':
        return this.groupByFile(issues);
      case 'tag':
        return this.groupByTag(issues);
      default:
        return this.groupByType(issues);
    }
  }

  private groupByType(issues: Issue[]): IssueGroup[] {
    const typeGroups: Record<string, IssueGroup> = {
      critical: {
        id: 'critical',
        name: 'Critical Issues',
        type: 'critical',
        icon: 'error',
        color: 'errorForeground',
        issues: [],
      },
      error: {
        id: 'error',
        name: 'Errors',
        type: 'error',
        icon: 'error',
        color: 'errorForeground',
        issues: [],
      },
      warning: {
        id: 'warning',
        name: 'Warnings',
        type: 'warning',
        icon: 'warning',
        color: 'warningForeground',
        issues: [],
      },
      suggestion: {
        id: 'suggestion',
        name: 'Suggestions',
        type: 'suggestion',
        icon: 'lightbulb',
        color: 'textLink.foreground',
        issues: [],
      },
      info: {
        id: 'info',
        name: 'Information',
        type: 'info',
        icon: 'info',
        color: 'descriptionForeground',
        issues: [],
      },
    };

    for (const issue of issues) {
      if (typeGroups[issue.type]) {
        typeGroups[issue.type].issues.push(issue);
      }
    }

    // Filter out empty groups
    return Object.values(typeGroups).filter(group => group.issues.length > 0);
  }

  private groupByAgent(issues: Issue[]): IssueGroup[] {
    const agentMap = new Map<string, IssueGroup>();

    for (const issue of issues) {
      const agent = issue.sourceAgent || 'Unknown';

      if (!agentMap.has(agent)) {
        agentMap.set(agent, {
          id: `agent-${agent}`,
          name: `${agent} Agent`,
          type: 'agent',
          icon: this.getAgentIcon(agent),
          color: 'foreground',
          issues: [],
        });
      }

      agentMap.get(agent)!.issues.push(issue);
    }

    return Array.from(agentMap.values());
  }

  private getAgentIcon(agent: string): string {
    const iconMap: Record<string, string> = {
      Security: 'shield',
      Quality: 'checklist',
      Performance: 'dashboard',
      Documentation: 'book',
      Architecture: 'circuit-board',
      Integration: 'merge',
    };
    return iconMap[agent] || 'user';
  }

  private groupByFile(issues: Issue[]): IssueGroup[] {
    const fileMap = new Map<string, IssueGroup>();

    for (const issue of issues) {
      const filePath = issue.filePath || 'Unknown';
      const fileName = path.basename(filePath);

      if (!fileMap.has(fileName)) {
        fileMap.set(fileName, {
          id: `file-${fileName}`,
          name: fileName,
          type: 'file',
          icon: 'file',
          color: 'foreground',
          issues: [],
        });
      }

      fileMap.get(fileName)!.issues.push(issue);
    }

    return Array.from(fileMap.values());
  }

  private groupByTag(issues: Issue[]): IssueGroup[] {
    const tagMap = new Map<string, IssueGroup>();

    for (const issue of issues) {
      for (const tag of issue.tags || []) {
        if (!tagMap.has(tag)) {
          tagMap.set(tag, {
            id: `tag-${tag}`,
            name: tag,
            type: 'tag',
            icon: 'tag',
            color: 'foreground',
            issues: [],
          });
        }

        tagMap.get(tag)!.issues.push(issue);
      }
    }

    return Array.from(tagMap.values());
  }

  // Public API methods
  public getIssueById(id: string): Issue | undefined {
    for (const group of this.issueGroups) {
      const issue = group.issues.find(issue => issue.id === id);
      if (issue) {
        return issue;
      }
    }
    return undefined;
  }

  public getIssuesByFile(filePath: string): Issue[] {
    const issues: Issue[] = [];
    for (const group of this.issueGroups) {
      issues.push(...group.issues.filter(issue => issue.filePath === filePath));
    }
    return issues;
  }

  public getIssuesByType(type: string): Issue[] {
    const issues: Issue[] = [];
    for (const group of this.issueGroups) {
      if (group.type === type) {
        issues.push(...group.issues);
      }
    }
    return issues;
  }

  public dismissIssue(issueId: string): void {
    for (const group of this.issueGroups) {
      const index = group.issues.findIndex(issue => issue.id === issueId);
      if (index !== -1) {
        group.issues.splice(index, 1);
        break;
      }
    }

    // Rebuild tree and refresh
    this.rebuildTree();
    this.refresh();
  }

  public toggleGroupCollapse(groupId: string): void {
    const group = this.issueGroups.find(g => g.id === groupId);
    if (group) {
      group.collapsed = !group.collapsed;
      this.rebuildTree();
      this.refresh();
    }
  }

  public getIssueCount(): { total: number; byType: Record<string, number> } {
    const byType: Record<string, number> = {};
    let total = 0;

    for (const group of this.issueGroups) {
      byType[group.type] = (byType[group.type] || 0) + group.issues.length;
      total += group.issues.length;
    }

    return { total, byType };
  }

  public exportIssues(format: 'json' | 'csv' | 'markdown'): string {
    const allIssues: Issue[] = [];
    for (const group of this.issueGroups) {
      allIssues.push(...group.issues);
    }

    switch (format) {
      case 'json':
        return JSON.stringify(allIssues, null, 2);
      case 'csv':
        return this.exportToCsv(allIssues);
      case 'markdown':
        return this.exportToMarkdown(allIssues);
      default:
        return JSON.stringify(allIssues);
    }
  }

  private exportToCsv(issues: Issue[]): string {
    const headers = ['Type', 'Message', 'File', 'Line', 'Agent', 'Confidence', 'Suggestion'];
    const rows = issues.map(issue => [
      issue.type,
      `"${issue.message.replace(/"/g, '""')}"`,
      issue.filePath || '',
      issue.line?.toString() || '',
      issue.sourceAgent || '',
      Math.round(issue.confidence * 100).toString(),
      issue.suggestion ? `"${issue.suggestion.replace(/"/g, '""')}"` : '',
    ]);

    return [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
  }

  private exportToMarkdown(issues: Issue[]): string {
    const lines = ['# Code Review Issues\n', `Total issues: ${issues.length}\n`];

    const grouped = this.groupByType(issues);
    for (const group of grouped) {
      if (group.issues.length > 0) {
        lines.push(`## ${group.name} (${group.issues.length})\n`);

        for (const issue of group.issues) {
          lines.push(`### ${issue.type.toUpperCase()}: ${issue.message}`);
          lines.push(
            `- **File**: ${issue.filePath || 'Unknown'}${issue.line ? `:${issue.line}` : ''}`
          );
          lines.push(`- **Agent**: ${issue.sourceAgent || 'Unknown'}`);
          lines.push(`- **Confidence**: ${Math.round(issue.confidence * 100)}%`);

          if (issue.suggestion) {
            lines.push(`- **Suggestion**: ${issue.suggestion}`);
          }

          if (issue.tags && issue.tags.length > 0) {
            lines.push(`- **Tags**: ${issue.tags.join(', ')}`);
          }

          lines.push('');
        }
      }
    }

    return lines.join('\n');
  }

  // Filtering methods
  public filterByAgent(agent: string): void {
    const filteredGroups: IssueGroup[] = [];

    for (const group of this.issueGroups) {
      const filteredIssues = group.issues.filter(
        issue => issue.sourceAgent?.toLowerCase() === agent.toLowerCase()
      );

      if (filteredIssues.length > 0) {
        filteredGroups.push({
          ...group,
          issues: filteredIssues,
        });
      }
    }

    this.issueGroups = filteredGroups;
    this.rebuildTree();
    this.refresh();
  }

  public filterByTag(tag: string): void {
    const filteredGroups: IssueGroup[] = [];

    for (const group of this.issueGroups) {
      const filteredIssues = group.issues.filter(issue =>
        issue.tags?.some(t => t.toLowerCase().includes(tag.toLowerCase()))
      );

      if (filteredIssues.length > 0) {
        filteredGroups.push({
          ...group,
          issues: filteredIssues,
        });
      }
    }

    this.issueGroups = filteredGroups;
    this.rebuildTree();
    this.refresh();
  }

  public clearFilters(): void {
    // Note: This would need the original unfiltered issues
    // In a real implementation, you'd store the original issues separately
    this.rebuildTree();
    this.refresh();
  }

  // Context menu commands
  public applyFix(issueId: string): Promise<boolean> {
    const issue = this.getIssueById(issueId);
    if (!issue || !issue.fix) {
      return Promise.resolve(false);
    }

    return new Promise(resolve => {
      vscode.window
        .showInformationMessage(`Apply fix for: ${issue.message}`, 'Apply', 'Cancel')
        .then(selection => {
          if (selection === 'Apply') {
            // In a real implementation, you would apply the fix
            console.log('Applying fix for issue:', issueId);
            resolve(true);
          } else {
            resolve(false);
          }
        });
    });
  }

  public copyIssueDetails(issueId: string): void {
    const issue = this.getIssueById(issueId);
    if (!issue) {
      return;
    }

    const details = [
      `Type: ${issue.type.toUpperCase()}`,
      `Message: ${issue.message}`,
      `File: ${issue.filePath || 'Unknown'}${issue.line ? `:${issue.line}` : ''}`,
      `Agent: ${issue.sourceAgent || 'Unknown'}`,
      `Confidence: ${Math.round(issue.confidence * 100)}%`,
    ];

    if (issue.suggestion) {
      details.push(`Suggestion: ${issue.suggestion}`);
    }

    vscode.env.clipboard.writeText(details.join('\n'));
    vscode.window.showInformationMessage('Issue details copied to clipboard');
  }
}
