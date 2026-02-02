// AI Integration Examples
// Copy the relevant code into main.js's send-ai-message handler

// ==================================================
// OPTION 1: Claude Code CLI Integration
// ==================================================
// Prerequisites: Install Claude Code CLI
// See: https://docs.anthropic.com/claude-code

const { exec } = require('child_process');

ipcMain.handle('send-ai-message', async (event, message, context) => {
  if (!currentProjectPath) {
    return { success: false, error: 'No project selected' };
  }
  
  return new Promise((resolve) => {
    // Build context for Claude Code
    let prompt = message;
    if (context.selectedElement) {
      prompt += `\n\nCurrent selection: ${context.selectedElement}`;
    }
    if (context.changes && context.changes.length > 0) {
      prompt += `\n\nRecent changes: ${JSON.stringify(context.changes)}`;
    }
    
    exec(
      `claude-code "${prompt}"`,
      { cwd: currentProjectPath },
      (error, stdout, stderr) => {
        if (error) {
          resolve({ success: false, error: error.message });
        } else {
          resolve({ success: true, response: stdout });
        }
      }
    );
  });
});

// ==================================================
// OPTION 2: Anthropic API Direct Integration
// ==================================================
// Prerequisites: 
// 1. npm install @anthropic-ai/sdk
// 2. Set ANTHROPIC_API_KEY environment variable

const Anthropic = require('@anthropic-ai/sdk');

// Initialize client (do this at the top of main.js)
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY || 'your-api-key-here'
});

ipcMain.handle('send-ai-message', async (event, message, context) => {
  try {
    // Build context message
    let systemPrompt = `You are a helpful design assistant. The designer is reviewing code and making visual adjustments.`;
    
    if (currentProjectPath) {
      systemPrompt += `\n\nProject: ${currentProjectPath}`;
    }
    if (context.branch) {
      systemPrompt += `\nBranch: ${context.branch}`;
    }
    
    let userMessage = message;
    if (context.selectedElement) {
      userMessage += `\n\nCurrently selected element: ${context.selectedElement}`;
    }
    if (context.changes && context.changes.length > 0) {
      userMessage += `\n\nRecent changes made:\n${JSON.stringify(context.changes, null, 2)}`;
    }
    
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 2048,
      system: systemPrompt,
      messages: [{
        role: 'user',
        content: userMessage
      }]
    });
    
    return {
      success: true,
      response: response.content[0].text
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
});

// ==================================================
// OPTION 3: OpenAI Integration (if preferred)
// ==================================================
// Prerequisites:
// 1. npm install openai
// 2. Set OPENAI_API_KEY environment variable

const OpenAI = require('openai');

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

ipcMain.handle('send-ai-message', async (event, message, context) => {
  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content: 'You are a helpful design assistant helping a designer review and adjust code.'
        },
        {
          role: 'user',
          content: message
        }
      ]
    });
    
    return {
      success: true,
      response: completion.choices[0].message.content
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
});

// ==================================================
// OPTION 4: Local AI Model (Ollama)
// ==================================================
// Prerequisites: Install Ollama and pull a model
// See: https://ollama.ai

const axios = require('axios');

ipcMain.handle('send-ai-message', async (event, message, context) => {
  try {
    const response = await axios.post('http://localhost:11434/api/generate', {
      model: 'codellama', // or another model
      prompt: message,
      stream: false
    });
    
    return {
      success: true,
      response: response.data.response
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
});

// ==================================================
// Advanced: File-Aware AI Assistant
// ==================================================
// This version can read relevant files and provide context

ipcMain.handle('send-ai-message', async (event, message, context) => {
  if (!currentProjectPath) {
    return { success: false, error: 'No project selected' };
  }
  
  try {
    // Gather relevant files
    const relevantFiles = [];
    
    if (context.selectedElement) {
      // Try to find CSS files
      const cssFiles = await getFilesRecursively(currentProjectPath);
      const cssOnly = cssFiles.filter(f => f.endsWith('.css'));
      
      for (const file of cssOnly.slice(0, 3)) { // Limit to 3 files
        const content = await fs.readFile(file, 'utf-8');
        relevantFiles.push({
          path: file.replace(currentProjectPath, ''),
          content: content.slice(0, 2000) // First 2000 chars
        });
      }
    }
    
    const systemPrompt = `You are a design assistant. Help the designer make code changes.
    
Project: ${currentProjectPath}
Branch: ${context.branch || 'unknown'}
Selected element: ${context.selectedElement || 'none'}

Relevant files:
${relevantFiles.map(f => `${f.path}:\n${f.content}`).join('\n\n')}`;

    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 2048,
      system: systemPrompt,
      messages: [{
        role: 'user',
        content: message
      }]
    });
    
    return {
      success: true,
      response: response.content[0].text
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
});

// ==================================================
// Setting Environment Variables
// ==================================================

// On macOS/Linux, add to ~/.zshrc or ~/.bashrc:
// export ANTHROPIC_API_KEY="your-key-here"

// On Windows, in PowerShell:
// $env:ANTHROPIC_API_KEY="your-key-here"

// Or create a .env file in the project root:
// ANTHROPIC_API_KEY=your-key-here

// Then use dotenv package:
// npm install dotenv
// Add to top of main.js:
// require('dotenv').config();
