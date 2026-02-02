// State management
let currentProject = null;
let currentBranch = null;
let selectedElement = null;
let inspectorMode = false;
let changes = [];
let currentStyles = {};

// Panel resize state
let isResizing = false;
let currentResizeHandle = null;
let startX = 0;
let startY = 0;
let startWidth = 0;
let startHeight = 0;

// UI Elements
const selectRepoBtn = document.getElementById('selectRepoBtn');
const branchSelect = document.getElementById('branchSelect');
const checkoutBtn = document.getElementById('checkoutBtn');
const currentBranchEl = document.getElementById('currentBranch');
const startServerBtn = document.getElementById('startServerBtn');
const stopServerBtn = document.getElementById('stopServerBtn');
const serverCommand = document.getElementById('serverCommand');
const previewFrame = document.getElementById('previewFrame');
const previewUrl = document.getElementById('previewUrl');
const refreshPreview = document.getElementById('refreshPreview');
const toggleInspector = document.getElementById('toggleInspector');
const chatInput = document.getElementById('chatInput');
const sendChatBtn = document.getElementById('sendChatBtn');
const chatMessages = document.getElementById('chatMessages');
const fileList = document.getElementById('fileList');
const consoleOutput = document.getElementById('consoleOutput');
const clearConsole = document.getElementById('clearConsole');
const cssEditor = document.getElementById('cssEditor');
const elementInfo = document.getElementById('elementInfo');
const applyChanges = document.getElementById('applyChanges');
const saveToFile = document.getElementById('saveToFile');
const changeLog = document.getElementById('changeLog');
const commitMessage = document.getElementById('commitMessage');
const commitBtn = document.getElementById('commitBtn');
const pushBtn = document.getElementById('pushBtn');

// Initialize
init();

function init() {
  setupEventListeners();
  setupPanelResizing();
  setupCollapsibleSections();
  log('Application started. Select a project to begin.', 'info');

  // Listen for console messages from webview (inspector communication)
  previewFrame.addEventListener('console-message', (event) => {
    const message = event.message;
    // Check if this is an inspector message
    if (message && message.startsWith('__INSPECTOR_MESSAGE__')) {
      try {
        const data = JSON.parse(message.replace('__INSPECTOR_MESSAGE__', ''));
        if (data.type === 'element-selected') {
          handleIframeElementSelected(data);
        }
      } catch (e) {
        console.error('Error parsing inspector message:', e);
      }
    }
  });

  // Listen for webview ready
  previewFrame.addEventListener('dom-ready', () => {
    log('Preview loaded', 'info');
    if (inspectorMode) {
      setupInspector();
    }
  });

  // Listen for messages from iframe (fallback for postMessage)
  window.addEventListener('message', (event) => {
    if (event.data.type === 'element-selected') {
      handleIframeElementSelected(event.data);
    }
  });
}

