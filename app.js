/**
 * Crime Reporting and Tracking System - Application Layer (app.js)
 * Implements routing, reporting wizard, tracking flow, admin auth, dashboard updates, and rendering.
 */

document.addEventListener('DOMContentLoaded', () => {
  // Application State
  const state = {
    activePage: 'home',
    reportWizard: {
      step: 1,
      reporter: {
        anonymous: false,
        fullName: '',
        email: '',
        phone: ''
      },
      incident: {
        title: '',
        category: 'Theft',
        severity: 'Medium',
        location: '',
        date: '',
        time: '',
        description: ''
      },
      evidence: [] // Array of { name: '', type: '', base64: '' }
    },
    trackingIdInput: '',
    isAdminLoggedIn: false,
    filters: {
      search: '',
      category: 'all',
      status: 'all',
      severity: 'all',
      startDate: '',
      endDate: ''
    },
    selectedReport: null
  };

  // Cache DOM elements
  const el = {
    navItems: document.querySelectorAll('.nav-item'),
    pageSections: document.querySelectorAll('.page-section'),
    
    // Reporting wizard elements
    wizardSteps: document.querySelectorAll('.wizard-step-content'),
    wizardNodes: document.querySelectorAll('.wizard-step-node'),
    btnPrev: document.getElementById('btn-prev'),
    btnNext: document.getElementById('btn-next'),
    btnSubmit: document.getElementById('btn-submit'),
    chkAnonymous: document.getElementById('anonymous-toggle-input'),
    reporterContactInfo: document.getElementById('reporter-contact-info'),
    uploadZone: document.getElementById('upload-zone'),
    fileInput: document.getElementById('file-input'),
    previewGrid: document.getElementById('preview-grid'),
    trackingResultCard: document.getElementById('tracking-result-card'),
    successTrackingId: document.getElementById('success-tracking-id'),
    
    // Tracking elements
    btnTrackSearch: document.getElementById('btn-track-search'),
    txtTrackId: document.getElementById('txt-track-id'),
    trackResultContent: document.getElementById('track-result-content'),
    
    // Admin elements
    adminLoginForm: document.getElementById('admin-login-form'),
    adminDashboardView: document.getElementById('admin-dashboard-view'),
    adminAuthView: document.getElementById('admin-auth-view'),
    btnLogout: document.getElementById('btn-logout'),
    casesTableBody: document.getElementById('cases-table-body'),
    
    // Filters
    filterSearch: document.getElementById('filter-search'),
    filterCategory: document.getElementById('filter-category'),
    filterStatus: document.getElementById('filter-status'),
    filterSeverity: document.getElementById('filter-severity'),
    filterStartDate: document.getElementById('filter-start-date'),
    filterEndDate: document.getElementById('filter-end-date'),
    
    // Modal Details Elements
    modalOverlay: document.getElementById('case-modal'),
    modalTitle: document.getElementById('modal-case-title'),
    modalStatusPill: document.getElementById('modal-status-pill'),
    modalBody: document.getElementById('modal-body'),
    modalClose: document.querySelector('.modal-close-btn'),
    btnSaveStatus: document.getElementById('btn-save-status'),
    btnExportCase: document.getElementById('btn-export-case'),
    
    // Lightbox evidence viewer
    lightboxOverlay: document.getElementById('lightbox-overlay'),
    lightboxContent: document.getElementById('lightbox-content'),
    lightboxClose: document.getElementById('lightbox-close')
  };

  // ==========================================
  // ROUTING & NAVIGATION
  // ==========================================
  
  function navigateTo(pageId) {
    state.activePage = pageId;
    
    // Highlight sidebar
    el.navItems.forEach(item => {
      if (item.dataset.page === pageId) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });

    // Show/hide sections
    el.pageSections.forEach(section => {
      if (section.id === `${pageId}-section`) {
        section.classList.add('active');
      } else {
        section.classList.remove('active');
      }
    });

    // Page-specific action updates
    if (pageId === 'admin') {
      updateAdminView();
    } else if (pageId === 'home') {
      updateHomeStats();
    }
  }

  // Bind navigation clicks
  el.navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      navigateTo(item.dataset.page);
    });
  });

  // Hotlinks from Landing page
  window.triggerNavigation = (pageId) => {
    navigateTo(pageId);
    if (pageId === 'report') {
      resetWizard();
    }
  };

  // ==========================================
  // TOAST NOTIFICATIONS
  // ==========================================
  
  function showToast(message, type = 'info') {
    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <span>${message}</span>
      <button class="toast-close">&times;</button>
    `;

    container.appendChild(toast);

    // Auto-remove after 4 seconds
    const timer = setTimeout(() => {
      toast.style.animation = 'slideInLeft 0.3s ease-in reverse forwards';
      setTimeout(() => toast.remove(), 300);
    }, 4000);

    toast.querySelector('.toast-close').addEventListener('click', () => {
      clearTimeout(timer);
      toast.remove();
    });
  }

  // ==========================================
  // REPORTING WIZARD SYSTEM
  // ==========================================
  
  // Toggle anonymous fields
  el.chkAnonymous.addEventListener('change', (e) => {
    const isAnonymous = e.target.checked;
    state.reportWizard.reporter.anonymous = isAnonymous;
    if (isAnonymous) {
      el.reporterContactInfo.style.display = 'none';
      // Clear inputs
      document.getElementById('txt-reporter-name').value = '';
      document.getElementById('txt-reporter-email').value = '';
      document.getElementById('txt-reporter-phone').value = '';
    } else {
      el.reporterContactInfo.style.display = 'block';
    }
  });

  // Drag and drop events
  el.uploadZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    el.uploadZone.classList.add('dragover');
  });

  el.uploadZone.addEventListener('dragleave', () => {
    el.uploadZone.classList.remove('dragover');
  });

  el.uploadZone.addEventListener('drop', (e) => {
    e.preventDefault();
    el.uploadZone.classList.remove('dragover');
    handleFiles(e.dataTransfer.files);
  });

  el.uploadZone.addEventListener('click', () => el.fileInput.click());
  el.fileInput.addEventListener('change', () => handleFiles(el.fileInput.files));

  function handleFiles(files) {
    Array.from(files).forEach(file => {
      // Validate file type (image or video)
      if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
        showToast('Only image and video evidence formats are accepted.', 'error');
        return;
      }
      // Check size (limit to 5MB for local storage limits)
      if (file.size > 5 * 1024 * 1024) {
        showToast('Evidence size limit is 5MB for secure storage submission.', 'warning');
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const item = {
          name: file.name,
          type: file.type,
          base64: e.target.result
        };
        state.reportWizard.evidence.push(item);
        renderEvidencePreviews();
      };
      reader.readAsDataURL(file);
    });
  }

  function renderEvidencePreviews() {
    el.previewGrid.innerHTML = '';
    state.reportWizard.evidence.forEach((file, index) => {
      const card = document.createElement('div');
      card.className = 'preview-item';
      
      let mediaTag = '';
      if (file.type.startsWith('image/')) {
        mediaTag = `<img src="${file.base64}" alt="${file.name}">`;
      } else {
        mediaTag = `<video src="${file.base64}" muted></video>`;
      }

      card.innerHTML = `
        ${mediaTag}
        <button type="button" class="preview-remove" data-index="${index}">&times;</button>
      `;

      // Handle delete preview
      card.querySelector('.preview-remove').addEventListener('click', (e) => {
        e.stopPropagation();
        state.reportWizard.evidence.splice(index, 1);
        renderEvidencePreviews();
      });

      el.previewGrid.appendChild(card);
    });
  }

  function validateStep(stepNum) {
    if (stepNum === 1) {
      if (!state.reportWizard.reporter.anonymous) {
        const name = document.getElementById('txt-reporter-name').value.trim();
        const email = document.getElementById('txt-reporter-email').value.trim();
        const phone = document.getElementById('txt-reporter-phone').value.trim();

        if (!name || !email || !phone) {
          showToast('Please fill out all contact information or choose to Report Anonymously.', 'warning');
          return false;
        }
        // Simple email validation regex
        if (!/\S+@\S+\.\S+/.test(email)) {
          showToast('Please enter a valid email address.', 'warning');
          return false;
        }
        state.reportWizard.reporter.fullName = name;
        state.reportWizard.reporter.email = email;
        state.reportWizard.reporter.phone = phone;
      }
    } else if (stepNum === 2) {
      const title = document.getElementById('txt-crime-title').value.trim();
      const location = document.getElementById('txt-crime-location').value.trim();
      const date = document.getElementById('txt-crime-date').value;
      const time = document.getElementById('txt-crime-time').value;
      const description = document.getElementById('txt-crime-desc').value.trim();

      if (!title || !location || !date || !time || !description) {
        showToast('Please fill out all mandatory fields in Step 2.', 'warning');
        return false;
      }

      state.reportWizard.incident.title = title;
      state.reportWizard.incident.category = document.getElementById('select-crime-category').value;
      state.reportWizard.incident.severity = document.getElementById('select-crime-severity').value;
      state.reportWizard.incident.location = location;
      state.reportWizard.incident.date = date;
      state.reportWizard.incident.time = time;
      state.reportWizard.incident.description = description;
    }
    return true;
  }

  function updateWizardUI() {
    el.wizardSteps.forEach((stepEl, idx) => {
      if (idx + 1 === state.reportWizard.step) {
        stepEl.classList.add('active');
      } else {
        stepEl.classList.remove('active');
      }
    });

    el.wizardNodes.forEach((nodeEl, idx) => {
      const nodeStep = idx + 1;
      nodeEl.className = 'wizard-step-node';
      if (nodeStep === state.reportWizard.step) {
        nodeEl.classList.add('active');
      } else if (nodeStep < state.reportWizard.step) {
        nodeEl.classList.add('completed');
      }
    });

    // Control visibility of wizard actions
    if (state.reportWizard.step === 1) {
      el.btnPrev.style.display = 'none';
      el.btnNext.style.display = 'inline-flex';
      el.btnSubmit.style.display = 'none';
    } else if (state.reportWizard.step === 3) {
      el.btnPrev.style.display = 'inline-flex';
      el.btnNext.style.display = 'none';
      el.btnSubmit.style.display = 'inline-flex';
    } else {
      el.btnPrev.style.display = 'inline-flex';
      el.btnNext.style.display = 'inline-flex';
      el.btnSubmit.style.display = 'none';
    }
  }

  el.btnNext.addEventListener('click', () => {
    if (validateStep(state.reportWizard.step)) {
      state.reportWizard.step++;
      updateWizardUI();
    }
  });

  el.btnPrev.addEventListener('click', () => {
    state.reportWizard.step--;
    updateWizardUI();
  });

  el.btnSubmit.addEventListener('click', async () => {
    el.btnSubmit.disabled = true;
    el.btnSubmit.innerHTML = 'Submitting Securing...';

    try {
      // Create Report Object
      const trackingId = generateCaseId();
      const todayStr = new Date().toISOString().split('T')[0];

      const report = {
        id: trackingId,
        title: state.reportWizard.incident.title,
        category: state.reportWizard.incident.category,
        severity: state.reportWizard.incident.severity,
        status: 'Pending Review',
        location: state.reportWizard.incident.location,
        incidentDate: state.reportWizard.incident.date,
        reportedDate: todayStr,
        description: state.reportWizard.incident.description,
        evidence: state.reportWizard.evidence,
        reporter: {
          anonymous: state.reportWizard.reporter.anonymous,
          fullName: state.reportWizard.reporter.anonymous ? '' : state.reportWizard.reporter.fullName,
          email: state.reportWizard.reporter.anonymous ? '' : state.reportWizard.reporter.email,
          phone: state.reportWizard.reporter.anonymous ? '' : state.reportWizard.reporter.phone
        },
        timeline: [
          { date: todayStr, status: 'Pending Review', note: 'Case submitted online.' }
        ]
      };

      // Save to database
      window.CrimeDB.saveReport(report);

      // Transition to final state
      state.reportWizard.step = 4;
      el.successTrackingId.innerText = trackingId;
      updateWizardUI();
      
      // Clear buttons
      el.btnPrev.style.display = 'none';
      el.btnNext.style.display = 'none';
      el.btnSubmit.style.display = 'none';

      showToast('Incident reported successfully. Keep your case ID safe.', 'success');
    } catch (err) {
      showToast('Error securing complaint registry records: ' + err.message, 'error');
    } finally {
      el.btnSubmit.disabled = false;
      el.btnSubmit.innerHTML = 'File Case Report';
    }
  });

  function generateCaseId() {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const randLetters = letters[Math.floor(Math.random() * 26)] + letters[Math.floor(Math.random() * 26)];
    const randNum1 = Math.floor(1000 + Math.random() * 9000);
    const randNum2 = Math.floor(10 + Math.random() * 90);
    return `CASE-${randNum1}-${randLetters}${randNum2}`;
  }

  function resetWizard() {
    state.reportWizard = {
      step: 1,
      reporter: { anonymous: false, fullName: '', email: '', phone: '' },
      incident: { title: '', category: 'Theft', severity: 'Medium', location: '', date: '', time: '', description: '' },
      evidence: []
    };

    // Reset Form Fields
    document.getElementById('txt-reporter-name').value = '';
    document.getElementById('txt-reporter-email').value = '';
    document.getElementById('txt-reporter-phone').value = '';
    document.getElementById('txt-crime-title').value = '';
    document.getElementById('txt-crime-location').value = '';
    document.getElementById('txt-crime-date').value = '';
    document.getElementById('txt-crime-time').value = '';
    document.getElementById('txt-crime-desc').value = '';
    document.getElementById('select-crime-category').selectedIndex = 0;
    document.getElementById('select-crime-severity').selectedIndex = 1;
    el.chkAnonymous.checked = false;
    el.reporterContactInfo.style.display = 'block';
    el.previewGrid.innerHTML = '';
    
    updateWizardUI();
  }

  window.restartWizard = () => {
    resetWizard();
  };

  // ==========================================
  // CASE TRACKING TIMELINE FLOW
  // ==========================================
  
  el.btnTrackSearch.addEventListener('click', () => {
    const caseId = el.txtTrackId.value.trim();
    if (!caseId) {
      showToast('Please enter a valid Case Tracking Code.', 'warning');
      return;
    }

    const caseData = window.CrimeDB.getReportById(caseId);
    if (!caseData) {
      showToast(`No case files found matching reference code "${caseId}"`, 'error');
      el.trackingResultCard.classList.remove('active');
      return;
    }

    // Found. Display tracking details
    el.trackingResultCard.classList.add('active');
    
    // Status color
    let statusClass = 'pending';
    if (caseData.status === 'Under Investigation') statusClass = 'under-investigation';
    if (caseData.status === 'Resolved') statusClass = 'resolved';
    if (caseData.status === 'Dismissed') statusClass = 'dismissed';

    // Build timeline details
    let timelineHTML = '';
    const fullTimeline = [...caseData.timeline];
    // Sort chronological order
    fullTimeline.sort((a,b) => new Date(a.date) - new Date(b.date));

    fullTimeline.forEach((node, idx) => {
      const isLast = idx === fullTimeline.length - 1;
      timelineHTML += `
        <div class="timeline-node completed ${isLast ? 'active' : ''}">
          <div class="timeline-dot"></div>
          <div class="timeline-date">${node.date}</div>
          <div class="timeline-title">${node.status}</div>
          <div class="timeline-desc">${node.note}</div>
        </div>
      `;
    });

    el.trackResultContent.innerHTML = `
      <div class="report-summary-header">
        <div>
          <h3>${caseData.title}</h3>
          <span style="font-size:0.8rem; color:var(--text-muted)">Type: ${caseData.category} | Logged: ${caseData.reportedDate}</span>
        </div>
        <span class="status-pill ${statusClass}">${caseData.status}</span>
      </div>
      <div class="form-group">
        <label>Incident Location</label>
        <p style="font-size:0.95rem">${caseData.location}</p>
      </div>
      <div class="form-group">
        <label>Case Narrative Brief</label>
        <p style="font-size:0.95rem; color:var(--text-secondary)">${caseData.description}</p>
      </div>
      <div class="modal-section-title" style="margin-top:1.5rem">Investigation Activity Updates</div>
      <div class="timeline-flow">
        ${timelineHTML}
      </div>
    `;

    showToast('Registry record found. Displaying case status tracker details.', 'success');
  });

  // ==========================================
  // ADMIN AUTHENTICATION
  // ==========================================
  
  el.adminLoginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = document.getElementById('txt-admin-user').value.trim();
    const pass = document.getElementById('txt-admin-pass').value.trim();

    if (!user || !pass) {
      showToast('Username and password fields are required.', 'warning');
      return;
    }

    const isValid = await window.CrimeDB.verifyAdmin(user, pass);
    if (isValid) {
      state.isAdminLoggedIn = true;
      showToast('Admin authorization verified successfully.', 'success');
      updateAdminView();
      // Clear inputs
      document.getElementById('txt-admin-user').value = '';
      document.getElementById('txt-admin-pass').value = '';
    } else {
      showToast('Invalid administrative access keys provided.', 'error');
    }
  });

  el.btnLogout.addEventListener('click', () => {
    state.isAdminLoggedIn = false;
    showToast('Administrative console logged out.', 'info');
    updateAdminView();
  });

  function updateAdminView() {
    if (state.isAdminLoggedIn) {
      el.adminAuthView.style.display = 'none';
      el.adminDashboardView.style.display = 'block';
      refreshAdminDashboard();
    } else {
      el.adminAuthView.style.display = 'block';
      el.adminDashboardView.style.display = 'none';
    }
  }

  // ==========================================
  // ADMIN DASHBOARD ANALYTICS & TABLES
  // ==========================================
  
  function refreshAdminDashboard() {
    const allReports = window.CrimeDB.getAllReports();
    
    // Apply filters
    const filtered = allReports.filter(report => {
      // 1. Text Search
      if (state.filters.search) {
        const query = state.filters.search.toLowerCase();
        const matchesText = 
          report.title.toLowerCase().includes(query) ||
          report.id.toLowerCase().includes(query) ||
          report.location.toLowerCase().includes(query) ||
          report.description.toLowerCase().includes(query);
        if (!matchesText) return false;
      }
      
      // 2. Category Filter
      if (state.filters.category !== 'all') {
        if (report.category !== state.filters.category) return false;
      }

      // 3. Status Filter
      if (state.filters.status !== 'all') {
        if (report.status !== state.filters.status) return false;
      }

      // 4. Severity Filter
      if (state.filters.severity !== 'all') {
        if (report.severity !== state.filters.severity) return false;
      }

      // 5. Date filters
      if (state.filters.startDate) {
        if (report.reportedDate < state.filters.startDate) return false;
      }
      if (state.filters.endDate) {
        if (report.reportedDate > state.filters.endDate) return false;
      }

      return true;
    });

    // Populate dashboard statistics (from unfiltered list, or filtered? Let's use overall stats for cards)
    const counts = {
      total: allReports.length,
      pending: allReports.filter(r => r.status === 'Pending Review').length,
      investigating: allReports.filter(r => r.status === 'Under Investigation').length,
      emergency: allReports.filter(r => r.severity === 'Emergency').length
    };

    document.getElementById('stat-total-cases').innerText = counts.total;
    document.getElementById('stat-pending-cases').innerText = counts.pending;
    document.getElementById('stat-active-investigations').innerText = counts.investigating;
    document.getElementById('stat-emergency-cases').innerText = counts.emergency;

    // Render SVG Analytics Charts (Unfiltered or Filtered? Filtered allows dynamic queries, let's use filtered to show immediate results based on query)
    renderCharts(filtered);

    // Render Table Rows
    renderTable(filtered);
  }

  function renderTable(reports) {
    el.casesTableBody.innerHTML = '';
    
    if (reports.length === 0) {
      el.casesTableBody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; color: var(--text-muted); padding: 2rem;">
            No case records matching active filters.
          </td>
        </tr>
      `;
      return;
    }

    reports.forEach(report => {
      const tr = document.createElement('tr');
      
      // Status pill selection
      let statusClass = 'pending';
      if (report.status === 'Under Investigation') statusClass = 'under-investigation';
      if (report.status === 'Resolved') statusClass = 'resolved';
      if (report.status === 'Dismissed') statusClass = 'dismissed';

      // Severity indicators
      const severityClass = report.severity.toLowerCase();

      tr.innerHTML = `
        <td style="font-weight: 600; color: var(--accent-cyan);">${report.id}</td>
        <td style="max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${report.title}</td>
        <td>${report.category}</td>
        <td><span class="severity-indicator ${severityClass}">${report.severity}</span></td>
        <td>${report.reportedDate}</td>
        <td><span class="status-pill ${statusClass}">${report.status}</span></td>
        <td style="color:var(--text-muted); font-size:0.8rem;">Click to edit</td>
      `;

      tr.addEventListener('click', () => {
        openCaseDetailsModal(report);
      });

      el.casesTableBody.appendChild(tr);
    });
  }

  // Draw dynamically responsive inline SVG graphics for dashboard analytics
  function renderCharts(reports) {
    // 1. Crime category bar graph
    const catContainer = document.getElementById('chart-category');
    // Aggregate data
    const categories = ['Armed Robbery', 'Vandalism', 'Suspicious Behavior', 'Cybercrime', 'Theft', 'Assault', 'Other'];
    const catCounts = {};
    categories.forEach(c => catCounts[c] = 0);
    reports.forEach(r => {
      if (catCounts[r.category] !== undefined) {
        catCounts[r.category]++;
      } else {
        catCounts['Other'] = (catCounts['Other'] || 0) + 1;
      }
    });

    const maxCount = Math.max(...Object.values(catCounts), 1);
    
    // Build category SVG string
    let catBarsHTML = '';
    const chartWidth = 320;
    const chartHeight = 180;
    const padding = 30;
    const barWidth = (chartWidth - padding * 2) / categories.length;

    categories.forEach((cat, index) => {
      const count = catCounts[cat];
      // Calculate height relative to maxCount
      const height = (count / maxCount) * (chartHeight - padding * 2);
      const x = padding + index * barWidth;
      const y = chartHeight - padding - height;
      const midX = x + barWidth / 2;

      // Draw bars and text
      catBarsHTML += `
        <g>
          <title>${cat}: ${count} case(s)</title>
          <rect x="${x + 6}" y="${y}" width="${barWidth - 12}" height="${height}" fill="url(#bar-gradient)" />
          <text x="${midX}" y="${chartHeight - 12}" text-anchor="middle" font-size="8">${cat.substring(0, 7)}..</text>
          <text x="${midX}" y="${y - 6}" text-anchor="middle" font-size="9" font-weight="600" fill="#fff">${count}</text>
        </g>
      `;
    });

    catContainer.innerHTML = `
      <svg width="100%" height="100%" viewBox="0 0 ${chartWidth} ${chartHeight}" class="svg-chart">
        <defs>
          <linearGradient id="bar-gradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--accent-cyan)" />
            <stop offset="100%" stop-color="var(--accent-purple)" />
          </linearGradient>
        </defs>
        <!-- Horizontal Grid Line -->
        <g class="chart-y-grid">
          <line x1="${padding}" y1="${chartHeight - padding}" x2="${chartWidth - padding}" y2="${chartHeight - padding}" stroke="var(--glass-border)"/>
          <line x1="${padding}" y1="${(chartHeight - padding) / 2}" x2="${chartWidth - padding}" y2="${(chartHeight - padding) / 2}" stroke="var(--glass-border)" stroke-dasharray="3"/>
        </g>
        ${catBarsHTML}
      </svg>
    `;

    // 2. Incident severity distribution line graph (timeline metrics style)
    const sevContainer = document.getElementById('chart-severity');
    const severities = ['Low', 'Medium', 'High', 'Emergency'];
    const sevCounts = {};
    severities.forEach(s => sevCounts[s] = 0);
    reports.forEach(r => {
      if (sevCounts[r.severity] !== undefined) {
        sevCounts[r.severity]++;
      }
    });

    const maxSev = Math.max(...Object.values(sevCounts), 1);
    
    // Draw coordinates path
    let points = [];
    const stepX = (chartWidth - padding * 2) / (severities.length - 1);
    severities.forEach((sev, index) => {
      const count = sevCounts[sev];
      const x = padding + index * stepX;
      const y = chartHeight - padding - (count / maxSev) * (chartHeight - padding * 2);
      points.push({ x, y, count, label: sev });
    });

    const pathData = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
    
    let sevHTML = '';
    points.forEach(p => {
      sevHTML += `
        <g>
          <title>${p.label}: ${p.count} cases</title>
          <circle cx="${p.x}" cy="${p.y}" r="4" />
          <text x="${p.x}" y="${chartHeight - 12}" text-anchor="middle" font-size="9">${p.label}</text>
          <text x="${p.x}" y="${p.y - 8}" text-anchor="middle" font-size="9" font-weight="600" fill="#fff">${p.count}</text>
        </g>
      `;
    });

    sevContainer.innerHTML = `
      <svg width="100%" height="100%" viewBox="0 0 ${chartWidth} ${chartHeight}" class="svg-chart">
        <path d="${pathData}" fill="none" stroke="var(--accent-cyan)" stroke-width="2" />
        ${sevHTML}
      </svg>
    `;
  }

  // Filter Event Listeners
  el.filterSearch.addEventListener('input', (e) => {
    state.filters.search = e.target.value.trim();
    refreshAdminDashboard();
  });

  el.filterCategory.addEventListener('change', (e) => {
    state.filters.category = e.target.value;
    refreshAdminDashboard();
  });

  el.filterStatus.addEventListener('change', (e) => {
    state.filters.status = e.target.value;
    refreshAdminDashboard();
  });

  el.filterSeverity.addEventListener('change', (e) => {
    state.filters.severity = e.target.value;
    refreshAdminDashboard();
  });

  el.filterStartDate.addEventListener('change', (e) => {
    state.filters.startDate = e.target.value;
    refreshAdminDashboard();
  });

  el.filterEndDate.addEventListener('change', (e) => {
    state.filters.endDate = e.target.value;
    refreshAdminDashboard();
  });

  // ==========================================
  // MODAL DETAILS POPUP PANEL
  // ==========================================
  
  function openCaseDetailsModal(report) {
    state.selectedReport = report;
    el.modalOverlay.classList.add('active');

    el.modalTitle.innerText = `${report.id} : ${report.title}`;
    
    // Status class
    let statusClass = 'pending';
    if (report.status === 'Under Investigation') statusClass = 'under-investigation';
    if (report.status === 'Resolved') statusClass = 'resolved';
    if (report.status === 'Dismissed') statusClass = 'dismissed';
    
    el.modalStatusPill.className = `status-pill ${statusClass}`;
    el.modalStatusPill.innerText = report.status;

    // Load status select dropdown
    document.getElementById('modal-update-status').value = report.status;

    // Populate reporter metadata
    let reporterHTML = '';
    if (report.reporter.anonymous) {
      reporterHTML = `
        <div style="font-weight: 500; color: var(--color-dismissed);">Anonymous Reporter</div>
        <div style="font-size:0.85rem; color:var(--text-muted)">Contact details concealed in public databases.</div>
      `;
    } else {
      reporterHTML = `
        <div><strong>Name:</strong> ${report.reporter.fullName}</div>
        <div><strong>Email:</strong> ${report.reporter.email}</div>
        <div><strong>Phone:</strong> ${report.reporter.phone}</div>
      `;
    }

    // Evidence assets rendering
    let evidenceHTML = '<p style="color:var(--text-muted); font-size:0.9rem;">No media evidence uploaded.</p>';
    if (report.evidence && report.evidence.length > 0) {
      evidenceHTML = '<div class="evidence-gallery">';
      report.evidence.forEach((file, idx) => {
        let mediaTag = '';
        if (file.type.startsWith('image/')) {
          mediaTag = `<img src="${file.base64}" alt="${file.name}">`;
        } else {
          mediaTag = `<video src="${file.base64}" muted></video>`;
        }
        
        evidenceHTML += `
          <div class="evidence-thumb-container" onclick="openLightbox(${idx})">
            ${mediaTag}
          </div>
        `;
      });
      evidenceHTML += '</div>';
    }

    // Timeline updates rendering
    let timelineHTML = '';
    const fullTimeline = [...report.timeline];
    fullTimeline.sort((a,b) => new Date(b.date) - new Date(a.date)); // descending order

    fullTimeline.forEach(node => {
      timelineHTML += `
        <div style="margin-bottom: 0.75rem; font-size:0.85rem;">
          <span style="color:var(--text-muted)">[${node.date}]</span>
          <strong>${node.status}:</strong> ${node.note}
        </div>
      `;
    });

    el.modalBody.innerHTML = `
      <div class="modal-grid">
        <div>
          <div class="modal-section-title">Narrative Description</div>
          <p style="font-size:0.95rem; margin-bottom: 1.5rem; color:var(--text-secondary); white-space: pre-wrap;">${report.description}</p>
          
          <div class="modal-section-title">Submitted Evidence Proof</div>
          <div style="margin-bottom: 1.5rem;">${evidenceHTML}</div>
          
          <div class="modal-section-title">Case Metadata</div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem; font-size:0.9rem; margin-bottom:1rem;">
            <div><strong>Location:</strong> ${report.location}</div>
            <div><strong>Incident Date:</strong> ${report.incidentDate}</div>
            <div><strong>Severity Rating:</strong> <span class="severity-indicator ${report.severity.toLowerCase()}">${report.severity}</span></div>
            <div><strong>Log Date:</strong> ${report.reportedDate}</div>
          </div>
        </div>

        <div style="border-left: 1px solid var(--glass-border); padding-left: 1.5rem;">
          <div class="modal-section-title">Reporter Identity Registry</div>
          <div class="reporter-details-box">${reporterHTML}</div>

          <div class="modal-section-title">Case Progress Feed</div>
          <div style="max-height: 180px; overflow-y:auto; margin-bottom: 1rem;">
            ${timelineHTML}
          </div>
        </div>
      </div>
    `;
  }

  // Lightbox view bindings
  window.openLightbox = (index) => {
    const report = state.selectedReport;
    if (!report || !report.evidence[index]) return;

    const file = report.evidence[index];
    el.lightboxOverlay.classList.add('active');
    
    if (file.type.startsWith('image/')) {
      el.lightboxContent.innerHTML = `<img src="${file.base64}" alt="${file.name}">`;
    } else {
      el.lightboxContent.innerHTML = `<video src="${file.base64}" controls autoplay></video>`;
    }
  };

  el.lightboxClose.addEventListener('click', () => {
    el.lightboxOverlay.classList.remove('active');
    el.lightboxContent.innerHTML = '';
  });

  el.modalClose.addEventListener('click', () => {
    el.modalOverlay.classList.remove('active');
    state.selectedReport = null;
  });

  // Handle outside click modal close
  el.modalOverlay.addEventListener('click', (e) => {
    if (e.target === el.modalOverlay) {
      el.modalOverlay.classList.remove('active');
      state.selectedReport = null;
    }
  });

  // Save admin updates
  el.btnSaveStatus.addEventListener('click', () => {
    if (!state.selectedReport) return;

    const newStatus = document.getElementById('modal-update-status').value;
    const updateNote = document.getElementById('txt-modal-update-note').value.trim();

    if (!updateNote) {
      showToast('Please add a brief action description note to document status changes.', 'warning');
      return;
    }

    const todayStr = new Date().toISOString().split('T')[0];

    // Add note to case timeline
    state.selectedReport.status = newStatus;
    state.selectedReport.timeline.push({
      date: todayStr,
      status: newStatus,
      note: updateNote
    });

    // Save in DB
    window.CrimeDB.saveReport(state.selectedReport);

    // Refresh view
    showToast('Case updated successfully. Record state sync complete.', 'success');
    document.getElementById('txt-modal-update-note').value = '';
    
    openCaseDetailsModal(state.selectedReport); // redraw modal content
    refreshAdminDashboard(); // update back-table
  });

  // Export details as formatted JSON
  el.btnExportCase.addEventListener('click', () => {
    if (!state.selectedReport) return;
    
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state.selectedReport, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `${state.selectedReport.id}-record.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast('Case record metadata exported successfully.', 'success');
  });

  // Global exports function from settings
  window.exportAllDatabaseRecords = () => {
    const all = window.CrimeDB.getAllReports();
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(all, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", "all_crime_registry_export.json");
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast('Complete incident registry backup downloaded.', 'success');
  };

  // ==========================================
  // HOME / LANDING PAGE ANALYTICS WIDGETS
  // ==========================================
  
  function updateHomeStats() {
    const all = window.CrimeDB.getAllReports();
    const resolvedCount = all.filter(r => r.status === 'Resolved').length;
    const rate = all.length > 0 ? Math.round((resolvedCount / all.length) * 100) : 100;
    
    const countEl = document.getElementById('home-metrics-count');
    const rateEl = document.getElementById('home-metrics-rate');
    
    if (countEl) countEl.innerText = all.length;
    if (rateEl) rateEl.innerText = `${rate}%`;
  }

  // Initialize Landing View
  navigateTo('home');
});
