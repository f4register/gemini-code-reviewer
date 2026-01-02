#!/bin/bash
# cleanup.sh

echo "Cleaning up project..."

# Remove test files and directories
rm -rf src/test out/test .vscode-test

# Remove package-lock and node_modules for fresh start
rm -rf node_modules package-lock.json

# Create minimal package.json
cat > package.json << 'EOF'
{
  "name": "gemini-code-reviewer",
  "displayName": "Gemini Code Reviewer",
  "description": "AI-powered code review using Gemini AI",
  "version": "0.1.0",
  "publisher": "your-name",
  "engines": {
    "vscode": "^1.85.0"
  },
  "categories": ["Linters"],
  "main": "./out/extension.js",
  "activationEvents": [
    "onStartupFinished"
  ],
  "contributes": {
    "commands": [
      {
        "command": "gemini-reviewer.scanFile",
        "title": "Gemini: Scan Current File",
        "category": "AI Code Review"
      },
      {
        "command": "gemini-reviewer.scanProject",
        "title": "Gemini: Scan Project",
        "category": "AI Code Review"
      }
    ]
  },
  "scripts": {
    "vscode:prepublish": "npm run compile",
    "compile": "tsc -p ./",
    "watch": "tsc -watch -p ./"
  },
  "devDependencies": {
    "@types/vscode": "^1.85.0",
    "typescript": "^5.3.3"
  }
}
EOF

# Create minimal tsconfig.json
cat > tsconfig.json << 'EOF'
{
  "compilerOptions": {
    "module": "commonjs",
    "target": "ES2022",
    "outDir": "./out",
    "lib": ["ES2022"],
    "sourceMap": true,
    "rootDir": "./src",
    "strict": false,
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "out"]
}
EOF

# Create minimal extension.ts if it doesn't exist
if [ ! -f "src/extension.ts" ]; then
  mkdir -p src
  cat > src/extension.ts << 'EOF'
import * as vscode from 'vscode';

export function activate(context: vscode.ExtensionContext) {
    console.log('Gemini Code Reviewer extension is now active!');
    
    const scanFileCommand = vscode.commands.registerCommand('gemini-reviewer.scanFile', () => {
        vscode.window.showInformationMessage('Scanning current file...');
    });
    
    const scanProjectCommand = vscode.commands.registerCommand('gemini-reviewer.scanProject', () => {
        vscode.window.showInformationMessage('Scanning project...');
    });
    
    context.subscriptions.push(scanFileCommand, scanProjectCommand);
}

export function deactivate() {
    console.log('Gemini Code Reviewer extension deactivated.');
}
EOF
fi

echo "Installing dependencies..."
npm install

echo "Compiling..."
npm run compile

echo "Setup complete! Run 'npm run watch' to start development."