function setupEventListeners() {
  // Repo selection
  selectRepoBtn.addEventListener('click', async () => {
    const result = await window.electronAPI.selectRepo();
    if (result) {
      await loadProject(result.path);
    }
  });

  // Branch management
  checkoutBtn.addEventListener('click', async () => {
    const branch = branchSelect.value;
    if (branch) {
      const result = await window.electronAPI.checkoutBranch(branch);
      if (result.success) {
        await updateCurrentBranch();
        log(`Checked out branch: ${branch}`, 'success');
      } else {
        log(`Error checking out branch: ${result.error}`, 'error');
      }
    }
  });

  // Dev server
  startServerBtn.addEventListener('click', async () => {
    const command = serverCommand.value || 'npm run dev';
    const result = await window.electronAPI.startDevServer(command);
    if (result.success) {
      log('Starting dev server...', 'info');
      startServerBtn.style.display = 'none';
      stopServerBtn.style.display = 'block';
      serverCommand.disabled = true;
      
      // Wait a bit then load preview
      setTimeout(() => {
        previewFrame.src = previewUrl.value;
      }, 3000);
    } else {
      log(`Error starting dev server: ${result.error}`, 'error');
    }
  });

  stopServerBtn.addEventListener('click', async () => {
    await window.electronAPI.stopDevServer();
    log('Dev server stopped', 'info');
    startServerBtn.style.display = 'block';
    stopServerBtn.style.display = 'none';
    serverCommand.disabled = false;
  });

  // Preview controls
  refreshPreview.addEventListener('click', () => {
    previewFrame.src = previewFrame.src;
  });

  toggleInspector.addEventListener('click', () => {
    inspectorMode = !inspectorMode;
    toggleInspector.textContent = inspectorMode ? 'Disable Inspector' : 'Enable Inspector';
    toggleInspector.style.background = inspectorMode ? '#107c10' : '#3a3a3a';
    
    if (inspectorMode) {
      setupInspector();
      log('Inspector mode enabled. Click elements in the preview to edit.', 'info');
    } else {
      removeInspector();
    }
  });

  // Preview frame loaded (webview uses 'did-finish-load' or 'dom-ready')
  previewFrame.addEventListener('did-finish-load', () => {
    if (inspectorMode) {
      setupInspector();
    }
  });

  // AI Chat
  sendChatBtn.addEventListener('click', sendAIMessage);
  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      sendAIMessage();
    }
  });

  // Visual editor
  applyChanges.addEventListener('click', applyStyleChanges);
  saveToFile.addEventListener('click', saveStylesToFile);

  // Git operations
  commitBtn.addEventListener('click', async () => {
    const message = commitMessage.value.trim();
    if (!message) {
      log('Please enter a commit message', 'error');
      return;
    }
    
    const result = await window.electronAPI.commitChanges(message);
    if (result.success) {
      log('Changes committed successfully', 'success');
      commitMessage.value = '';
      pushBtn.disabled = false;
    } else {
      log(`Error committing: ${result.error}`, 'error');
    }
  });

  pushBtn.addEventListener('click', async () => {
    const result = await window.electronAPI.pushChanges();
    if (result.success) {
      log('Changes pushed successfully', 'success');
    } else {
      log(`Error pushing: ${result.error}`, 'error');
    }
  });

  // Console
  clearConsole.addEventListener('click', () => {
    consoleOutput.innerHTML = '';
  });

  // Dev server output
  window.electronAPI.onDevServerOutput((data) => {
    log(data, 'info');
  });

  window.electronAPI.onFileChanged((path) => {
    log(`File changed: ${path}`, 'info');
  });

  // CSS input listeners - apply changes when field is exited (blur) or changed (select)
  const cssInputs = [
    // Frame (dimensions)
    { id: 'cssWidth', prop: 'width' },
    { id: 'cssHeight', prop: 'height' },
    { id: 'cssMinWidth', prop: 'minWidth' },
    { id: 'cssMinHeight', prop: 'minHeight' },
    { id: 'cssMaxWidth', prop: 'maxWidth' },
    { id: 'cssMaxHeight', prop: 'maxHeight' },
    { id: 'cssBorderRadius', prop: 'borderRadius' },
    // Constraints (position)
    { id: 'cssPosition', prop: 'position' },
    { id: 'cssTop', prop: 'top' },
    { id: 'cssRight', prop: 'right' },
    { id: 'cssBottom', prop: 'bottom' },
    { id: 'cssLeft', prop: 'left' },
    // Auto layout
    { id: 'cssDisplay', prop: 'display' },
    { id: 'cssFlexDirection', prop: 'flexDirection' },
    { id: 'cssFlexWrap', prop: 'flexWrap' },
    { id: 'cssJustifyContent', prop: 'justifyContent' },
    { id: 'cssAlignItems', prop: 'alignItems' },
    { id: 'cssGap', prop: 'gap' },
    { id: 'cssPadding', prop: 'padding' },
    // Layer
    { id: 'cssMargin', prop: 'margin' },
    { id: 'cssZIndex', prop: 'zIndex' },
    // Fill
    { id: 'cssBackgroundColor', prop: 'backgroundColor' },
    { id: 'cssOpacity', prop: 'opacity' },
    // Stroke
    { id: 'cssBorderColor', prop: 'borderColor' },
    { id: 'cssBorderWidth', prop: 'borderWidth' },
    { id: 'cssBorderStyle', prop: 'borderStyle' },
    // Text
    { id: 'cssFontFamily', prop: 'fontFamily' },
    { id: 'cssFontSize', prop: 'fontSize' },
    { id: 'cssFontWeight', prop: 'fontWeight' },
    { id: 'cssLineHeight', prop: 'lineHeight' },
    { id: 'cssLetterSpacing', prop: 'letterSpacing' },
    { id: 'cssParagraphSpacing', prop: 'marginBottom' }, // Paragraph spacing maps to margin-bottom for text
    { id: 'cssColor', prop: 'color' },
    { id: 'cssTextAlign', prop: 'textAlign' },
    { id: 'cssTextDecoration', prop: 'textDecoration' },
    { id: 'cssTextTransform', prop: 'textTransform' },
    // Effects
    { id: 'cssBoxShadow', prop: 'boxShadow' },
    { id: 'cssOverflow', prop: 'overflow' }
  ];

  cssInputs.forEach(({ id, prop }) => {
    const el = document.getElementById(id);
    if (el) {
      // Use 'change' for select elements (fires when selection changes)
      // Use 'blur' for text inputs (fires when field loses focus)
      if (el.tagName === 'SELECT') {
        el.addEventListener('change', () => applyStyleToPreview(prop, el.value));
      } else if (el.type !== 'hidden') {
        el.addEventListener('blur', () => applyStyleToPreview(prop, el.value));
        // Also apply on Enter key
        el.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            el.blur(); // This will trigger the blur event
          }
        });
      }
    }
  });

  // Figma-style button group handlers
  document.querySelectorAll('.figma-btn[data-target]').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target;
      const value = btn.dataset.value;
      const hiddenInput = document.getElementById(targetId);

      // Update hidden input
      if (hiddenInput) {
        hiddenInput.value = value;
      }

      // Update button states in the group
      const btnGroup = btn.closest('.figma-btn-group');
      if (btnGroup) {
        btnGroup.querySelectorAll('.figma-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      }

      // Map target IDs to CSS properties
      const propMap = {
        'cssDisplay': 'display',
        'cssFlexDirection': 'flexDirection',
        'cssFlexWrap': 'flexWrap',
        'cssTextAlign': 'textAlign',
        'cssJustifyContent': 'justifyContent',
        'cssAlignItems': 'alignItems',
        'cssTextDecoration': 'textDecoration'
      };

      const prop = propMap[targetId];
      if (prop) {
        // Special handling for flex wrap
        if (targetId === 'cssFlexWrap' && value === 'wrap') {
          applyStyleToPreview('display', 'flex');
          applyStyleToPreview('flexWrap', 'wrap');
        } else {
          applyStyleToPreview(prop, value);
        }
      }
    });
  });

  // Alignment matrix handlers
  document.querySelectorAll('.figma-align-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const justifyValue = btn.dataset.justify;
      const alignValue = btn.dataset.align;

      // Update hidden inputs
      const justifyInput = document.getElementById('cssJustifyContent');
      const alignInput = document.getElementById('cssAlignItems');

      if (justifyInput) justifyInput.value = justifyValue;
      if (alignInput) alignInput.value = alignValue;

      // Update button states
      document.querySelectorAll('.figma-align-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      // Apply to preview
      applyStyleToPreview('display', 'flex');
      applyStyleToPreview('justifyContent', justifyValue);
      applyStyleToPreview('alignItems', alignValue);
    });
  });

  // Collapsible section headers
  document.querySelectorAll('.figma-section-header-toggle').forEach(header => {
    header.addEventListener('click', () => {
      const section = header.closest('.figma-section');
      if (section) {
        section.classList.toggle('figma-section-collapsed');
      }
    });
  });

  // Toggle buttons (corners, padding)
  const toggleCorners = document.getElementById('toggleCorners');
  if (toggleCorners) {
    toggleCorners.addEventListener('click', () => {
      toggleCorners.classList.toggle('active');
      // Could expand to show individual corner inputs
    });
  }

  const togglePadding = document.getElementById('togglePadding');
  if (togglePadding) {
    togglePadding.addEventListener('click', () => {
      togglePadding.classList.toggle('active');
      // Could expand to show individual padding inputs
    });
  }

  // Visibility toggle buttons
  document.querySelectorAll('.figma-btn-visibility').forEach(btn => {
    btn.addEventListener('click', () => {
      btn.classList.toggle('hidden');
      const row = btn.closest('.figma-row');
      if (row) {
        const inputs = row.querySelectorAll('input');
        inputs.forEach(input => {
          input.disabled = btn.classList.contains('hidden');
        });
      }
    });
  });

  // Color swatch updates
  const colorSwatches = [
    { input: 'cssBackgroundColor', swatch: 'bgColorSwatch' },
    { input: 'cssBorderColor', swatch: 'borderColorSwatch' },
    { input: 'cssColor', swatch: 'textColorSwatch' }
  ];

  colorSwatches.forEach(({ input, swatch }) => {
    const inputEl = document.getElementById(input);
    const swatchEl = document.getElementById(swatch);
    if (inputEl && swatchEl) {
      inputEl.addEventListener('input', () => {
        updateColorSwatch(swatchEl, inputEl.value);
      });
      inputEl.addEventListener('change', () => {
        updateColorSwatch(swatchEl, inputEl.value);
      });
    }
  });
}

