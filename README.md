# Gemini Multi-Agent Code Reviewer for VS Code

[![VS Code Marketplace](https://img.shields.io/visual-studio-marketplace/v/your-publisher.gemini-code-reviewer)](https://marketplace.visualstudio.com/items?itemName=your-publisher.gemini-code-reviewer)
[![Downloads](https://img.shields.io/visual-studio-marketplace/d/your-publisher.gemini-code-reviewer)](https://marketplace.visualstudio.com/items?itemName=your-publisher.gemini-code-reviewer)
[![Rating](https://img.shields.io/visual-studio-marketplace/r/your-publisher.gemini-code-reviewer)](https://marketplace.visualstudio.com/items?itemName=your-publisher.gemini-code-reviewer)
[![License](https://img.shields.io/github/license/your-username/gemini-code-reviewer)](LICENSE)

A powerful VS Code extension that uses Google's Gemini AI to perform automated code reviews through a sophisticated multi-agent system. Each agent specializes in a different aspect of code quality, providing comprehensive analysis and actionable suggestions.

## 🚀 Features

### 🤖 **Multi-Agent Architecture**
- **Code Quality Agent**: Detects code smells, best practices violations, and maintainability issues
- **Security Agent**: Identifies vulnerabilities, security risks, and compliance issues
- **Performance Agent**: Finds bottlenecks, inefficient algorithms, and memory issues
- **Documentation Agent**: Analyzes comment quality, documentation coverage, and API documentation
- **Architecture Agent**: Evaluates design patterns, architectural consistency, and scalability concerns
- **Integration Agent**: Synthesizes findings from all agents and provides prioritized recommendations

### 🎯 **Smart Hybrid Analysis**
- **Local Heuristics**: Fast, offline analysis for common patterns
- **AI-Powered Deep Analysis**: Gemini AI for complex scenarios and edge cases
- **Intelligent Routing**: Automatically decides when to use AI vs local analysis

### 🛠️ **Actionable Insights**
- **Quick Fixes**: Apply suggestions directly from the editor
- **Context-Aware Suggestions**: Recommendations based on your codebase
- **Priority Scoring**: Issues ranked by severity and impact
- **Technical Debt Assessment**: Quantify and track code quality over time

### 📊 **Comprehensive Reporting**
- **Interactive Tree View**: Browse issues by type, agent, file, or tags
- **Metrics Dashboard**: Quality scores, security ratings, and performance benchmarks
- **Export Options**: JSON, HTML, Markdown, and CSV reports
- **Trend Analysis**: Track improvements over time

## 📦 Installation

### From VS Code Marketplace
1. Open VS Code
2. Go to Extensions (`Ctrl+Shift+X`)
3. Search for "Gemini Multi-Agent Code Reviewer"
4. Click Install

### From VSIX
1. Download the `.vsix` file from the releases page
2. In VS Code, go to Extensions
3. Click the `...` menu and select "Install from VSIX..."
4. Select the downloaded file

## 🔧 Configuration

### Prerequisites
1. **Google Gemini API Key**: Get one from [Google AI Studio](https://makersuite.google.com/app/apikey)
2. **VS Code**: Version 1.85.0 or higher

### Quick Setup
1. Open VS Code Settings (`Ctrl+,`)
2. Search for "Gemini Code Reviewer"
3. Enter your API key
4. Configure your preferences

### Advanced Configuration
Open the settings UI by running `Gemini: Open Settings` from the command palette:

#### Authentication
- **API Key**: Your Google Gemini API key
- **Authentication Method**: API Key, OAuth, or Service Account
- **Model Selection**: Choose between Gemini Flash and Pro models

#### Agents
- **Enabled Agents**: Select which agents to run
- **Analysis Threshold**: Control when AI analysis is triggered
- **Local Analysis**: Enable fast local heuristics

#### Analysis
- **File Patterns**: Customize which files to include/exclude
- **Max File Size**: Skip files larger than this size
- **Auto Scan**: Scan files automatically on save

#### User Interface
- **Issue Grouping**: How to organize issues in the tree view
- **Notifications**: Control when to show notifications
- **Theme Integration**: Match VS Code theme

## 🎮 Usage

### Basic Commands

| Command | Shortcut | Description |
|---------|----------|-------------|
| `Gemini: Scan Current File` | `Ctrl+Shift+G` | Analyze the active file |
| `Gemini: Scan Project` | `Ctrl+Shift+P G` | Analyze entire project |
| `Gemini: Show Results` | `Ctrl+Shift+R` | Open review panel |
| `Gemini: Open Settings` | | Open settings UI |
| `Gemini: Test Connection` | | Test Gemini API connection |

### Workflow

1. **Scan Your Code**
   - Use `Ctrl+Shift+G` to scan the current file
   - Or use `Ctrl+Shift+P` and type "Gemini: Scan Project" for the whole project

2. **Review Findings**
   - The AI Code Review panel will open automatically
   - Browse issues by severity, agent, or file
   - Click any issue to navigate to the relevant code

3. **Apply Fixes**
   - Click the lightbulb (`Ctrl+.`) next to issues
   - Select "Apply Fix" from the quick actions
   - Or use the buttons in the review panel

4. **Track Progress**
   - View quality scores and metrics
   - Export reports for team sharing
   - Monitor trends over time

## 📚 Supported Languages

The extension supports a wide range of programming languages:

- **Web**: JavaScript, TypeScript, JSX, TSX, HTML, CSS, SCSS
- **Backend**: Python, Java, C#, Go, Rust, Ruby, PHP, Kotlin
- **Systems**: C, C++, Rust, Go
- **Scripting**: Bash, PowerShell, Lua, Perl
- **Data**: SQL, JSON, YAML, XML
- **Documentation**: Markdown, Text files

## 🏗️ Architecture

### System Design

### Agent Responsibilities

| Agent | Focus Areas | Key Capabilities |
|-------|-------------|------------------|
| **Code Quality** | Maintainability, Best Practices | Complexity analysis, Code smells, SOLID principles |
| **Security** | Vulnerabilities, Compliance | Injection detection, Secrets scanning, OWASP Top 10 |
| **Performance** | Optimization, Efficiency | Algorithm analysis, Memory usage, I/O patterns |
| **Documentation** | Clarity, Completeness | Docstring coverage, Comment quality, API docs |
| **Architecture** | Design, Scalability | Design patterns, Dependency analysis, Layering |
| **Integration** | Synthesis, Prioritization | Conflict resolution, Action planning, Metrics |

## 🔒 Privacy & Security

### Data Handling
- **Your Code**: Only sent to Google Gemini API when AI analysis is needed
- **API Keys**: Stored securely in VS Code's configuration system
- **Local Analysis**: Runs entirely offline for privacy-sensitive code

### Security Features
- **No Data Storage**: We don't store your code or analysis results
- **Configurable Privacy**: Choose which files to analyze
- **Local-Only Mode**: Disable AI features for complete privacy

### Compliance
- **GDPR Ready**: No personal data collection
- **Enterprise Ready**: Works with on-premise installations
- **Audit Trail**: Detailed logs of all analysis activities

## 🚦 Performance

### Optimization Strategies
- **Smart Caching**: Results cached to avoid redundant analysis
- **Parallel Processing**: Multiple agents run concurrently
- **Incremental Analysis**: Only changed files re-analyzed
- **Resource Management**: Configurable limits for large projects

### Expected Performance
- **Small File (<100 lines)**: < 2 seconds
- **Medium File (100-1000 lines)**: 2-10 seconds
- **Large File (>1000 lines)**: 10-30 seconds
- **Full Project (100 files)**: 1-5 minutes

## 🐛 Troubleshooting

### Common Issues

#### API Connection Errors
```bash
# Check if API key is valid
Error: Invalid API key format

# Solution:
# 1. Verify your API key at https://makersuite.google.com/app/apikey
# 2. Update the key in settings
# 3. Test connection using "Gemini: Test Connection"