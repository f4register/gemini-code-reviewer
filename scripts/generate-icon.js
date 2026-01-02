#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// Generate a simple SVG icon for the extension
const svgIcon = `
<svg width="128" height="128" viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#4285F4"/>
      <stop offset="50%" stop-color="#34A853"/>
      <stop offset="100%" stop-color="#FBBC05"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="20" fill="url(#gradient)"/>
  <path d="M32 64L56 40L80 64L56 88L32 64Z" fill="white"/>
  <path d="M56 40L80 64L104 40L80 16L56 40Z" fill="white" opacity="0.8"/>
  <path d="M80 64L104 88L80 112L56 88L80 64Z" fill="white" opacity="0.6"/>
  <circle cx="96" cy="96" r="8" fill="#EA4335"/>
</svg>
`;

const iconPath = path.join(__dirname, '..', 'media', 'icon.svg');
const iconDir = path.dirname(iconPath);

if (!fs.existsSync(iconDir)) {
  fs.mkdirSync(iconDir, { recursive: true });
}

fs.writeFileSync(iconPath, svgIcon.trim());
console.log(`✅ Icon generated at ${iconPath}`);