function updateColorSwatch(swatchEl, color) {
  if (color && (color.startsWith('#') || color.startsWith('rgb') || color.startsWith('hsl'))) {
    swatchEl.style.background = color;
  } else if (color === 'transparent' || color === '') {
    swatchEl.style.background = 'repeating-conic-gradient(#808080 0% 25%, transparent 0% 50%) 50% / 8px 8px';
  } else {
    swatchEl.style.background = color;
  }
}

async function loadProject(path) {
  currentProject = path;
  log(`Project loaded: ${path}`, 'success');
  
  // Load branches
  const branches = await window.electronAPI.getBranches();
  branchSelect.innerHTML = '<option value="">Select a branch...</option>';
  branches.forEach(branch => {
    const option = document.createElement('option');
    option.value = branch;
    option.textContent = branch;
    branchSelect.appendChild(option);
  });
  
  branchSelect.disabled = false;
  checkoutBtn.disabled = false;
  startServerBtn.disabled = false;
  serverCommand.disabled = false;
  
  await updateCurrentBranch();
  await loadProjectFiles();
}

async function updateCurrentBranch() {
  const branch = await window.electronAPI.getCurrentBranch();
  if (branch) {
    currentBranch = branch;
    currentBranchEl.textContent = `Branch: ${branch}`;
  }
}

