#!/bin/bash
# scripts/fix-imports.sh

# Update all agent files with proper imports
for file in src/agents/Enhanced*.ts src/agents/IntegrationAgent.ts; do
  if [ -f "$file" ]; then
    # Create a backup
    cp "$file" "$file.bak"
    
    # Add imports to the beginning of the file
    cat > "$file.tmp" << 'EOF'
import * as vscode from 'vscode';
import { 
  EnhancedBaseAgent, 
  EnhancedAnalysisResult, 
  AnalysisOptions 
} from './EnhancedBaseAgent';
EOF
    
    # Append the original content (skip existing imports)
    tail -n +2 "$file" >> "$file.tmp"
    
    # Replace the original file
    mv "$file.tmp" "$file"
  fi
done

echo "Fixed imports in all agent files"