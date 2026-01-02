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
exports.ReviewPanel = void 0;
// src/ui/ReviewPanel.ts
const vscode = __importStar(require("vscode"));
const path = __importStar(require("path"));
const fs = __importStar(require("fs"));
class ReviewPanel {
    static instance;
    panel;
    context;
    results = new Map();
    currentView = 'issues';
    currentGrouping = 'agent';
    currentFilters = {
        types: [],
        agents: [],
        tags: [],
        files: [],
    };
    constructor(context) {
        this.context = context;
    }
    static getInstance(context) {
        if (!ReviewPanel.instance && context) {
            ReviewPanel.instance = new ReviewPanel(context);
        }
        return ReviewPanel.instance;
    }
    show() {
        if (this.panel) {
            this.panel.reveal();
            return;
        }
        this.panel = vscode.window.createWebviewPanel('geminiReviewResults', 'AI Code Review Results', vscode.ViewColumn.Two, {
            enableScripts: true,
            retainContextWhenHidden: true,
            localResourceRoots: [vscode.Uri.file(path.join(this.context.extensionPath, 'media'))],
        });
        this.panel.webview.html = this.getHtml();
        this.setupMessageHandlers();
        this.panel.onDidDispose(() => {
            this.panel = undefined;
        });
        // Set icon if available
        const iconPath = vscode.Uri.file(path.join(this.context.extensionPath, 'media', 'icon.svg'));
        this.panel.iconPath = iconPath;
    }
    updateResults(results) {
        this.results = results;
        if (this.panel) {
            this.panel.webview.html = this.getHtml();
        }
    }
    updateFileResults(filePath, results) {
        this.results.set(filePath, results);
        if (this.panel) {
            this.panel.webview.html = this.getHtml();
        }
    }
    clearResults() {
        this.results.clear();
        if (this.panel) {
            this.panel.webview.html = this.getHtml();
        }
    }
    getHtml() {
        const webview = this.panel.webview;
        const styleUri = webview.asWebviewUri(vscode.Uri.file(path.join(this.context.extensionPath, 'media', 'review.css')));
        const scriptUri = webview.asWebviewUri(vscode.Uri.file(path.join(this.context.extensionPath, 'media', 'review.js')));
        const issues = this.getAllIssues();
        const summary = this.calculateSummary();
        const metrics = this.calculateMetrics();
        const insights = this.extractInsights();
        return `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>AI Code Review Results</title>
        <link rel="stylesheet" href="${styleUri}">
        <style>
          ${this.getInlineStyles()}
        </style>
      </head>
      <body>
        <div class="app-container">
          <!-- Header -->
          <header class="app-header">
            <h1>AI Code Review Results</h1>
            <div class="header-controls">
              <button id="exportBtn" title="Export Results">
                <span class="icon">📤</span> Export
              </button>
              <button id="refreshBtn" title="Refresh View">
                <span class="icon">🔄</span> Refresh
              </button>
            </div>
          </header>

          <!-- Summary Cards -->
          <div class="summary-cards">
            <div class="card critical">
              <div class="card-icon">🚨</div>
              <div class="card-content">
                <div class="card-value">${summary.critical}</div>
                <div class="card-label">Critical</div>
              </div>
            </div>
            <div class="card error">
              <div class="card-icon">❌</div>
              <div class="card-content">
                <div class="card-value">${summary.error}</div>
                <div class="card-label">Errors</div>
              </div>
            </div>
            <div class="card warning">
              <div class="card-icon">⚠️</div>
              <div class="card-content">
                <div class="card-value">${summary.warning}</div>
                <div class="card-label">Warnings</div>
              </div>
            </div>
            <div class="card suggestion">
              <div class="card-icon">💡</div>
              <div class="card-content">
                <div class="card-value">${summary.suggestion}</div>
                <div class="card-label">Suggestions</div>
              </div>
            </div>
            <div class="card info">
              <div class="card-icon">ℹ️</div>
              <div class="card-content">
                <div class="card-value">${summary.info}</div>
                <div class="card-label">Info</div>
              </div>
            </div>
            <div class="card total">
              <div class="card-icon">📊</div>
              <div class="card-content">
                <div class="card-value">${summary.total}</div>
                <div class="card-label">Total Issues</div>
              </div>
            </div>
          </div>

          <!-- Navigation Tabs -->
          <nav class="view-tabs">
            <button class="tab-btn ${this.currentView === 'issues' ? 'active' : ''}" data-view="issues">
              <span class="icon">📋</span> Issues (${summary.total})
            </button>
            <button class="tab-btn ${this.currentView === 'summary' ? 'active' : ''}" data-view="summary">
              <span class="icon">📈</span> Summary
            </button>
            <button class="tab-btn ${this.currentView === 'metrics' ? 'active' : ''}" data-view="metrics">
              <span class="icon">📊</span> Metrics
            </button>
            <button class="tab-btn ${this.currentView === 'insights' ? 'active' : ''}" data-view="insights">
              <span class="icon">💡</span> Insights
            </button>
          </nav>

          <!-- Controls -->
          <div class="control-bar">
            <div class="grouping-controls">
              <span>Group by:</span>
              <select id="groupBySelect">
                <option value="agent" ${this.currentGrouping === 'agent' ? 'selected' : ''}>Agent</option>
                <option value="type" ${this.currentGrouping === 'type' ? 'selected' : ''}>Type</option>
                <option value="file" ${this.currentGrouping === 'file' ? 'selected' : ''}>File</option>
                <option value="tag" ${this.currentGrouping === 'tag' ? 'selected' : ''}>Tag</option>
              </select>
            </div>
            <div class="filter-controls">
              <input type="text" id="searchInput" placeholder="Search issues...">
              <button id="filterBtn" title="Filter Options">
                <span class="icon">🔍</span> Filter
              </button>
              <button id="clearFiltersBtn" title="Clear All Filters">
                Clear
              </button>
            </div>
          </div>

          <!-- Main Content Area -->
          <main class="main-content">
            <!-- Issues View -->
            <div id="issuesView" class="view-content ${this.currentView === 'issues' ? 'active' : ''}">
              ${this.renderIssuesView(issues)}
            </div>

            <!-- Summary View -->
            <div id="summaryView" class="view-content ${this.currentView === 'summary' ? 'active' : ''}">
              ${this.renderSummaryView(summary, metrics)}
            </div>

            <!-- Metrics View -->
            <div id="metricsView" class="view-content ${this.currentView === 'metrics' ? 'active' : ''}">
              ${this.renderMetricsView(metrics)}
            </div>

            <!-- Insights View -->
            <div id="insightsView" class="view-content ${this.currentView === 'insights' ? 'active' : ''}">
              ${this.renderInsightsView(insights)}
            </div>
          </main>

          <!-- Status Bar -->
          <footer class="status-bar">
            <div class="status-item">
              <span class="icon">📁</span>
              <span>Files: ${Array.from(this.results.keys()).length}</span>
            </div>
            <div class="status-item">
              <span class="icon">🤖</span>
              <span>Agents: ${this.getUniqueAgents().length}</span>
            </div>
            <div class="status-item">
              <span class="icon">⏱️</span>
              <span>Total Time: ${this.formatTime(this.getTotalTimeSpent())}</span>
            </div>
            <div class="status-item" id="lastUpdated">
              <span class="icon">🕒</span>
              <span>${new Date().toLocaleTimeString()}</span>
            </div>
          </footer>
        </div>

        <!-- Issue Detail Modal -->
        <div id="issueModal" class="modal">
          <div class="modal-content">
            <div class="modal-header">
              <h2 id="modalTitle">Issue Details</h2>
              <button id="closeModalBtn" class="close-btn">&times;</button>
            </div>
            <div class="modal-body" id="modalBody">
              <!-- Filled by JavaScript -->
            </div>
            <div class="modal-footer">
              <button id="applyFixBtn" class="btn btn-primary">Apply Fix</button>
              <button id="dismissBtn" class="btn btn-secondary">Dismiss</button>
              <button id="copyBtn" class="btn btn-secondary">Copy Details</button>
            </div>
          </div>
        </div>

        <!-- Filter Panel -->
        <div id="filterPanel" class="filter-panel">
          <div class="filter-panel-content">
            <h3>Filter Options</h3>
            <div class="filter-section">
              <h4>Issue Type</h4>
              ${this.renderFilterCheckboxes('type', ['critical', 'error', 'warning', 'suggestion', 'info'])}
            </div>
            <div class="filter-section">
              <h4>Agent</h4>
              ${this.renderFilterCheckboxes('agent', this.getUniqueAgents())}
            </div>
            <div class="filter-section">
              <h4>Tags</h4>
              ${this.renderFilterCheckboxes('tag', this.getUniqueTags())}
            </div>
            <div class="filter-actions">
              <button id="applyFiltersBtn" class="btn btn-primary">Apply Filters</button>
              <button id="resetFiltersBtn" class="btn btn-secondary">Reset</button>
            </div>
          </div>
        </div>

        <script src="${scriptUri}"></script>
        <script>
          const vscode = acquireVsCodeApi();
          let currentIssues = ${JSON.stringify(issues)};
          let currentGrouping = '${this.currentGrouping}';
          let currentFilters = ${JSON.stringify(this.currentFilters)};

          // Initialize the app
          document.addEventListener('DOMContentLoaded', () => {
            initializeEventListeners();
            updateIssueCounts();
          });

          function initializeEventListeners() {
            // Tab navigation
            document.querySelectorAll('.tab-btn').forEach(btn => {
              btn.addEventListener('click', (e) => {
                const view = e.target.dataset.view;
                switchView(view);
              });
            });

            // Grouping control
            document.getElementById('groupBySelect').addEventListener('change', (e) => {
              currentGrouping = e.target.value;
              updateIssuesView();
            });

            // Search
            document.getElementById('searchInput').addEventListener('input', (e) => {
              filterIssuesBySearch(e.target.value);
            });

            // Filter button
            document.getElementById('filterBtn').addEventListener('click', () => {
              document.getElementById('filterPanel').style.display = 'block';
            });

            // Clear filters
            document.getElementById('clearFiltersBtn').addEventListener('click', () => {
              clearAllFilters();
            });

            // Export button
            document.getElementById('exportBtn').addEventListener('click', () => {
              vscode.postMessage({ command: 'exportResults' });
            });

            // Refresh button
            document.getElementById('refreshBtn').addEventListener('click', () => {
              vscode.postMessage({ command: 'refreshResults' });
            });

            // Modal close
            document.getElementById('closeModalBtn').addEventListener('click', () => {
              closeModal();
            });

            // Apply filters
            document.getElementById('applyFiltersBtn').addEventListener('click', () => {
              applyFilters();
            });

            // Reset filters
            document.getElementById('resetFiltersBtn').addEventListener('click', () => {
              resetFilters();
            });

            // Close filter panel on outside click
            document.addEventListener('click', (e) => {
              const filterPanel = document.getElementById('filterPanel');
              if (filterPanel.style.display === 'block' && 
                  !e.target.closest('.filter-panel') && 
                  !e.target.closest('#filterBtn')) {
                filterPanel.style.display = 'none';
              }
            });
          }

          function switchView(view) {
            // Update active tab
            document.querySelectorAll('.tab-btn').forEach(btn => {
              btn.classList.toggle('active', btn.dataset.view === view);
            });

            // Update active view
            document.querySelectorAll('.view-content').forEach(viewEl => {
              viewEl.classList.toggle('active', viewEl.id === view + 'View');
            });

            // Store current view
            vscode.postMessage({ command: 'setView', view: view });
          }

          function updateIssuesView() {
            const groupedIssues = groupIssues(currentIssues, currentGrouping, currentFilters);
            document.getElementById('issuesView').innerHTML = renderGroupedIssues(groupedIssues, currentGrouping);
            updateIssueCounts();
          }

          function filterIssuesBySearch(searchTerm) {
            const filtered = currentIssues.filter(issue => {
              return JSON.stringify(issue).toLowerCase().includes(searchTerm.toLowerCase());
            });
            const grouped = groupIssues(filtered, currentGrouping, currentFilters);
            document.getElementById('issuesView').innerHTML = renderGroupedIssues(grouped, currentGrouping);
          }

          function applyFilters() {
            const typeCheckboxes = document.querySelectorAll('input[name="type"]:checked');
            const agentCheckboxes = document.querySelectorAll('input[name="agent"]:checked');
            const tagCheckboxes = document.querySelectorAll('input[name="tag"]:checked');

            currentFilters.types = Array.from(typeCheckboxes).map(cb => cb.value);
            currentFilters.agents = Array.from(agentCheckboxes).map(cb => cb.value);
            currentFilters.tags = Array.from(tagCheckboxes).map(cb => cb.value);

            updateIssuesView();
            document.getElementById('filterPanel').style.display = 'none';
          }

          function resetFilters() {
            document.querySelectorAll('input[type="checkbox"]').forEach(cb => {
              cb.checked = true;
            });
            currentFilters = { types: [], agents: [], tags: [], files: [] };
            updateIssuesView();
          }

          function clearAllFilters() {
            document.getElementById('searchInput').value = '';
            resetFilters();
          }

          function showIssueDetails(issue) {
            document.getElementById('modalTitle').textContent = \`\${issue.type.toUpperCase()}: \${issue.message}\`;
            document.getElementById('modalBody').innerHTML = renderIssueDetails(issue);
            document.getElementById('issueModal').style.display = 'block';

            // Setup modal button handlers
            document.getElementById('applyFixBtn').onclick = () => {
              if (issue.fix) {
                vscode.postMessage({ 
                  command: 'applyFix', 
                  filePath: issue.filePath,
                  fix: issue.fix
                });
                closeModal();
              }
            };

            document.getElementById('dismissBtn').onclick = () => {
              vscode.postMessage({ 
                command: 'dismissIssue', 
                issueId: issue.id 
              });
              closeModal();
            };

            document.getElementById('copyBtn').onclick = () => {
              navigator.clipboard.writeText(JSON.stringify(issue, null, 2));
              vscode.postMessage({ command: 'showMessage', text: 'Issue details copied to clipboard' });
            };
          }

          function closeModal() {
            document.getElementById('issueModal').style.display = 'none';
          }

          function navigateToIssue(filePath, line, column) {
            vscode.postMessage({ 
              command: 'navigateToIssue', 
              filePath: filePath,
              line: line,
              column: column
            });
          }

          function updateIssueCounts() {
            const counts = {
              critical: currentIssues.filter(i => i.type === 'critical').length,
              error: currentIssues.filter(i => i.type === 'error').length,
              warning: currentIssues.filter(i => i.type === 'warning').length,
              suggestion: currentIssues.filter(i => i.type === 'suggestion').length,
              info: currentIssues.filter(i => i.type === 'info').length,
              total: currentIssues.length
            };

            // Update card values
            Object.keys(counts).forEach(type => {
              const card = document.querySelector(\`.card.\${type} .card-value\`);
              if (card) card.textContent = counts[type];
            });

            // Update tab count
            const issuesTab = document.querySelector('.tab-btn[data-view="issues"]');
            if (issuesTab) {
              issuesTab.innerHTML = \`<span class="icon">📋</span> Issues (\${counts.total})\`;
            }
          }

          // Listen for messages from extension
          window.addEventListener('message', event => {
            const message = event.data;
            switch (message.command) {
              case 'updateResults':
                currentIssues = message.issues;
                updateIssuesView();
                break;
              case 'showIssue':
                showIssueDetails(message.issue);
                break;
              case 'showMessage':
                showNotification(message.text, message.type || 'info');
                break;
            }
          });

          function showNotification(text, type) {
            const notification = document.createElement('div');
            notification.className = \`notification \${type}\`;
            notification.textContent = text;
            document.body.appendChild(notification);
            
            setTimeout(() => {
              notification.remove();
            }, 3000);
          }
        </script>
      </body>
      </html>
    `;
    }
    getInlineStyles() {
        return `
      :root {
        --color-critical: #dc3545;
        --color-error: #fd7e14;
        --color-warning: #ffc107;
        --color-suggestion: #17a2b8;
        --color-info: #6c757d;
        --color-success: #28a745;
        --color-primary: #007bff;
        --color-secondary: #6c757d;
        --color-light: #f8f9fa;
        --color-dark: #343a40;
        --color-background: #1e1e1e;
        --color-surface: #252526;
        --color-border: #3e3e42;
        --color-text: #cccccc;
        --color-text-muted: #888888;
        --font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
      }

      * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
      }

      body {
        font-family: var(--font-family);
        background-color: var(--color-background);
        color: var(--color-text);
        line-height: 1.6;
        overflow: hidden;
      }

      .app-container {
        display: flex;
        flex-direction: column;
        height: 100vh;
        max-height: 100vh;
      }

      .app-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 16px 20px;
        background-color: var(--color-surface);
        border-bottom: 1px solid var(--color-border);
      }

      .app-header h1 {
        font-size: 20px;
        font-weight: 600;
      }

      .header-controls {
        display: flex;
        gap: 8px;
      }

      button {
        padding: 6px 12px;
        border: 1px solid var(--color-border);
        background-color: var(--color-surface);
        color: var(--color-text);
        border-radius: 4px;
        cursor: pointer;
        font-size: 14px;
        display: flex;
        align-items: center;
        gap: 6px;
        transition: all 0.2s ease;
      }

      button:hover {
        background-color: var(--color-border);
      }

      button:active {
        transform: translateY(1px);
      }

      .btn-primary {
        background-color: var(--color-primary);
        border-color: var(--color-primary);
        color: white;
      }

      .btn-secondary {
        background-color: var(--color-secondary);
        border-color: var(--color-secondary);
        color: white;
      }

      .icon {
        font-size: 16px;
      }

      .summary-cards {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 12px;
        padding: 16px 20px;
        background-color: var(--color-surface);
      }

      .card {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px;
        border-radius: 8px;
        background-color: var(--color-background);
        border: 1px solid var(--color-border);
        transition: transform 0.2s ease;
      }

      .card:hover {
        transform: translateY(-2px);
      }

      .card.critical { border-left: 4px solid var(--color-critical); }
      .card.error { border-left: 4px solid var(--color-error); }
      .card.warning { border-left: 4px solid var(--color-warning); }
      .card.suggestion { border-left: 4px solid var(--color-suggestion); }
      .card.info { border-left: 4px solid var(--color-info); }
      .card.total { border-left: 4px solid var(--color-primary); }

      .card-icon {
        font-size: 24px;
      }

      .card-content {
        display: flex;
        flex-direction: column;
      }

      .card-value {
        font-size: 24px;
        font-weight: 700;
        line-height: 1;
      }

      .card-label {
        font-size: 12px;
        color: var(--color-text-muted);
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }

      .view-tabs {
        display: flex;
        background-color: var(--color-surface);
        border-bottom: 1px solid var(--color-border);
      }

      .tab-btn {
        flex: 1;
        padding: 12px 16px;
        border: none;
        border-bottom: 3px solid transparent;
        background: none;
        border-radius: 0;
        justify-content: center;
      }

      .tab-btn.active {
        border-bottom-color: var(--color-primary);
        background-color: rgba(0, 123, 255, 0.1);
      }

      .control-bar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 12px 20px;
        background-color: var(--color-surface);
        border-bottom: 1px solid var(--color-border);
      }

      .grouping-controls,
      .filter-controls {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      select,
      input[type="text"] {
        padding: 6px 12px;
        border: 1px solid var(--color-border);
        background-color: var(--color-background);
        color: var(--color-text);
        border-radius: 4px;
        font-size: 14px;
      }

      select:focus,
      input[type="text"]:focus {
        outline: none;
        border-color: var(--color-primary);
      }

      .main-content {
        flex: 1;
        overflow: auto;
        padding: 20px;
        background-color: var(--color-background);
      }

      .view-content {
        display: none;
      }

      .view-content.active {
        display: block;
      }

      .issue-group {
        margin-bottom: 20px;
        border: 1px solid var(--color-border);
        border-radius: 6px;
        overflow: hidden;
      }

      .group-header {
        padding: 12px 16px;
        background-color: var(--color-surface);
        border-bottom: 1px solid var(--color-border);
        cursor: pointer;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }

      .group-header:hover {
        background-color: var(--color-border);
      }

      .group-title {
        font-weight: 600;
        font-size: 16px;
      }

      .group-count {
        background-color: var(--color-dark);
        color: white;
        padding: 2px 8px;
        border-radius: 12px;
        font-size: 12px;
        font-weight: 600;
      }

      .group-content {
        padding: 0;
      }

      .issue-item {
        padding: 12px 16px;
        border-bottom: 1px solid var(--color-border);
        cursor: pointer;
        transition: background-color 0.2s ease;
      }

      .issue-item:last-child {
        border-bottom: none;
      }

      .issue-item:hover {
        background-color: rgba(0, 123, 255, 0.05);
      }

      .issue-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        margin-bottom: 8px;
      }

      .issue-type {
        display: inline-block;
        padding: 2px 8px;
        border-radius: 4px;
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }

      .issue-type.critical { background-color: var(--color-critical); color: white; }
      .issue-type.error { background-color: var(--color-error); color: white; }
      .issue-type.warning { background-color: var(--color-warning); color: black; }
      .issue-type.suggestion { background-color: var(--color-suggestion); color: white; }
      .issue-type.info { background-color: var(--color-info); color: white; }

      .issue-message {
        font-size: 14px;
        margin-bottom: 8px;
        line-height: 1.4;
      }

      .issue-meta {
        display: flex;
        gap: 12px;
        font-size: 12px;
        color: var(--color-text-muted);
      }

      .issue-location {
        display: flex;
        align-items: center;
        gap: 4px;
      }

      .issue-location:hover {
        color: var(--color-primary);
        text-decoration: underline;
      }

      .issue-tags {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-top: 8px;
      }

      .issue-tag {
        padding: 2px 6px;
        background-color: var(--color-dark);
        color: var(--color-text);
        border-radius: 10px;
        font-size: 10px;
      }

      .status-bar {
        display: flex;
        justify-content: space-between;
        padding: 8px 20px;
        background-color: var(--color-surface);
        border-top: 1px solid var(--color-border);
        font-size: 12px;
        color: var(--color-text-muted);
      }

      .status-item {
        display: flex;
        align-items: center;
        gap: 6px;
      }

      .modal {
        display: none;
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-color: rgba(0, 0, 0, 0.5);
        z-index: 1000;
      }

      .modal-content {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 90%;
        max-width: 800px;
        max-height: 90vh;
        background-color: var(--color-surface);
        border-radius: 8px;
        display: flex;
        flex-direction: column;
      }

      .modal-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 16px 20px;
        border-bottom: 1px solid var(--color-border);
      }

      .modal-body {
        flex: 1;
        padding: 20px;
        overflow-y: auto;
      }

      .modal-footer {
        padding: 16px 20px;
        border-top: 1px solid var(--color-border);
        display: flex;
        justify-content: flex-end;
        gap: 8px;
      }

      .close-btn {
        background: none;
        border: none;
        font-size: 24px;
        cursor: pointer;
        padding: 0;
        width: 30px;
        height: 30px;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .filter-panel {
        display: none;
        position: fixed;
        top: 0;
        right: 0;
        width: 300px;
        height: 100%;
        background-color: var(--color-surface);
        border-left: 1px solid var(--color-border);
        z-index: 900;
        overflow-y: auto;
      }

      .filter-panel-content {
        padding: 20px;
      }

      .filter-section {
        margin-bottom: 20px;
      }

      .filter-section h4 {
        margin-bottom: 10px;
        font-size: 14px;
      }

      .filter-checkbox {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 6px;
        font-size: 13px;
      }

      .filter-actions {
        display: flex;
        gap: 8px;
        margin-top: 20px;
      }

      .notification {
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 12px 20px;
        background-color: var(--color-primary);
        color: white;
        border-radius: 4px;
        z-index: 1100;
        animation: slideIn 0.3s ease;
      }

      @keyframes slideIn {
        from {
          transform: translateX(100%);
          opacity: 0;
        }
        to {
          transform: translateX(0);
          opacity: 1;
        }
      }

      .metrics-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 16px;
        margin-top: 20px;
      }

      .metric-card {
        padding: 16px;
        background-color: var(--color-surface);
        border-radius: 6px;
        border: 1px solid var(--color-border);
      }

      .metric-title {
        font-size: 14px;
        color: var(--color-text-muted);
        margin-bottom: 8px;
      }

      .metric-value {
        font-size: 24px;
        font-weight: 700;
      }

      .metric-bar {
        height: 6px;
        background-color: var(--color-border);
        border-radius: 3px;
        margin-top: 8px;
        overflow: hidden;
      }

      .metric-fill {
        height: 100%;
        background-color: var(--color-primary);
        border-radius: 3px;
      }

      .insights-list {
        list-style: none;
      }

      .insight-item {
        padding: 12px 16px;
        margin-bottom: 8px;
        background-color: var(--color-surface);
        border-left: 4px solid var(--color-primary);
        border-radius: 4px;
      }

      .insight-item.priority-high {
        border-left-color: var(--color-critical);
      }

      .insight-item.priority-medium {
        border-left-color: var(--color-warning);
      }

      .insight-item.priority-low {
        border-left-color: var(--color-suggestion);
      }
    `;
    }
    getAllIssues() {
        const issues = [];
        for (const [filePath, agentResults] of this.results.entries()) {
            for (const [agentName, result] of Object.entries(agentResults)) {
                result.issues.forEach(issue => {
                    issues.push({
                        ...issue,
                        sourceAgent: agentName,
                        filePath: filePath,
                    });
                });
            }
        }
        return issues;
    }
    calculateSummary() {
        const issues = this.getAllIssues();
        return {
            critical: issues.filter(i => i.type === 'critical').length,
            error: issues.filter(i => i.type === 'error').length,
            warning: issues.filter(i => i.type === 'warning').length,
            suggestion: issues.filter(i => i.type === 'suggestion').length,
            info: issues.filter(i => i.type === 'info').length,
            total: issues.length,
        };
    }
    calculateMetrics() {
        const issues = this.getAllIssues();
        const totalTime = this.getTotalTimeSpent();
        const files = Array.from(this.results.keys());
        // Calculate issue density
        const totalLines = this.estimateTotalLines();
        const issueDensity = totalLines > 0 ? issues.length / totalLines : 0;
        // Calculate agent effectiveness
        const agentEffectiveness = {};
        for (const [agentName, results] of this.getAgentResults()) {
            const totalIssues = results.reduce((sum, result) => sum + result.issues.length, 0);
            const criticalIssues = results.reduce((sum, result) => sum + result.issues.filter(i => i.type === 'critical' || i.type === 'error').length, 0);
            agentEffectiveness[agentName] = totalIssues > 0 ? criticalIssues / totalIssues : 0;
        }
        return {
            totalFiles: files.length,
            totalIssues: issues.length,
            issueDensity: issueDensity.toFixed(3),
            averageIssuesPerFile: files.length > 0 ? (issues.length / files.length).toFixed(1) : '0',
            totalTimeSpent: totalTime,
            agentEffectiveness,
            issueDistribution: {
                critical: issues.filter(i => i.type === 'critical').length,
                error: issues.filter(i => i.type === 'error').length,
                warning: issues.filter(i => i.type === 'warning').length,
                suggestion: issues.filter(i => i.type === 'suggestion').length,
                info: issues.filter(i => i.type === 'info').length,
            },
        };
    }
    extractInsights() {
        const issues = this.getAllIssues();
        const insights = [];
        const criticalIssues = issues.filter(i => i.type === 'critical').length;
        if (criticalIssues > 0) {
            insights.push({
                text: `🚨 ${criticalIssues} critical issues need immediate attention`,
                priority: 'high',
            });
        }
        const errorIssues = issues.filter(i => i.type === 'error').length;
        if (errorIssues > 5) {
            insights.push({
                text: `⚠️ ${errorIssues} error issues detected - consider addressing these soon`,
                priority: 'medium',
            });
        }
        const securityIssues = issues.filter(i => i.tags?.includes('security')).length;
        if (securityIssues > 0) {
            insights.push({
                text: `🔒 ${securityIssues} security-related issues found`,
                priority: securityIssues > 3 ? 'high' : 'medium',
            });
        }
        const performanceIssues = issues.filter(i => i.tags?.includes('performance')).length;
        if (performanceIssues > 0) {
            insights.push({
                text: `⚡ ${performanceIssues} performance issues detected`,
                priority: 'medium',
            });
        }
        const quickWins = issues.filter(i => i.type === 'suggestion' && i.confidence > 0.8 && i.fix).length;
        if (quickWins > 0) {
            insights.push({
                text: `✨ ${quickWins} quick wins available (high confidence, with fixes)`,
                priority: 'low',
            });
        }
        // Add insights based on agent results
        for (const [agentName, results] of this.getAgentResults()) {
            const totalIssues = results.reduce((sum, result) => sum + result.issues.length, 0);
            if (totalIssues > 10) {
                insights.push({
                    text: `🤖 ${agentName} agent found ${totalIssues} issues - consider reviewing these areas`,
                    priority: 'medium',
                });
            }
        }
        return insights;
    }
    renderIssuesView(issues) {
        if (issues.length === 0) {
            return `
        <div class="empty-state">
          <div class="empty-icon">📋</div>
          <h3>No Issues Found</h3>
          <p>Your code looks clean! No issues were detected by the AI reviewers.</p>
          <button onclick="vscode.postMessage({command: 'scanProject'})" class="btn btn-primary">
            Scan Project Again
          </button>
        </div>
      `;
        }
        const groupedIssues = this.groupIssues(issues, this.currentGrouping);
        let html = '';
        for (const [groupName, groupIssues] of Object.entries(groupedIssues)) {
            const groupTitle = this.formatGroupTitle(groupName, this.currentGrouping);
            const groupId = groupName.replace(/[^a-zA-Z0-9]/g, '-');
            html += `
        <div class="issue-group">
          <div class="group-header" onclick="toggleGroup('${groupId}')">
            <div class="group-title">${groupTitle}</div>
            <div class="group-count">${groupIssues.length}</div>
          </div>
          <div class="group-content" id="group-${groupId}">
            ${groupIssues.map(issue => this.renderIssueItem(issue)).join('')}
          </div>
        </div>
      `;
        }
        return html;
    }
    renderSummaryView(summary, metrics) {
        return `
      <div class="summary-view">
        <h2>Code Review Summary</h2>
        <p>Analysis completed on ${Array.from(this.results.keys()).length} files</p>
        
        <div class="metrics-grid">
          <div class="metric-card">
            <div class="metric-title">Files Analyzed</div>
            <div class="metric-value">${metrics.totalFiles}</div>
          </div>
          
          <div class="metric-card">
            <div class="metric-title">Total Issues</div>
            <div class="metric-value">${metrics.totalIssues}</div>
          </div>
          
          <div class="metric-card">
            <div class="metric-title">Issue Density</div>
            <div class="metric-value">${metrics.issueDensity}</div>
            <div class="metric-title">issues per line</div>
          </div>
          
          <div class="metric-card">
            <div class="metric-title">Average Issues per File</div>
            <div class="metric-value">${metrics.averageIssuesPerFile}</div>
          </div>
        </div>

        <h3 style="margin-top: 30px;">Issue Distribution</h3>
        <div style="display: flex; gap: 10px; margin-top: 15px;">
          ${Object.entries(summary)
            .map(([type, count]) => `
            <div style="flex: 1; text-align: center;">
              <div style="font-size: 20px; font-weight: bold; color: var(--color-${type})">
                ${count}
              </div>
              <div style="font-size: 12px; color: var(--color-text-muted); text-transform: uppercase;">
                ${type}
              </div>
            </div>
          `)
            .join('')}
        </div>

        <h3 style="margin-top: 30px;">Agent Performance</h3>
        <div style="margin-top: 15px;">
          ${Object.entries(metrics.agentEffectiveness || {})
            .map(([agent, effectiveness]) => `
            <div style="margin-bottom: 10px;">
              <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                <span>${agent}</span>
                <span>${(Number(effectiveness) * 100).toFixed(1)}% effectiveness</span>
              </div>
              <div class="metric-bar">
                <div class="metric-fill" style="width: ${Number(effectiveness) * 100}%"></div>
              </div>
            </div>
          `)
            .join('')}
        </div>
      </div>
    `;
    }
    renderMetricsView(metrics) {
        return `
      <div class="metrics-view">
        <h2>Detailed Metrics</h2>
        
        <div class="metrics-grid">
          ${Object.entries(metrics)
            .map(([key, value]) => {
            if (typeof value === 'object')
                return '';
            return `
              <div class="metric-card">
                <div class="metric-title">${this.formatMetricName(key)}</div>
                <div class="metric-value">${value}</div>
              </div>
            `;
        })
            .join('')}
        </div>

        <h3 style="margin-top: 30px;">Issue Type Distribution</h3>
        <div style="margin-top: 15px;">
          ${Object.entries(metrics.issueDistribution || {})
            .map(([type, count]) => `
            <div style="margin-bottom: 10px;">
              <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                <span style="text-transform: capitalize;">${type}</span>
                <span>${count}</span>
              </div>
              <div class="metric-bar">
                <div class="metric-fill" style="width: ${(Number(count) / metrics.totalIssues) * 100 || 0}%"></div>
              </div>
            </div>
          `)
            .join('')}
        </div>

        <h3 style="margin-top: 30px;">Analysis Performance</h3>
        <div style="margin-top: 15px;">
          <div class="metric-card">
            <div class="metric-title">Total Analysis Time</div>
            <div class="metric-value">${this.formatTime(metrics.totalTimeSpent)}</div>
          </div>
          <div class="metric-card">
            <div class="metric-title">Average Time per File</div>
            <div class="metric-value">${this.formatTime(metrics.totalTimeSpent / metrics.totalFiles)}</div>
          </div>
        </div>
      </div>
    `;
    }
    renderInsightsView(insights) {
        if (insights.length === 0) {
            return `
        <div class="empty-state">
          <div class="empty-icon">💡</div>
          <h3>No Insights Generated</h3>
          <p>Run a code analysis to generate insights about your codebase.</p>
          <button onclick="vscode.postMessage({command: 'scanProject'})" class="btn btn-primary">
            Run Analysis
          </button>
        </div>
      `;
        }
        return `
      <div class="insights-view">
        <h2>AI-Generated Insights</h2>
        <p style="margin-bottom: 20px; color: var(--color-text-muted);">
          These insights are generated based on the analysis of your codebase.
        </p>
        
        <ul class="insights-list">
          ${insights
            .map(insight => `
            <li class="insight-item priority-${insight.priority}">
              ${insight.text}
            </li>
          `)
            .join('')}
        </ul>

        <div style="margin-top: 30px; padding: 20px; background-color: var(--color-surface); border-radius: 6px;">
          <h3 style="margin-bottom: 10px;">Recommended Actions</h3>
          <ol style="padding-left: 20px; line-height: 1.8;">
            <li>Review and fix critical issues first</li>
            <li>Address security vulnerabilities promptly</li>
            <li>Implement quick wins to improve code quality</li>
            <li>Schedule time for technical debt reduction</li>
            <li>Consider the architectural insights for long-term planning</li>
          </ol>
        </div>
      </div>
    `;
    }
    renderIssueItem(issue) {
        const filePath = issue.filePath || 'Unknown file';
        const fileName = path.basename(filePath);
        const lineInfo = issue.line ? `:${issue.line}` : '';
        const confidencePercent = Math.round(issue.confidence * 100);
        return `
      <div class="issue-item" onclick="showIssueDetails(${JSON.stringify(issue).replace(/"/g, '&quot;')})">
        <div class="issue-header">
          <span class="issue-type ${issue.type}">${issue.type.toUpperCase()}</span>
          <span style="font-size: 12px; color: var(--color-text-muted);">
            ${confidencePercent}% confidence
          </span>
        </div>
        <div class="issue-message">${this.escapeHtml(issue.message)}</div>
        <div class="issue-meta">
          <div class="issue-location" onclick="event.stopPropagation(); navigateToIssue('${filePath}', ${issue.line || 1}, ${issue.column || 1})">
            <span class="icon">📄</span>
            <span>${fileName}${lineInfo}</span>
          </div>
          ${issue.sourceAgent
            ? `
            <div>
              <span class="icon">🤖</span>
              <span>${issue.sourceAgent}</span>
            </div>
          `
            : ''}
        </div>
        ${issue.tags && issue.tags.length > 0
            ? `
          <div class="issue-tags">
            ${issue.tags.map(tag => `<span class="issue-tag">${tag}</span>`).join('')}
          </div>
        `
            : ''}
      </div>
    `;
    }
    renderFilterCheckboxes(filterType, options) {
        return options
            .map(option => `
      <label class="filter-checkbox">
        <input type="checkbox" name="${filterType}" value="${option}" 
               ${this.currentFilters[filterType]?.includes(option) ||
            this.currentFilters[filterType]?.length === 0
            ? 'checked'
            : ''}>
        ${option}
      </label>
    `)
            .join('');
    }
    groupIssues(issues, grouping) {
        const groups = {};
        for (const issue of issues) {
            let groupKey = '';
            switch (grouping) {
                case 'agent':
                    groupKey = issue.sourceAgent || 'Unknown Agent';
                    break;
                case 'type':
                    groupKey = issue.type;
                    break;
                case 'file':
                    groupKey = issue.filePath || 'Unknown File';
                    break;
                case 'tag':
                    groupKey = issue.tags && issue.tags.length > 0 ? issue.tags[0] : 'No Tags';
                    break;
                default:
                    groupKey = 'Ungrouped';
            }
            if (!groups[groupKey]) {
                groups[groupKey] = [];
            }
            groups[groupKey].push(issue);
        }
        // Sort groups by number of issues (descending)
        return Object.fromEntries(Object.entries(groups).sort((a, b) => b[1].length - a[1].length));
    }
    formatGroupTitle(groupKey, grouping) {
        switch (grouping) {
            case 'agent':
                return groupKey;
            case 'type':
                return groupKey.charAt(0).toUpperCase() + groupKey.slice(1);
            case 'file':
                return path.basename(groupKey);
            case 'tag':
                return `#${groupKey}`;
            default:
                return groupKey;
        }
    }
    formatMetricName(metricName) {
        return metricName.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
    }
    formatTime(ms) {
        if (ms < 1000)
            return `${ms}ms`;
        if (ms < 60000)
            return `${(ms / 1000).toFixed(1)}s`;
        return `${(ms / 60000).toFixed(1)}m`;
    }
    getUniqueAgents() {
        const agents = new Set();
        for (const agentResults of this.results.values()) {
            Object.keys(agentResults).forEach(agent => agents.add(agent));
        }
        return Array.from(agents);
    }
    getUniqueTags() {
        const tags = new Set();
        for (const issue of this.getAllIssues()) {
            issue.tags?.forEach(tag => tags.add(tag));
        }
        return Array.from(tags);
    }
    getAgentResults() {
        const agentResults = new Map();
        for (const agentResultsMap of this.results.values()) {
            for (const [agentName, result] of Object.entries(agentResultsMap)) {
                if (!agentResults.has(agentName)) {
                    agentResults.set(agentName, []);
                }
                agentResults.get(agentName).push(result);
            }
        }
        return agentResults;
    }
    getTotalTimeSpent() {
        let totalTime = 0;
        for (const agentResults of this.results.values()) {
            for (const result of Object.values(agentResults)) {
                totalTime += result.timeSpent || 0;
            }
        }
        return totalTime;
    }
    estimateTotalLines() {
        // This is a rough estimate - in a real implementation, you'd want to count actual lines
        let totalLines = 0;
        for (const filePath of this.results.keys()) {
            try {
                const content = fs.readFileSync(filePath, 'utf-8');
                totalLines += content.split('\n').length;
            }
            catch {
                // Ignore errors
            }
        }
        return totalLines;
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
                case 'navigateToIssue':
                    await this.navigateToIssue(message.filePath, message.line, message.column);
                    break;
                case 'applyFix':
                    await this.applyFix(message.filePath, message.fix);
                    break;
                case 'dismissIssue':
                    await this.dismissIssue(message.issueId);
                    break;
                case 'exportResults':
                    await this.exportResults();
                    break;
                case 'refreshResults':
                    await this.refreshResults();
                    break;
                case 'setView':
                    this.currentView = message.view;
                    break;
                case 'setGrouping':
                    this.currentGrouping = message.grouping;
                    break;
                case 'showMessage':
                    vscode.window.showInformationMessage(message.text);
                    break;
            }
        }, undefined, this.context.subscriptions);
    }
    async navigateToIssue(filePath, line, column) {
        try {
            const uri = vscode.Uri.file(filePath);
            const document = await vscode.workspace.openTextDocument(uri);
            const editor = await vscode.window.showTextDocument(document);
            const position = new vscode.Position(line - 1, column - 1 || 0);
            editor.selection = new vscode.Selection(position, position);
            editor.revealRange(new vscode.Range(position, position));
        }
        catch (error) {
            vscode.window.showErrorMessage(`Could not open file: ${filePath}`);
        }
    }
    async applyFix(filePath, fix) {
        try {
            const uri = vscode.Uri.file(filePath);
            // const document = await vscode.workspace.openTextDocument(uri);
            const edit = new vscode.WorkspaceEdit();
            const [startLine, startCol, endLine, endCol] = fix.range;
            const range = new vscode.Range(new vscode.Position(startLine - 1, startCol - 1), new vscode.Position(endLine - 1, endCol - 1));
            edit.replace(uri, range, fix.replacement);
            await vscode.workspace.applyEdit(edit);
            vscode.window.showInformationMessage('Fix applied successfully!');
        }
        catch (error) {
            vscode.window.showErrorMessage(`Failed to apply fix: ${error}`);
        }
    }
    async dismissIssue(issueId) {
        // In a real implementation, you'd want to store dismissed issues
        // and filter them out from the display
        vscode.window.showInformationMessage(`Issue ${issueId} dismissed`);
    }
    async exportResults() {
        const saveUri = await vscode.window.showSaveDialog({
            filters: {
                JSON: ['json'],
                HTML: ['html'],
                Markdown: ['md'],
            },
        });
        if (!saveUri)
            return;
        const format = path.extname(saveUri.fsPath).slice(1);
        const issues = this.getAllIssues();
        const summary = this.calculateSummary();
        const metrics = this.calculateMetrics();
        let content = '';
        switch (format) {
            case 'json':
                content = JSON.stringify({
                    timestamp: new Date().toISOString(),
                    summary,
                    metrics,
                    issues,
                    files: Array.from(this.results.keys()),
                }, null, 2);
                break;
            case 'html':
                content = this.generateHtmlReport(issues, summary, metrics);
                break;
            case 'md':
                content = this.generateMarkdownReport(issues, summary, metrics);
                break;
        }
        try {
            await vscode.workspace.fs.writeFile(saveUri, Buffer.from(content, 'utf-8'));
            vscode.window.showInformationMessage(`Results exported to ${saveUri.fsPath}`);
        }
        catch (error) {
            vscode.window.showErrorMessage(`Failed to export results: ${error}`);
        }
    }
    async refreshResults() {
        // This would typically re-run the analysis or refresh the view
        if (this.panel) {
            this.panel.webview.html = this.getHtml();
        }
        vscode.window.showInformationMessage('Results view refreshed');
    }
    generateHtmlReport(issues, summary, metrics) {
        return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>AI Code Review Report</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 40px; }
          h1 { color: #333; }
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
        <h1>AI Code Review Report</h1>
        <p>Generated: ${new Date().toLocaleString()}</p>
        
        <div class="summary">
          <h2>Summary</h2>
          <p>Files Analyzed: ${metrics.totalFiles}</p>
          <p>Total Issues: ${summary.total}</p>
          <p>Critical: ${summary.critical}, Errors: ${summary.error}, Warnings: ${summary.warning}</p>
        </div>
        
        <h2>Issues</h2>
        ${issues
            .map(issue => `
          <div class="issue ${issue.type}">
            <h3>${issue.type.toUpperCase()}: ${issue.message}</h3>
            <p>File: ${issue.filePath}${issue.line ? `:${issue.line}` : ''}</p>
            <p>Agent: ${issue.sourceAgent || 'Unknown'}</p>
            ${issue.suggestion ? `<p><strong>Suggestion:</strong> ${issue.suggestion}</p>` : ''}
            <p>Confidence: ${Math.round(issue.confidence * 100)}%</p>
            ${issue.tags && issue.tags.length > 0 ? `<p>Tags: ${issue.tags.join(', ')}</p>` : ''}
          </div>
        `)
            .join('')}
      </body>
      </html>
    `;
    }
    generateMarkdownReport(issues, summary, metrics) {
        return `# AI Code Review Report

Generated: ${new Date().toLocaleString()}

## Summary
- Files Analyzed: ${metrics.totalFiles}
- Total Issues: ${summary.total}
- Critical: ${summary.critical}
- Errors: ${summary.error}
- Warnings: ${summary.warning}
- Suggestions: ${summary.suggestion}
- Info: ${summary.info}

## Issues

${issues
            .map(issue => `
### ${issue.type.toUpperCase()}: ${issue.message}

- **File:** ${issue.filePath}${issue.line ? `:${issue.line}` : ''}
- **Agent:** ${issue.sourceAgent || 'Unknown'}
- **Confidence:** ${Math.round(issue.confidence * 100)}%
${issue.suggestion ? `- **Suggestion:** ${issue.suggestion}` : ''}
${issue.tags && issue.tags.length > 0 ? `- **Tags:** ${issue.tags.join(', ')}` : ''}

---
`)
            .join('\n')}
`;
    }
}
exports.ReviewPanel = ReviewPanel;
//# sourceMappingURL=ReviewPanel.js.map