async function loadProjectFiles() {
  const files = await window.electronAPI.getProjectFiles();
  fileList.innerHTML = '';
  
  const cssFiles = files.filter(f => f.endsWith('.css'));
  const htmlFiles = files.filter(f => f.endsWith('.html') || f.endsWith('.jsx') || f.endsWith('.tsx'));
  const jsFiles = files.filter(f => f.endsWith('.js') || f.endsWith('.ts'));
  
  const addFileSection = (title, fileArray, className) => {
    if (fileArray.length > 0) {
      const header = document.createElement('div');
      header.textContent = title;
      header.style.fontWeight = 'bold';
      header.style.marginTop = '10px';
      header.style.marginBottom = '5px';
      header.style.fontSize = '12px';
      header.style.color = '#999';
      fileList.appendChild(header);
      
      fileArray.forEach(file => {
        const item = document.createElement('div');
        item.className = `file-item ${className}`;
        item.textContent = file;
        item.title = file;
        item.addEventListener('click', () => openFile(file));
        fileList.appendChild(item);
      });
    }
  };
  
  addFileSection('CSS Files', cssFiles, 'css');
  addFileSection('HTML/JSX Files', htmlFiles, 'html');
  addFileSection('JavaScript Files', jsFiles, 'js');
}

async function openFile(path) {
  const result = await window.electronAPI.readFile(path);
  if (result.success) {
    addChatMessage('system', `Opened file: ${path}`);
    // Could show file content in a modal or editor
    log(`Opened: ${path}`, 'info');
  }
}

function setupInspector() {
  // Use webview's executeJavaScript to inject the inspector
  const inspectorScript = `
    (function() {
      // Check if inspector already exists
      if (window.__designReviewInspector) {
        console.log('Inspector already active');
        return 'already-active';
      }
      window.__designReviewInspector = true;

      let selectedElement = null;
      let previousOutline = '';

      // Create highlight overlay
      const highlightOverlay = document.createElement('div');
      highlightOverlay.id = '__inspector-highlight';
      highlightOverlay.style.cssText = 'position: fixed; pointer-events: none; border: 2px solid #0e639c; background: rgba(14, 99, 156, 0.1); z-index: 99999; display: none;';
      document.body.appendChild(highlightOverlay);

      // Create selection overlay
      const selectionOverlay = document.createElement('div');
      selectionOverlay.id = '__inspector-selection';
      selectionOverlay.style.cssText = 'position: fixed; pointer-events: none; border: 2px solid #107c10; background: rgba(16, 124, 16, 0.1); z-index: 99998; display: none;';
      document.body.appendChild(selectionOverlay);

      function updateOverlay(overlay, element) {
        if (!element) {
          overlay.style.display = 'none';
          return;
        }
        const rect = element.getBoundingClientRect();
        overlay.style.display = 'block';
        overlay.style.top = rect.top + 'px';
        overlay.style.left = rect.left + 'px';
        overlay.style.width = rect.width + 'px';
        overlay.style.height = rect.height + 'px';
      }

      function getSelector(element) {
        if (element.id) {
          return '#' + element.id;
        }
        if (element.className && typeof element.className === 'string') {
          const classes = element.className.trim().split(/\\s+/).filter(c => c && !c.startsWith('__inspector'));
          if (classes.length > 0) {
            return '.' + classes[0];
          }
        }
        return element.tagName.toLowerCase();
      }

      document.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();

        // Don't select our own overlays
        if (e.target.id && e.target.id.startsWith('__inspector')) return;

        selectedElement = e.target;
        updateOverlay(selectionOverlay, selectedElement);
        highlightOverlay.style.display = 'none';

        // Get element info
        const rect = e.target.getBoundingClientRect();
        const computed = window.getComputedStyle(e.target);
        const selector = getSelector(e.target);

        // Helper to get inline style or empty string
        const getStyle = (prop) => e.target.style[prop] || '';

        // Send to parent via console (webview can intercept this)
        console.log('__INSPECTOR_MESSAGE__' + JSON.stringify({
          type: 'element-selected',
          selector: selector,
          tagName: e.target.tagName.toLowerCase(),
          id: e.target.id || '',
          className: e.target.className || '',
          styles: {
            // Layout
            display: computed.display,
            // Spacing
            margin: getStyle('margin'),
            padding: getStyle('padding'),
            // Typography
            fontSize: getStyle('fontSize') || computed.fontSize,
            fontWeight: getStyle('fontWeight') || computed.fontWeight,
            color: getStyle('color') || computed.color,
            // Background
            backgroundColor: getStyle('backgroundColor') || computed.backgroundColor,
            // Border
            border: getStyle('border'),
            borderColor: getStyle('borderColor') || computed.borderColor,
            borderRadius: getStyle('borderRadius') || computed.borderRadius,
            // Size
            width: getStyle('width'),
            height: getStyle('height'),
            maxWidth: getStyle('maxWidth'),
            maxHeight: getStyle('maxHeight'),
            // Position
            position: computed.position,
            top: getStyle('top'),
            right: getStyle('right'),
            bottom: getStyle('bottom'),
            left: getStyle('left'),
            // Flexbox
            flexDirection: computed.flexDirection,
            justifyContent: computed.justifyContent,
            alignItems: computed.alignItems,
            gap: getStyle('gap'),
            // Text
            textAlign: computed.textAlign,
            lineHeight: getStyle('lineHeight') || computed.lineHeight,
            letterSpacing: getStyle('letterSpacing'),
            textTransform: computed.textTransform,
            // Effects
            opacity: getStyle('opacity') || computed.opacity,
            boxShadow: getStyle('boxShadow'),
            cursor: computed.cursor,
            overflow: computed.overflow
          },
          rect: {
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height
          }
        }));

        return false;
      }, true);

      document.addEventListener('mouseover', function(e) {
        if (e.target === selectedElement) return;
        if (e.target.id && e.target.id.startsWith('__inspector')) return;
        updateOverlay(highlightOverlay, e.target);
      }, true);

      document.addEventListener('mouseout', function(e) {
        highlightOverlay.style.display = 'none';
      }, true);

      // Store reference for style updates
      window.__inspectorSelectedElement = null;
      Object.defineProperty(window, '__inspectorSelectedElement', {
        get: () => selectedElement,
        set: (val) => { selectedElement = val; }
      });

      console.log('Inspector initialized');
      return 'success';
    })();
  `;

  previewFrame.executeJavaScript(inspectorScript)
    .then(result => {
      if (result === 'already-active') {
        log('Inspector was already active', 'info');
      } else {
        log('Inspector enabled. Click on elements to edit them.', 'success');
      }
    })
    .catch(err => {
      log('Error enabling inspector: ' + err.message, 'error');
    });
}

