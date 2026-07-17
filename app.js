document.addEventListener('DOMContentLoaded', () => {
    // State
    let filesList = [];
    let selectedFileId = null;
    let unsavedPreview = null;

    // DOM Elements
    const dropzone = document.getElementById('dropzone');
    const fileInput = document.getElementById('fileInput');
    const filesQueue = document.getElementById('filesQueue');
    const fileCount = document.getElementById('fileCount');
    const btnClear = document.getElementById('btnClear');
    const btnConvertZip = document.getElementById('btnConvertZip');
    const codeOutput = document.getElementById('codeOutput');
    const previewActions = document.getElementById('previewActions');
    const btnCopy = document.getElementById('btnCopy');
    const btnDownloadSingle = document.getElementById('btnDownloadSingle');
    const previewFileName = document.getElementById('previewFileName');

    // Tabs and Paste Elements
    const tabBtns = document.querySelectorAll('.tab-btn');
    const uploadTabContent = document.getElementById('uploadTabContent');
    const pasteTabContent = document.getElementById('pasteTabContent');
    const btnPasteAdd = document.getElementById('btnPasteAdd');
    const pasteTextarea = document.getElementById('pasteTextarea');
    const pasteFileName = document.getElementById('pasteFileName');
    const btnClearPaste = document.getElementById('btnClearPaste');
    const pasteSwap = document.getElementById('pasteSwap');
    const pasteInvert = document.getElementById('pasteInvert');

    // ----------------------------------------------------
    // Event Listeners
    // ----------------------------------------------------

    // Tab Switching Logic
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            const tab = btn.dataset.tab;
            if (tab === 'upload') {
                uploadTabContent.classList.remove('tab-content-hidden');
                pasteTabContent.classList.add('tab-content-hidden');
                // Restore selection if files exist
                if (filesList.length > 0) {
                    if (selectedFileId === null) {
                        selectedFileId = filesList[0].id;
                    }
                    unsavedPreview = null;
                    updateSelectionHighlight();
                    updatePreviewUI();
                } else {
                    selectedFileId = null;
                    unsavedPreview = null;
                    updateSelectionHighlight();
                    updatePreviewUI();
                }
            } else {
                uploadTabContent.classList.add('tab-content-hidden');
                pasteTabContent.classList.remove('tab-content-hidden');
                // Instantly show preview if paste textarea has content
                handlePasteInput();
            }
        });
    });

    // Instant Preview Logic for Paste Area
    function handlePasteInput() {
        const text = pasteTextarea.value.trim();
        if (!text) {
            unsavedPreview = null;
            if (selectedFileId) {
                updatePreviewUI();
            } else {
                previewFileName.textContent = '選択中のファイル: なし';
                codeOutput.textContent = '// 変換キューのファイルを選択するか、左側にイコライザー設定を貼り付けると、ここにプレビューが表示されます。';
                previewActions.classList.remove('preview-actions-show');
                previewActions.classList.add('preview-actions-hidden');
            }
            return;
        }

        let name = pasteFileName.value.trim() || 'pasted_preset';
        if (!name.toLowerCase().endsWith('.txt')) {
            name += '.txt';
        }

        const parsed = parseTxt(text);
        const eelContent = generateEel(name, parsed, pasteSwap.checked, pasteInvert.checked);

        unsavedPreview = {
            name: name,
            eelContent: eelContent
        };

        // Clear active queue selection while editing pasted text
        selectedFileId = null;
        updateSelectionHighlight();

        previewFileName.textContent = `ライブプレビュー: ${name} (未追加)`;
        codeOutput.textContent = eelContent;
        previewActions.classList.remove('preview-actions-hidden');
        previewActions.classList.add('preview-actions-show');
    }

    pasteTextarea.addEventListener('input', handlePasteInput);
    pasteFileName.addEventListener('input', handlePasteInput);
    pasteSwap.addEventListener('change', handlePasteInput);
    pasteInvert.addEventListener('change', handlePasteInput);

    // Clear Paste Area
    btnClearPaste.addEventListener('click', () => {
        pasteTextarea.value = '';
        pasteSwap.checked = false;
        pasteInvert.checked = false;
        unsavedPreview = null;
        handlePasteInput();
        pasteTextarea.focus();
    });

    // Add from paste textarea
    btnPasteAdd.addEventListener('click', () => {
        const text = pasteTextarea.value.trim();
        if (!text) {
            alert('EQ設定テキストを入力してください。');
            return;
        }

        let name = pasteFileName.value.trim();
        if (!name) {
            name = 'pasted_preset';
        }
        if (!name.toLowerCase().endsWith('.txt')) {
            name += '.txt';
        }

        // Avoid duplicate names in queue
        let finalName = name;
        let counter = 1;
        while (filesList.some(f => f.name === finalName)) {
            finalName = name.replace(/\.txt$/i, '') + `_${counter}.txt`;
            counter++;
        }

        const parsed = parseTxt(text);
        const id = 'file_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        
        filesList.push({
            id: id,
            name: finalName,
            content: text,
            parsed: parsed,
            doSwap: pasteSwap.checked,
            doInvert: pasteInvert.checked,
            eelContent: ''
        });

        selectedFileId = id;
        unsavedPreview = null;
        
        // Clear textarea and reset checkboxes
        pasteTextarea.value = '';
        pasteSwap.checked = false;
        pasteInvert.checked = false;
        
        updateQueueUI();
        updatePreviewUI();
    });

    // File input change
    fileInput.addEventListener('change', (e) => {
        handleFiles(e.target.files);
        fileInput.value = ''; // Reset input
    });

    // Drag and drop hover effects
    ['dragenter', 'dragover'].forEach(eventName => {
        dropzone.addEventListener(eventName, (e) => {
            e.preventDefault();
            dropzone.classList.add('dragover');
        }, false);
    });

    ['dragleave'].forEach(eventName => {
        dropzone.addEventListener(eventName, (e) => {
            e.preventDefault();
            dropzone.classList.remove('dragover');
        }, false);
    });

    // Drop files
    dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
        const dt = e.dataTransfer;
        handleFiles(dt.files);
    }, false);

    // Clear queue
    btnClear.addEventListener('click', () => {
        filesList = [];
        selectedFileId = null;
        updateQueueUI();
        updatePreviewUI();
    });

    // Download batch ZIP
    btnConvertZip.addEventListener('click', downloadZip);

    // Copy to clipboard
    btnCopy.addEventListener('click', () => {
        let content = '';
        const activeFile = filesList.find(f => f.id === selectedFileId);
        if (activeFile) {
            content = activeFile.eelContent;
        } else if (unsavedPreview) {
            content = unsavedPreview.eelContent;
        }

        if (!content) return;

        navigator.clipboard.writeText(content)
            .then(() => {
                const originalText = btnCopy.textContent;
                btnCopy.textContent = 'コピー完了！';
                btnCopy.classList.add('btn-primary');
                btnCopy.classList.remove('btn-secondary');
                setTimeout(() => {
                    btnCopy.textContent = originalText;
                    btnCopy.classList.remove('btn-primary');
                    btnCopy.classList.add('btn-secondary');
                }, 1500);
            })
            .catch(err => {
                alert('コピーに失敗しました: ' + err);
            });
    });

    // Download single EEL file
    btnDownloadSingle.addEventListener('click', () => {
        let name = '';
        let content = '';
        const activeFile = filesList.find(f => f.id === selectedFileId);
        if (activeFile) {
            name = activeFile.name.replace(/\.txt$/i, '') + '.eel';
            content = activeFile.eelContent;
        } else if (unsavedPreview) {
            name = unsavedPreview.name.replace(/\.txt$/i, '') + '.eel';
            content = unsavedPreview.eelContent;
        }

        if (!content) return;
        downloadFile(name, content);
    });

    // ----------------------------------------------------
    // Core Functions
    // ----------------------------------------------------

    // Handle files imported
    function handleFiles(files) {
        const textFiles = Array.from(files).filter(file => file.name.toLowerCase().endsWith('.txt'));
        
        if (textFiles.length === 0) {
            alert('TXTファイルのみ追加可能です。');
            return;
        }

        let filesRead = 0;
        textFiles.forEach(file => {
            const reader = new FileReader();
            reader.onload = (event) => {
                const content = event.target.result;
                const parsed = parseTxt(content);
                
                // Avoid duplicates by name
                if (!filesList.some(f => f.name === file.name)) {
                    const id = 'file_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
                    
                    filesList.push({
                        id: id,
                        name: file.name,
                        content: content,
                        parsed: parsed,
                        doSwap: false,
                        doInvert: false,
                        eelContent: '' // Will generate on update
                    });
                }
                
                filesRead++;
                if (filesRead === textFiles.length) {
                    // Set selection to first file if none selected
                    if (selectedFileId === null && filesList.length > 0) {
                        selectedFileId = filesList[0].id;
                    }
                    updateQueueUI();
                    updatePreviewUI();
                }
            };
            reader.readAsText(file);
        });
    }

    // Parsing Equalizer APO format
    function parseTxt(text) {
        const result = {
            filters: {
                all: [],
                L: [],
                R: []
            },
            preamps: {
                all: 0.0,
                L: 0.0,
                R: 0.0
            }
        };

        let currentChannel = 'all';
        const lines = text.split(/\r?\n/);

        for (let line of lines) {
            line = line.trim();
            if (!line) continue;

            // Channel line: Channel: all / Channel: L / Channel: R
            const channelMatch = line.match(/^Channel:\s*(all|L|R)/i);
            if (channelMatch) {
                currentChannel = channelMatch[1].toUpperCase();
                if (currentChannel === 'ALL') {
                    currentChannel = 'all';
                }
                continue;
            }

            // Preamp line: Preamp: -2.6 dB
            const preampMatch = line.match(/^Preamp:\s*([\d.-]+)\s*dB/i);
            if (preampMatch) {
                const db = parseFloat(preampMatch[1]);
                if (!isNaN(db)) {
                    result.preamps[currentChannel] = db;
                }
                continue;
            }

            // Filter line: Filter 1: ON PK Fc 154 Hz Gain -6.62 dB Q 0.199
            // Robust regex: matches both indexed "Filter 1:" and unindexed "Filter:"
            const filterMatch = line.match(/^Filter(?:\s+\d+)?:?\s+ON\s+(PK|LSC|HSC)\s+Fc\s+([\d.]+)\s+Hz\s+Gain\s+([\d.-]+)\s+dB\s+Q\s+([\d.]+)/i);
            if (filterMatch) {
                const type = filterMatch[1].toUpperCase();
                const freq = parseFloat(filterMatch[2]);
                const gain = parseFloat(filterMatch[3]);
                const q = parseFloat(filterMatch[4]);

                if (!isNaN(freq) && !isNaN(gain) && !isNaN(q)) {
                    result.filters[currentChannel].push({
                        type: type,
                        freq: freq,
                        gain: gain,
                        q: q,
                        raw: line
                    });
                }
            }
        }

        return result;
    }

    // Number formatter for EEL files to keep things clean and standard
    function formatEelNum(num) {
        if (isNaN(num)) return "0.0";
        let str = num.toFixed(6);
        str = str.replace(/\.?0+$/, ""); // Remove trailing zeros
        if (!str.includes(".")) {
            str += ".0"; // Keep the decimal notation
        }
        return str;
    }

    // Generate RootlessJamesDSP LiveProg/EEL2 code
    function generateEel(name, parsed, doSwap, doInvert) {
        const titleName = name.replace(/\.txt$/i, '');
        const swapSuffix = doSwap ? ' (swap)' : '';
        const lPreamp = parsed.preamps.L;
        const rPreamp = parsed.preamps.R;
        const lrPreamp = lPreamp !== 0 ? lPreamp : (rPreamp !== 0 ? rPreamp : 0);

        let code = `// Title: ${titleName}${swapSuffix}\n`;
        code += `// Converted for RootlessJamesDSP (LiveProg/EEL2)\n`;
        code += `// Source: ${name}\n`;
        code += `//\n`;
        code += `// Global Preamp: ${formatEelNum(parsed.preamps.all)} dB\n`;
        code += `// L/R Preamp: ${formatEelNum(lrPreamp)} dB\n`;
        if (doSwap) {
            code += `// Note: Channels are swapped (Left <-> Right) AFTER applying independent EQ.\n`;
        }
        if (doInvert) {
            code += `// Note: Polarity is inverted.\n`;
        }
        code += `\n`;
        code += `desc: ${titleName}${swapSuffix}\n`;
        code += `\n`;
        code += `@init\n`;
        code += `PI = 3.14159265359;\n`;
        code += `\n`;
        code += `// --- RBJ Biquad Calculation Functions ---\n`;
        code += `function calc_peak(freq, q, gain_db) (\n`;
        code += `  w0 = 2 * PI * freq / srate;\n`;
        code += `  alpha = sin(w0) / (2 * q);\n`;
        code += `  A = pow(10, gain_db / 40);\n`;
        code += `\n`;
        code += `  b0 = 1 + alpha * A;\n`;
        code += `  b1 = -2 * cos(w0);\n`;
        code += `  b2 = 1 - alpha * A;\n`;
        code += `  a0 = 1 + alpha / A;\n`;
        code += `  a1 = -2 * cos(w0);\n`;
        code += `  a2 = 1 - alpha / A;\n`;
        code += `\n`;
        code += `  inv_a0 = 1 / a0;\n`;
        code += `  this.b0 = b0 * inv_a0;\n`;
        code += `  this.b1 = b1 * inv_a0;\n`;
        code += `  this.b2 = b2 * inv_a0;\n`;
        code += `  this.a1 = a1 * inv_a0;\n`;
        code += `  this.a2 = a2 * inv_a0;\n`;
        code += `);\n`;
        code += `\n`;
        code += `function calc_lshelf(freq, q, gain_db) (\n`;
        code += `  w0 = 2 * PI * freq / srate;\n`;
        code += `  alpha = sin(w0) / (2 * q);\n`;
        code += `  A = pow(10, gain_db / 40);\n`;
        code += `\n`;
        code += `  cos_w0 = cos(w0);\n`;
        code += `  sqrt_A = sqrt(A);\n`;
        code += `\n`;
        code += `  b0 = A * ((A + 1) - (A - 1) * cos_w0 + 2 * sqrt_A * alpha);\n`;
        code += `  b1 = 2 * A * ((A - 1) - (A + 1) * cos_w0);\n`;
        code += `  b2 = A * ((A + 1) - (A - 1) * cos_w0 - 2 * sqrt_A * alpha);\n`;
        code += `  a0 = (A + 1) + (A - 1) * cos_w0 + 2 * sqrt_A * alpha;\n`;
        code += `  a1 = -2 * ((A - 1) + (A + 1) * cos_w0);\n`;
        code += `  a2 = (A + 1) + (A - 1) * cos_w0 - 2 * sqrt_A * alpha;\n`;
        code += `\n`;
        code += `  inv_a0 = 1 / a0;\n`;
        code += `  this.b0 = b0 * inv_a0;\n`;
        code += `  this.b1 = b1 * inv_a0;\n`;
        code += `  this.b2 = b2 * inv_a0;\n`;
        code += `  this.a1 = a1 * inv_a0;\n`;
        code += `  this.a2 = a2 * inv_a0;\n`;
        code += `);\n`;
        code += `\n`;
        code += `function calc_hshelf(freq, q, gain_db) (\n`;
        code += `  w0 = 2 * PI * freq / srate;\n`;
        code += `  alpha = sin(w0) / (2 * q);\n`;
        code += `  A = pow(10, gain_db / 40);\n`;
        code += `\n`;
        code += `  cos_w0 = cos(w0);\n`;
        code += `  sqrt_A = sqrt(A);\n`;
        code += `\n`;
        code += `  b0 = A * ((A + 1) + (A - 1) * cos_w0 + 2 * sqrt_A * alpha);\n`;
        code += `  b1 = -2 * A * ((A - 1) + (A + 1) * cos_w0);\n`;
        code += `  b2 = A * ((A + 1) + (A - 1) * cos_w0 - 2 * sqrt_A * alpha);\n`;
        code += `  a0 = (A + 1) - (A - 1) * cos_w0 + 2 * sqrt_A * alpha;\n`;
        code += `  a1 = 2 * ((A - 1) - (A + 1) * cos_w0);\n`;
        code += `  a2 = (A + 1) - (A - 1) * cos_w0 - 2 * sqrt_A * alpha;\n`;
        code += `\n`;
        code += `  inv_a0 = 1 / a0;\n`;
        code += `  this.b0 = b0 * inv_a0;\n`;
        code += `  this.b1 = b1 * inv_a0;\n`;
        code += `  this.b2 = b2 * inv_a0;\n`;
        code += `  this.a1 = a1 * inv_a0;\n`;
        code += `  this.a2 = a2 * inv_a0;\n`;
        code += `);\n`;
        code += `\n`;
        code += `function process_biquad(xn) (\n`;
        code += `  yn = this.b0 * xn + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;\n`;
        code += `  this.x2 = this.x1;\n`;
        code += `  this.x1 = xn;\n`;
        code += `  this.y2 = this.y1;\n`;
        code += `  this.y1 = yn;\n`;
        code += `  yn;\n`;
        code += `);\n`;
        code += `\n`;
        // Initialize sample rate tracking variables
        code += `// Initialize sample rate tracking variables\n`;
        code += `last_srate = 0;\n`;
        code += `need_recalc = 1;\n`;
        code += `\n`;

        // @sample Section
        code += `@sample\n`;
        code += `// 1. Check for sample rate changes to dynamically recalculate coefficients\n`;
        code += `srate != last_srate ? (\n`;
        code += `  last_srate = srate;\n`;
        code += `  need_recalc = 1;\n`;
        code += `);\n`;
        code += `\n`;
        
        code += `need_recalc ? (\n`;
        code += `  need_recalc = 0;\n`;
        code += `  \n`;
        code += `  // --- Preamp Calculation ---\n`;
        code += `  global_preamp_db = ${formatEelNum(parsed.preamps.all)};\n`;
        code += `  lr_preamp_db = ${formatEelNum(lrPreamp)};\n`;
        code += `  total_gain = pow(10, (global_preamp_db + lr_preamp_db) / 20);\n`;
        code += `  \n`;
        code += `  // --- Filter Coefficient Initialization ---\n`;
        
        // Populate filter definitions inside need_recalc
        if (parsed.filters.all.length > 0) {
            code += `  // Global Filters (Both channels)\n`;
            parsed.filters.all.forEach((filter, index) => {
                const bandNum = index + 1;
                const calcFunc = filter.type === 'PK' ? 'calc_peak' : (filter.type === 'LSC' ? 'calc_lshelf' : 'calc_hshelf');
                code += `  g_band${bandNum}L.${calcFunc}(${formatEelNum(filter.freq)}, ${formatEelNum(filter.q)}, ${formatEelNum(filter.gain)});\n`;
                code += `  g_band${bandNum}R.${calcFunc}(${formatEelNum(filter.freq)}, ${formatEelNum(filter.q)}, ${formatEelNum(filter.gain)});\n`;
            });
        }
        if (parsed.filters.L.length > 0) {
            code += `  // Left Channel Filters\n`;
            parsed.filters.L.forEach((filter, index) => {
                const bandNum = index + 1;
                const calcFunc = filter.type === 'PK' ? 'calc_peak' : (filter.type === 'LSC' ? 'calc_lshelf' : 'calc_hshelf');
                code += `  l_band${bandNum}.${calcFunc}(${formatEelNum(filter.freq)}, ${formatEelNum(filter.q)}, ${formatEelNum(filter.gain)});\n`;
            });
        }
        if (parsed.filters.R.length > 0) {
            code += `  // Right Channel Filters\n`;
            parsed.filters.R.forEach((filter, index) => {
                const bandNum = index + 1;
                const calcFunc = filter.type === 'PK' ? 'calc_peak' : (filter.type === 'LSC' ? 'calc_lshelf' : 'calc_hshelf');
                code += `  r_band${bandNum}.${calcFunc}(${formatEelNum(filter.freq)}, ${formatEelNum(filter.q)}, ${formatEelNum(filter.gain)});\n`;
            });
        }
        code += `);\n`;
        code += `\n`;
        
        // Step 2: Preamp Total Gain application
        code += `// 2. Apply Total Preamp Gain (Global + L/R Preamp)\n`;
        code += `spl0 = spl0 * total_gain;\n`;
        code += `spl1 = spl1 * total_gain;\n`;
        code += `\n`;

        // Step 3: Apply Global Filters
        if (parsed.filters.all.length > 0) {
            code += `// 3. Apply Global Filters (Same for both)\n`;
            parsed.filters.all.forEach((_, index) => {
                code += `spl0 = g_band${index + 1}L.process_biquad(spl0);\n`;
            });
            code += `\n`;
            parsed.filters.all.forEach((_, index) => {
                code += `spl1 = g_band${index + 1}R.process_biquad(spl1);\n`;
            });
            code += `\n`;
        }

        // Step 4: Apply Channel Specific Filters (Independent EQ)
        if (parsed.filters.L.length > 0 || parsed.filters.R.length > 0) {
            code += `// 4. Apply Channel Specific Filters (Independent EQ)\n`;
            parsed.filters.L.forEach((_, index) => {
                code += `spl0 = l_band${index + 1}.process_biquad(spl0);\n`;
            });
            if (parsed.filters.L.length > 0) code += `\n`;

            parsed.filters.R.forEach((_, index) => {
                code += `spl1 = r_band${index + 1}.process_biquad(spl1);\n`;
            });
            if (parsed.filters.R.length > 0) code += `\n`;
        }

        // Step 5: Swap Channels (requested order: Independent EQ first, then swap!)
        if (doSwap) {
            code += `// 5. Swap Output Channels (Left <-> Right) AFTER EQ\n`;
            code += `swap_temp = spl0;\n`;
            code += `spl0 = spl1;\n`;
            code += `spl1 = swap_temp;\n`;
            code += `\n`;
        }

        // Step 6: Polarity Inversion
        if (doInvert) {
            code += `// 6. Invert Polarity\n`;
            code += `spl0 = -spl0;\n`;
            code += `spl1 = -spl1;\n`;
            code += `\n`;
        }

        return code;
    }

    // Update the Queue UI (table)
    function updateQueueUI() {
        const tbody = filesQueue;
        tbody.innerHTML = '';

        if (filesList.length === 0) {
            tbody.innerHTML = `
                <tr id="emptyRow">
                    <td colspan="5" class="empty-state">
                        ファイルが追加されていません。上記のエリアから追加してください。
                    </td>
                </tr>
            `;
            fileCount.textContent = '0';
            btnClear.disabled = true;
            btnConvertZip.disabled = true;
            return;
        }

        fileCount.textContent = filesList.length;
        btnClear.disabled = false;
        btnConvertZip.disabled = false;

        filesList.forEach(file => {
            // Re-generate code with current toggles
            file.eelContent = generateEel(file.name, file.parsed, file.doSwap, file.doInvert);

            const tr = document.createElement('tr');
            tr.dataset.id = file.id;
            if (selectedFileId === file.id) {
                tr.classList.add('selected-row');
            }

            // Summary of parser results
            const allCount = file.parsed.filters.all.length;
            const lCount = file.parsed.filters.L.length;
            const rCount = file.parsed.filters.R.length;
            const hasLR = lCount > 0 || rCount > 0;

            let badgesHtml = '';
            if (allCount > 0) {
                badgesHtml += `<span class="badge badge-success">全体:${allCount}</span> `;
            }
            if (hasLR) {
                badgesHtml += `<span class="badge badge-info">L:${lCount} / R:${rCount}</span> `;
            }
            if (!badgesHtml) {
                badgesHtml = `<span class="badge" style="background:rgba(255,255,255,0.05); color:var(--color-muted)">フィルタ無し</span>`;
            }

            tr.innerHTML = `
                <td class="file-name-cell" style="cursor: pointer; font-weight: 500;">
                    ${escapeHtml(file.name)}
                </td>
                <td style="cursor: pointer;">
                    <div class="meta-badges">${badgesHtml}</div>
                </td>
                <td class="col-center">
                    <label class="checkbox-container">
                        <input type="checkbox" class="chk-swap" ${file.doSwap ? 'checked' : ''}>
                        <span class="checkmark"></span>
                    </label>
                </td>
                <td class="col-center">
                    <label class="checkbox-container">
                        <input type="checkbox" class="chk-invert" ${file.doInvert ? 'checked' : ''}>
                        <span class="checkmark"></span>
                    </label>
                </td>
                <td class="col-center">
                    <button class="btn btn-danger-sm btn-delete">削除</button>
                </td>
            `;

            // Row click selects file (except if clicking interactive elements)
            tr.querySelectorAll('td:nth-child(1), td:nth-child(2)').forEach(cell => {
                cell.addEventListener('click', () => {
                    selectedFileId = file.id;
                    updateSelectionHighlight();
                    updatePreviewUI();
                });
            });

            // Toggles listeners
            tr.querySelector('.chk-swap').addEventListener('change', (e) => {
                file.doSwap = e.target.checked;
                file.eelContent = generateEel(file.name, file.parsed, file.doSwap, file.doInvert);
                if (selectedFileId === file.id) {
                    updatePreviewUI();
                }
            });

            tr.querySelector('.chk-invert').addEventListener('change', (e) => {
                file.doInvert = e.target.checked;
                file.eelContent = generateEel(file.name, file.parsed, file.doSwap, file.doInvert);
                if (selectedFileId === file.id) {
                    updatePreviewUI();
                }
            });

            // Delete action
            tr.querySelector('.btn-delete').addEventListener('click', () => {
                const idx = filesList.findIndex(f => f.id === file.id);
                if (idx > -1) {
                    filesList.splice(idx, 1);
                    if (selectedFileId === file.id) {
                        selectedFileId = filesList.length > 0 ? filesList[0].id : null;
                    }
                    updateQueueUI();
                    updatePreviewUI();
                }
            });

            tbody.appendChild(tr);
        });
    }

    // Fast highlight update
    function updateSelectionHighlight() {
        const rows = filesQueue.querySelectorAll('tr');
        rows.forEach(row => {
            if (row.dataset.id === selectedFileId) {
                row.classList.add('selected-row');
            } else {
                row.classList.remove('selected-row');
            }
        });
    }

    // Check if parsed content has preamps
    function parsedHasPreamp(parsed) {
        return parsed.preamps.all !== 0 || parsed.preamps.L !== 0 || parsed.preamps.R !== 0;
    }

    // Update Live Preview Panel
    function updatePreviewUI() {
        const activeFile = filesList.find(f => f.id === selectedFileId);

        if (!activeFile) {
            previewFileName.textContent = '選択中のファイル: なし';
            codeOutput.textContent = '// 変換キューのファイルを選択すると、ここにプレビューが表示されます。';
            previewActions.classList.remove('preview-actions-show');
            previewActions.classList.add('preview-actions-hidden');
            return;
        }

        previewFileName.textContent = `選択中のファイル: ${activeFile.name}`;
        codeOutput.textContent = activeFile.eelContent;
        previewActions.classList.remove('preview-actions-hidden');
        previewActions.classList.add('preview-actions-show');
    }

    // Download batch ZIP
    function downloadZip() {
        if (filesList.length === 0) return;

        const zip = new JSZip();
        
        filesList.forEach(file => {
            const outName = file.name.replace(/\.txt$/i, '') + '.eel';
            zip.file(outName, file.eelContent);
        });

        const originalText = btnConvertZip.innerHTML;
        btnConvertZip.disabled = true;
        btnConvertZip.textContent = 'ZIP作成中...';

        zip.generateAsync({ type: 'blob' })
            .then((content) => {
                saveAs(content, `jamesdsp_eel_presets_${Date.now()}.zip`);
                btnConvertZip.innerHTML = originalText;
                btnConvertZip.disabled = false;
            })
            .catch(err => {
                alert('ZIP作成に失敗しました: ' + err);
                btnConvertZip.innerHTML = originalText;
                btnConvertZip.disabled = false;
            });
    }

    // Helper: download simple text file
    function downloadFile(filename, text) {
        const element = document.createElement('a');
        element.setAttribute('href', 'data:text/plain;charset=utf-8,' + encodeURIComponent(text));
        element.setAttribute('download', filename);
        element.style.display = 'none';
        document.body.appendChild(element);
        element.click();
        document.body.removeChild(element);
    }

    // Helper: Save Blob (compat utility for older/some mobile browsers)
    function saveAs(blob, filename) {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = filename;
        link.click();
        URL.revokeObjectURL(link.href);
    }

    // Helper: escape HTML tags to prevent code execution in UI
    function escapeHtml(unsafe) {
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }
});