function removeInspector() {
  const removeScript = `
    (function() {
      window.__designReviewInspector = false;
      const highlight = document.getElementById('__inspector-highlight');
      const selection = document.getElementById('__inspector-selection');
      if (highlight) highlight.remove();
      if (selection) selection.remove();
      return 'removed';
    })();
  `;

  previewFrame.executeJavaScript(removeScript)
    .then(() => {
      log('Inspector disabled', 'info');
    })
    .catch(() => {
      // Ignore errors
    });
}

// These functions are kept for potential future use with direct DOM access
// but the primary inspector now uses webview.executeJavaScript()

function handleElementClick(e) {
  e.preventDefault();
  e.stopPropagation();

  selectedElement = e.target;
  showElementEditor(selectedElement);
}

function handleElementHover(e) {
  if (e.target === selectedElement) return;

  e.target.style.outline = '2px solid #0e639c';
  e.target.style.outlineOffset = '-2px';
}

function handleElementHoverOut(e) {
  if (e.target === selectedElement) return;

  e.target.style.outline = '';
  e.target.style.outlineOffset = '';
}

function handleIframeElementSelected(data) {
  elementInfo.style.display = 'none';
  cssEditor.style.display = 'block';

  // Store selector for later use
  window.currentElementSelector = data.selector;

  // Display selector
  document.getElementById('elementSelector').textContent = data.selector;

  // Helper to set value if element exists
  const setValue = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.value = value || '';
  };

  // Populate editor with received styles
  // Layout
  setValue('cssDisplay', data.styles.display);
  // Spacing
  setValue('cssMargin', data.styles.margin);
  setValue('cssPadding', data.styles.padding);
  // Typography
  setValue('cssFontSize', data.styles.fontSize);
  setValue('cssFontWeight', data.styles.fontWeight);
  setValue('cssColor', data.styles.color);
  // Background
  setValue('cssBackgroundColor', data.styles.backgroundColor);
  // Border
  setValue('cssBorder', data.styles.border);
  setValue('cssBorderColor', data.styles.borderColor);
  setValue('cssBorderRadius', data.styles.borderRadius);
  // Size
  setValue('cssWidth', data.styles.width);
  setValue('cssHeight', data.styles.height);
  setValue('cssMaxWidth', data.styles.maxWidth);
  setValue('cssMaxHeight', data.styles.maxHeight);
  // Position
  setValue('cssPosition', data.styles.position);
  setValue('cssTop', data.styles.top);
  setValue('cssRight', data.styles.right);
  setValue('cssBottom', data.styles.bottom);
  setValue('cssLeft', data.styles.left);
  // Flexbox
  setValue('cssFlexDirection', data.styles.flexDirection);
  setValue('cssJustifyContent', data.styles.justifyContent);
  setValue('cssAlignItems', data.styles.alignItems);
  setValue('cssGap', data.styles.gap);
  // Text
  setValue('cssTextAlign', data.styles.textAlign);
  setValue('cssLineHeight', data.styles.lineHeight);
  setValue('cssLetterSpacing', data.styles.letterSpacing);
  setValue('cssTextTransform', data.styles.textTransform);
  // Effects
  setValue('cssOpacity', data.styles.opacity);
  setValue('cssBoxShadow', data.styles.boxShadow);
  setValue('cssCursor', data.styles.cursor);
  setValue('cssOverflow', data.styles.overflow);

  // Update button group states
  updateButtonGroup('cssDisplay', data.styles.display);
  updateButtonGroup('cssFlexDirection', data.styles.flexDirection);
  updateButtonGroup('cssTextAlign', data.styles.textAlign);

  // Update color swatches
  const bgSwatch = document.getElementById('bgColorSwatch');
  const borderSwatch = document.getElementById('borderColorSwatch');
  const textSwatch = document.getElementById('textColorSwatch');

  if (bgSwatch) updateColorSwatch(bgSwatch, data.styles.backgroundColor);
  if (borderSwatch) updateColorSwatch(borderSwatch, data.styles.borderColor);
  if (textSwatch) updateColorSwatch(textSwatch, data.styles.color);

  currentStyles = {};

  log(`Selected: ${data.selector}`, 'info');
}

function updateButtonGroup(targetId, value) {
  // Find buttons with this target and update active state
  document.querySelectorAll(`.figma-btn[data-target="${targetId}"]`).forEach(btn => {
    if (btn.dataset.value === value) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  // Also update the hidden input
  const hiddenInput = document.getElementById(targetId);
  if (hiddenInput) {
    hiddenInput.value = value || '';
  }
}

// Apply a single style property to the preview element
function applyStyleToPreview(prop, value) {
  if (!window.currentElementSelector) {
    return; // No element selected
  }

  // Escape the value for safe injection
  const escapedValue = value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

  const applyScript = `
    (function() {
      const el = window.__inspectorSelectedElement;
      if (!el) return 'no-element';
      el.style['${prop}'] = '${escapedValue}';
      return 'applied';
    })();
  `;

  previewFrame.executeJavaScript(applyScript)
    .catch(() => {
      // Silently ignore errors
    });
}

function showElementEditor(element) {
  elementInfo.style.display = 'none';
  cssEditor.style.display = 'block';
  
  // Get element selector
  const selector = getElementSelector(element);
  document.getElementById('elementSelector').textContent = selector;
  
  // Get computed styles
  const computed = previewFrame.contentWindow.getComputedStyle(element);
  
  // Populate editor
  document.getElementById('cssDisplay').value = element.style.display || computed.display;
  document.getElementById('cssMargin').value = element.style.margin || '';
  document.getElementById('cssPadding').value = element.style.padding || '';
  document.getElementById('cssFontSize').value = element.style.fontSize || '';
  document.getElementById('cssFontWeight').value = element.style.fontWeight || '';
  document.getElementById('cssColor').value = element.style.color || '';
  document.getElementById('cssBackgroundColor').value = element.style.backgroundColor || '';
  document.getElementById('cssWidth').value = element.style.width || '';
  document.getElementById('cssHeight').value = element.style.height || '';
  
  currentStyles = {};
  
  log(`Selected: ${selector}`, 'info');
}

function getElementSelector(element) {
  if (element.id) {
    return `#${element.id}`;
  }
  
  if (element.className && typeof element.className === 'string') {
    const classes = element.className.trim().split(/\s+/).filter(c => c);
    if (classes.length > 0) {
      return `.${classes[0]}`;
    }
  }
  
  return element.tagName.toLowerCase();
}

function updateCurrentStyles() {
  // Helper to get value if element exists
  const getValue = (id) => {
    const el = document.getElementById(id);
    return el ? el.value : '';
  };

  currentStyles = {
    // Layout
    display: getValue('cssDisplay'),
    // Spacing
    margin: getValue('cssMargin'),
    padding: getValue('cssPadding'),
    // Typography
    fontSize: getValue('cssFontSize'),
    fontWeight: getValue('cssFontWeight'),
    color: getValue('cssColor'),
    // Background
    backgroundColor: getValue('cssBackgroundColor'),
    // Border
    border: getValue('cssBorder'),
    borderColor: getValue('cssBorderColor'),
    borderRadius: getValue('cssBorderRadius'),
    // Size
    width: getValue('cssWidth'),
    height: getValue('cssHeight'),
    maxWidth: getValue('cssMaxWidth'),
    maxHeight: getValue('cssMaxHeight'),
    // Position
    position: getValue('cssPosition'),
    top: getValue('cssTop'),
    right: getValue('cssRight'),
    bottom: getValue('cssBottom'),
    left: getValue('cssLeft'),
    // Flexbox
    flexDirection: getValue('cssFlexDirection'),
    justifyContent: getValue('cssJustifyContent'),
    alignItems: getValue('cssAlignItems'),
    gap: getValue('cssGap'),
    // Text
    textAlign: getValue('cssTextAlign'),
    lineHeight: getValue('cssLineHeight'),
    letterSpacing: getValue('cssLetterSpacing'),
    textTransform: getValue('cssTextTransform'),
    // Effects
    opacity: getValue('cssOpacity'),
    boxShadow: getValue('cssBoxShadow'),
    cursor: getValue('cssCursor'),
    overflow: getValue('cssOverflow')
  };
}

function applyStyleChanges() {
  updateCurrentStyles();

  if (!window.currentElementSelector) {
    log('No element selected', 'error');
    return;
  }

  // Filter out empty styles
  const nonEmptyStyles = {};
  Object.entries(currentStyles).forEach(([prop, value]) => {
    if (value && value.trim()) {
      nonEmptyStyles[prop] = value;
    }
  });

  if (Object.keys(nonEmptyStyles).length === 0) {
    log('No style changes to record', 'info');
    return;
  }

  // Track change in the log
  const change = {
    selector: window.currentElementSelector,
    styles: nonEmptyStyles
  };

  changes.push(change);
  updateChangeLog();
  commitBtn.disabled = false;

  log(`Recorded changes to ${window.currentElementSelector}`, 'success');
}

function updateChangeLog() {
  if (changes.length === 0) {
    changeLog.innerHTML = '<div class="system-message">No changes yet</div>';
    return;
  }
  
  changeLog.innerHTML = '';
  changes.forEach((change, index) => {
    const item = document.createElement('div');
    item.className = 'change-item';
    
    const styleStr = Object.entries(change.styles)
      .filter(([k, v]) => v)
      .map(([k, v]) => `<span class="property">${k}</span>: <span class="value">${v}</span>`)
      .join('; ');
    
    item.innerHTML = `
      <div><strong>${change.selector}</strong></div>
      <div style="margin-top: 4px;">${styleStr}</div>
    `;
    
    changeLog.appendChild(item);
  });
}

async function saveStylesToFile() {
  if (changes.length === 0) {
    log('No changes to save', 'error');
    return;
  }
  
  // Generate CSS
  let css = '/* Generated by Design Review Tool */\n\n';
  
  changes.forEach(change => {
    css += `${change.selector} {\n`;
    Object.entries(change.styles).forEach(([prop, value]) => {
      if (value) {
        const cssProp = prop.replace(/([A-Z])/g, '-$1').toLowerCase();
        css += `  ${cssProp}: ${value};\n`;
      }
    });
    css += '}\n\n';
  });
  
  // Save to file (simplified - you'd want to ask which file)
  const result = await window.electronAPI.writeFile('review-changes.css', css);
  
  if (result.success) {
    log('Changes saved to review-changes.css', 'success');
    addChatMessage('system', 'CSS changes saved. You may need to import this file or copy the styles to your existing CSS.');
  } else {
    log(`Error saving file: ${result.error}`, 'error');
  }
}

async function sendAIMessage() {
  const message = chatInput.value.trim();
  if (!message) return;
  
  addChatMessage('user', message);
  chatInput.value = '';
  
  // Prepare context
  const context = {
    project: currentProject,
    branch: currentBranch,
    changes: changes,
    selectedElement: selectedElement ? getElementSelector(selectedElement) : null
  };
  
  const result = await window.electronAPI.sendAIMessage(message, context);
  
  if (result.success) {
    addChatMessage('ai', result.response);
  } else {
    addChatMessage('system', 'Error communicating with AI assistant');
  }
}

function addChatMessage(type, message) {
  const div = document.createElement('div');
  div.className = `chat-message ${type}-message`;
  div.textContent = message;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function log(message, type = 'info') {
  const line = document.createElement('div');
  line.className = `console-line ${type}`;
  line.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
  consoleOutput.appendChild(line);
  consoleOutput.scrollTop = consoleOutput.scrollHeight;
}

// Panel Resizing Functionality
function setupPanelResizing() {
  const leftPanel = document.getElementById('leftPanel');
  const rightPanel = document.getElementById('rightPanel');
  const bottomPanel = document.getElementById('bottomPanel');

  // Get all resize handles
  const resizeHandles = document.querySelectorAll('[data-resize]');

  resizeHandles.forEach(handle => {
    handle.addEventListener('mousedown', startResize);
  });

  document.addEventListener('mousemove', handleResize);
  document.addEventListener('mouseup', stopResize);

  function startResize(e) {
    isResizing = true;
    currentResizeHandle = e.target;
    currentResizeHandle.classList.add('active');

    startX = e.clientX;
    startY = e.clientY;

    const resizeType = currentResizeHandle.dataset.resize;

    if (resizeType === 'left-right') {
      startWidth = leftPanel.offsetWidth;
    } else if (resizeType === 'right-left') {
      startWidth = rightPanel.offsetWidth;
    } else if (resizeType === 'bottom-top') {
      startHeight = bottomPanel.offsetHeight;
    }

    // Prevent text selection during resize
    document.body.style.userSelect = 'none';
    document.body.style.cursor = resizeType.includes('left') || resizeType.includes('right') ? 'ew-resize' : 'ns-resize';

    e.preventDefault();
  }

  function handleResize(e) {
    if (!isResizing || !currentResizeHandle) return;

    const resizeType = currentResizeHandle.dataset.resize;
    const deltaX = e.clientX - startX;
    const deltaY = e.clientY - startY;

    if (resizeType === 'left-right') {
      // Left panel - resize from right edge
      const newWidth = startWidth + deltaX;
      const minWidth = parseInt(getComputedStyle(leftPanel).minWidth) || 200;
      const maxWidth = parseInt(getComputedStyle(leftPanel).maxWidth) || 500;
      leftPanel.style.width = Math.max(minWidth, Math.min(maxWidth, newWidth)) + 'px';
    } else if (resizeType === 'right-left') {
      // Right panel - resize from left edge (negative delta)
      const newWidth = startWidth - deltaX;
      const minWidth = parseInt(getComputedStyle(rightPanel).minWidth) || 280;
      const maxWidth = parseInt(getComputedStyle(rightPanel).maxWidth) || 600;
      rightPanel.style.width = Math.max(minWidth, Math.min(maxWidth, newWidth)) + 'px';
    } else if (resizeType === 'bottom-top') {
      // Bottom panel - resize from top edge (negative delta)
      const newHeight = startHeight - deltaY;
      const minHeight = parseInt(getComputedStyle(bottomPanel).minHeight) || 80;
      const maxHeight = parseInt(getComputedStyle(bottomPanel).maxHeight) || 400;
      bottomPanel.style.height = Math.max(minHeight, Math.min(maxHeight, newHeight)) + 'px';
    }
  }

  function stopResize() {
    if (isResizing && currentResizeHandle) {
      currentResizeHandle.classList.remove('active');
    }
    isResizing = false;
    currentResizeHandle = null;
    document.body.style.userSelect = '';
    document.body.style.cursor = '';
  }
}

// Right Panel Section Resizing (CSS Editor vs Changes section)
function setupCollapsibleSections() {
  // This function now sets up resizing between CSS editor and Changes section
  setupRightPanelResizing();
}

function setupRightPanelResizing() {
  const changesResizeHandle = document.getElementById('changesResizeHandle');
  const changesSection = document.getElementById('changesSection');
  const rightPanel = document.getElementById('rightPanel');

  if (!changesResizeHandle || !changesSection || !rightPanel) return;

  let isResizingChanges = false;
  let startY = 0;
  let startHeight = 0;

  changesResizeHandle.addEventListener('mousedown', (e) => {
    e.preventDefault();
    isResizingChanges = true;
    changesResizeHandle.classList.add('active');

    startY = e.clientY;
    startHeight = changesSection.offsetHeight;

    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'ns-resize';
  });

  document.addEventListener('mousemove', (e) => {
    if (!isResizingChanges) return;

    const deltaY = e.clientY - startY;
    // Dragging up (negative deltaY) increases the changes section height
    const newHeight = startHeight - deltaY;
    const minHeight = 100;
    const rightPanelHeight = rightPanel.offsetHeight;
    const maxHeight = rightPanelHeight * 0.7; // Max 70% of right panel

    changesSection.style.height = Math.max(minHeight, Math.min(maxHeight, newHeight)) + 'px';
  });

  document.addEventListener('mouseup', () => {
    if (isResizingChanges) {
      changesResizeHandle.classList.remove('active');
    }
    isResizingChanges = false;
    document.body.style.userSelect = '';
    document.body.style.cursor = '';
  });
}
