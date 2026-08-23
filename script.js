// ==================== DATA STORAGE ====================
let clients = JSON.parse(localStorage.getItem('yujirogrind_clients')) || [];
let sessions = JSON.parse(localStorage.getItem('yujirogrind_sessions')) || {};
let annotations = JSON.parse(localStorage.getItem('yujirogrind_annotations')) || {};

// Normalize legacy/incomplete data: every session must have an exercises array
(function normalizeSessions() {
    Object.keys(sessions).forEach(key => {
        const list = sessions[key];
        if (!Array.isArray(list)) {
            sessions[key] = []; // non-array values become empty lists
            return;
        }
        list.forEach(s => {
            if (!s || !Array.isArray(s.exercises)) s.exercises = [];
            if (!s.type) s.type = 'force';
        });
    });
})();
let theme = localStorage.getItem('yujirogrind_theme') || 'light';
let currentClient = null;
let selectedMood = null;
let statsSelectedClient = null;

// ==================== INITIALIZATION ====================
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

function initializeApp() {
    setupTheme();
    setupNavigation();
    setupMobileNav();
    setupClientManagement();
    setupSessionForm();
    setupAnnotations();
    setupNotifications();
    setupQuickActions();
    setupSearchAndFilter();
    setupProgressFilter();
    updateDashboard();
    renderClients();
    setDefaultDate();
    updateCurrentDate();
}

function setupProgressFilter() {
    const filter = document.getElementById('progressTimeFilter');
    if (filter) {
        filter.addEventListener('change', () => {
            if (currentClient) {
                renderProgressChart();
            }
        });
    }
}

function updateCurrentDate() {
    const now = new Date();
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('currentDate').textContent = now.toLocaleDateString('fr-FR', options);
}

// ==================== THEME MANAGEMENT ====================
function setupTheme() {
    applyTheme(theme);
    
    document.getElementById('themeToggle').addEventListener('click', toggleTheme);
    document.getElementById('themeToggleDesktop').addEventListener('click', toggleTheme);
}

function applyTheme(themeName) {
    document.documentElement.setAttribute('data-theme', themeName);
    const icon = themeName === 'dark' ? '☀️' : '🌙';
    document.querySelectorAll('#themeToggle .nav-icon, #themeToggleDesktop .icon').forEach(el => {
        el.textContent = icon;
    });
}

function toggleTheme() {
    theme = theme === 'light' ? 'dark' : 'light';
    localStorage.setItem('yujirogrind_theme', theme);
    applyTheme(theme);
    showToast('Thème changé', 'success');
}

// ==================== NAVIGATION ====================
function setupNavigation() {
    const navLinks = document.querySelectorAll('[data-page]');
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const page = link.dataset.page;
            navigateTo(page);
            
            // Close mobile nav if open
            closeMobileNav();
        });
    });
}

function navigateTo(page) {
    // Update nav links
    document.querySelectorAll('[data-page]').forEach(link => {
        link.classList.remove('active');
        if (link.dataset.page === page) {
            link.classList.add('active');
        }
    });
    
    // Show/hide pages
    document.querySelectorAll('.page').forEach(p => {
        p.classList.remove('active');
    });
    
    const targetPage = document.getElementById(page);
    if (targetPage) {
        targetPage.classList.add('active');
    }
    
    // Refresh data when navigating
    if (page === 'dashboard') {
        updateDashboard();
    } else if (page === 'clients') {
        renderClients();
    } else if (page === 'stats') {
        renderStatsPage();
    }
}

// ==================== MOBILE NAVIGATION ====================
function setupMobileNav() {
    const menuToggle = document.getElementById('menuToggle');
    const mobileNav = document.getElementById('mobileNav');
    const mobileNavOverlay = document.getElementById('mobileNavOverlay');
    const closeNav = document.getElementById('closeNav');
    
    menuToggle.addEventListener('click', () => {
        mobileNav.classList.add('active');
        mobileNavOverlay.classList.add('active');
    });
    
    closeNav.addEventListener('click', closeMobileNav);
    mobileNavOverlay.addEventListener('click', closeMobileNav);
    
    // Mobile nav links
    mobileNav.querySelectorAll('.mobile-nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            if (link.dataset.page) {
                navigateTo(link.dataset.page);
            }
        });
    });
}

function closeMobileNav() {
    document.getElementById('mobileNav').classList.remove('active');
    document.getElementById('mobileNavOverlay').classList.remove('active');
}

// ==================== CLIENT MANAGEMENT ====================
function setupClientManagement() {
    // Add client modal
    const addClientModalBtn = document.getElementById('addClientModalBtn');
    const addClientModal = document.getElementById('addClientModal');
    const closeAddClientModal = document.getElementById('closeAddClientModal');
    const cancelAddClient = document.getElementById('cancelAddClient');
    const addClientForm = document.getElementById('addClientForm');
    
    addClientModalBtn.addEventListener('click', () => {
        addClientModal.classList.add('active');
    });
    
    closeAddClientModal.addEventListener('click', () => {
        addClientModal.classList.remove('active');
    });
    
    cancelAddClient.addEventListener('click', () => {
        addClientModal.classList.remove('active');
    });
    
    addClientForm.addEventListener('submit', (e) => {
        e.preventDefault();
        addNewClient();
    });
    
    // Toggle custom goal input
    const goalSelect = document.getElementById('newClientGoal');
    const customGoalInput = document.getElementById('newClientCustomGoal');
    goalSelect.addEventListener('change', () => {
        customGoalInput.classList.toggle('visible', goalSelect.value === 'custom');
        if (goalSelect.value === 'custom') {
            customGoalInput.focus();
        }
    });
    
    // Hide custom goal input on modal close / reset
    const resetCustomGoal = () => {
        customGoalInput.classList.remove('visible');
        customGoalInput.value = '';
    };
    closeAddClientModal.addEventListener('click', resetCustomGoal);
    cancelAddClient.addEventListener('click', resetCustomGoal);
    addClientModal.addEventListener('click', (e) => {
        if (e.target === addClientModal) resetCustomGoal();
    });
    
    // Back button
    document.getElementById('backToClients').addEventListener('click', () => {
        currentClient = null;
        navigateTo('clients');
    });
    
    // Delete client
    document.getElementById('deleteClientBtn').addEventListener('click', () => {
        if (currentClient && confirm(`Êtes-vous sûr de vouloir supprimer ${currentClient} ?`)) {
            deleteClient(currentClient);
        }
    });
    
    // Export client sessions
    document.getElementById('exportClientBtn').addEventListener('click', () => {
        if (currentClient) {
            exportClientSessions(currentClient);
        }
    });
}

function addNewClient() {
    const name = document.getElementById('newClientName').value.trim();
    const email = document.getElementById('newClientEmail').value.trim();
    const phone = document.getElementById('newClientPhone').value.trim();
    let goal = document.getElementById('newClientGoal').value;
    
    if (!name) {
        showToast('Veuillez entrer un nom', 'error');
        return;
    }
    
    // Custom goal: use the text the coach wrote
    if (goal === 'custom') {
        goal = document.getElementById('newClientCustomGoal').value.trim();
        if (!goal) {
            showToast('Écrivez votre objectif personnalisé', 'error');
            return;
        }
    }
    
    if (clients.some(c => c.name === name)) {
        showToast('Ce client existe déjà', 'error');
        return;
    }
    
    const client = {
        id: Date.now(),
        name: name,
        email: email,
        phone: phone,
        goal: goal,
        status: 'active',
        createdAt: new Date().toISOString()
    };
    
    clients.push(client);
    sessions[name] = [];
    annotations[name] = '';
    
    saveData();
    
    // Reset form and close modal
    document.getElementById('addClientForm').reset();
    document.getElementById('addClientModal').classList.remove('active');
    const customGoalInput = document.getElementById('newClientCustomGoal');
    if (customGoalInput) {
        customGoalInput.classList.remove('visible');
    }
    
    renderClients();
    updateDashboard();
    showToast('Client ajouté avec succès', 'success');
}

function deleteClient(clientName) {
    clients = clients.filter(c => c.name !== clientName);
    delete sessions[clientName];
    delete annotations[clientName];
    
    saveData();
    renderClients();
    updateDashboard();
    navigateTo('clients');
    showToast('Client supprimé', 'success');
}

function renderClients(filter = 'all', searchTerm = '') {
    const grid = document.getElementById('clientsGrid');
    grid.innerHTML = '';
    
    // Keep only valid client records first (avoids crashes on corrupt data)
    let filteredClients = clients.filter(c => c && typeof c === 'object');
    
    // Apply status filter
    if (filter !== 'all') {
        filteredClients = filteredClients.filter(c => c.status === filter);
    }
    
    // Apply search filter
    if (searchTerm) {
        const term = searchTerm.toLowerCase();
        filteredClients = filteredClients.filter(c => 
            (c.name || '').toLowerCase().includes(term) ||
            (c.email && c.email.toLowerCase().includes(term)) ||
            (c.phone && c.phone.includes(term))
        );
    }
    
    if (filteredClients.length === 0) {
        grid.innerHTML = `
            <div class="empty-state" style="grid-column: 1/-1;">
                <div class="empty-icon">👥</div>
                <p>Aucun client trouvé</p>
                <small>${searchTerm ? 'Essayez une autre recherche' : 'Ajoutez votre premier client'}</small>
            </div>
        `;
        return;
    }
    
    filteredClients = filteredClients.filter(c => c && typeof c === 'object');
    
    filteredClients.forEach(client => {
        const name = client.name || 'Client sans nom';
        const clientSessions = sessions[name] || [];
        const totalSessions = clientSessions.length;
        const totalVolume = calculateTotalVolume(clientSessions);
        const lastSession = clientSessions.length > 0 
            ? formatDate(clientSessions[clientSessions.length - 1].date)
            : '-';
        
        const goalLabels = {
            'force': 'Force',
            'hypertrophie': 'Hypertrophie',
            'mass': 'Prise de masse',
            'seche': 'Sèche',
            'perte': 'Perte de poids',
            'sante': 'Santé'
        };
        
        const card = document.createElement('div');
        card.className = 'client-card tilt-3d';
        card.innerHTML = `
            <div class="client-card-header">
                <div>
                    <div class="client-card-name">${name}</div>
                    ${client.email ? `<div class="client-card-email">${client.email}</div>` : ''}
                </div>
                <span class="client-status ${client.status || 'active'}">${client.status === 'active' ? 'Actif' : 'Inactif'}</span>
            </div>
            <div style="margin-bottom: 1rem;">
                <span style="font-size: 0.875rem; color: var(--text-secondary);">Objectif: ${goalLabels[client.goal] || client.goal || '—'}</span>
            </div>
            <div class="client-stats">
                <div class="client-stat-item">
                    <div class="client-stat-value">${totalSessions}</div>
                    <div class="client-stat-label">Séances</div>
                </div>
                <div class="client-stat-item">
                    <div class="client-stat-value">${totalVolume}kg</div>
                    <div class="client-stat-label">Volume</div>
                </div>
            </div>
        `;
        
        card.addEventListener('click', () => openClientDetail(name));
        
        grid.appendChild(card);
    });

    setupTilt();
}

function openClientDetail(clientName) {
    currentClient = clientName;
    if (!sessions[currentClient]) sessions[currentClient] = [];
    document.getElementById('clientDetailName').textContent = clientName;
    
    updateClientStats();
    renderClientHistory();
    loadClientAnnotations();
    renderProgressChart();
    addInitialExerciseRow();
    
    navigateTo('clientDetail');
}

function updateClientStats() {
    const clientSessions = sessions[currentClient] || [];
    const totalSessions = clientSessions.length;
    const totalVolume = calculateTotalVolume(clientSessions);
    const lastSession = clientSessions.length > 0 
        ? formatDate(clientSessions[clientSessions.length - 1].date)
        : '-';
    
    // Calculate streak
    const streak = calculateStreak(clientSessions);
    
    document.getElementById('clientTotalSessions').textContent = totalSessions;
    document.getElementById('clientTotalVolume').textContent = `${totalVolume} kg`;
    document.getElementById('clientLastSession').textContent = lastSession;
    document.getElementById('clientStreak').textContent = streak;
}

function calculateStreak(clientSessions) {
    if (clientSessions.length === 0) return 0;
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    let streak = 0;
    let checkDate = new Date(today);
    
    // Sort sessions by date
    const sortedSessions = [...clientSessions].sort((a, b) => new Date(b.date) - new Date(a.date));
    
    for (let i = 0; i < 30; i++) { // Check last 30 days
        const dateStr = toLocalDateString(checkDate);
        const hasSession = sortedSessions.some(s => s.date === dateStr);
        
        if (hasSession) {
            streak++;
        } else if (i > 0) { // Allow skipping today
            break;
        }
        
        checkDate.setDate(checkDate.getDate() - 1);
    }
    
    return streak;
}

// ==================== SESSION MANAGEMENT ====================
function setupSessionForm() {
    const form = document.getElementById('sessionForm');
    const addExerciseBtn = document.getElementById('addExerciseBtn');
    const clearSessionForm = document.getElementById('clearSessionForm');
    const quickAddSession = document.getElementById('quickAddSession');
    
    addExerciseBtn.addEventListener('click', addExerciseRow);
    clearSessionForm.addEventListener('click', clearForm);
    
    if (quickAddSession) {
        quickAddSession.addEventListener('click', () => {
            // Pre-fill with common exercises
            const container = document.getElementById('exercisesContainer');
            container.innerHTML = '';
            
            const commonExercises = [
                { name: 'Développé couché', weight: 80, reps: 10, sets: 4 },
                { name: 'Squat', weight: 100, reps: 8, sets: 4 },
                { name: 'Deadlift', weight: 120, reps: 5, sets: 3 }
            ];
            
            commonExercises.forEach(ex => {
                addExerciseRow();
                const rows = container.querySelectorAll('.exercise-row');
                const lastRow = rows[rows.length - 1];
                lastRow.querySelector('.exercise-name').value = ex.name;
                lastRow.querySelector('.exercise-weight').value = ex.weight;
                lastRow.querySelector('.exercise-reps').value = ex.reps;
                lastRow.querySelector('.exercise-sets').value = ex.sets;
            });
            
            showToast('Exercices pré-remplis ! Modifiez les valeurs.', 'info');
        });
    }
    
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        saveSession();
    });
    
    // Mood selector
    document.querySelectorAll('.mood-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.mood-btn').forEach(b => b.classList.remove('selected'));
            btn.classList.add('selected');
            selectedMood = btn.dataset.mood;
        });
    });
}

function addInitialExerciseRow() {
    const container = document.getElementById('exercisesContainer');
    container.innerHTML = '';
    addExerciseRow();
}

function addExerciseRow() {
    const container = document.getElementById('exercisesContainer');
    const row = document.createElement('div');
    row.className = 'exercise-row';
    row.innerHTML = `
        <div class="form-group">
            <label>Exercice</label>
            <input type="text" class="exercise-name" placeholder="Ex: Développé couché" required>
        </div>
        <div class="form-group">
            <label>Poids (kg)</label>
            <input type="number" class="exercise-weight" step="0.5" placeholder="80" required>
        </div>
        <div class="form-group">
            <label>Répétitions</label>
            <input type="number" class="exercise-reps" placeholder="10" required>
        </div>
        <div class="form-group">
            <label>Séries</label>
            <input type="number" class="exercise-sets" placeholder="4" required>
        </div>
        <div class="form-group">
            <label>RPE (1-10)</label>
            <input type="number" class="exercise-rpe" min="1" max="10" placeholder="8">
        </div>
        <button type="button" class="remove-exercise-btn">×</button>
    `;
    
    row.querySelector('.remove-exercise-btn').addEventListener('click', () => {
        if (document.querySelectorAll('.exercise-row').length > 1) {
            row.remove();
        } else {
            showToast('Vous devez avoir au moins un exercice', 'warning');
        }
    });
    
    container.appendChild(row);
}

function clearForm() {
    document.getElementById('sessionForm').reset();
    setDefaultDate();
    addInitialExerciseRow();
    selectedMood = null;
    document.querySelectorAll('.mood-btn').forEach(b => b.classList.remove('selected'));
}

function saveSession() {
    const date = document.getElementById('sessionDate').value;
    const type = document.getElementById('sessionType').value;
    const notes = document.getElementById('sessionNotes').value;
    
    const exercises = [];
    document.querySelectorAll('.exercise-row').forEach(row => {
        const exercise = {
            name: row.querySelector('.exercise-name').value,
            weight: parseFloat(row.querySelector('.exercise-weight').value),
            reps: parseInt(row.querySelector('.exercise-reps').value),
            sets: parseInt(row.querySelector('.exercise-sets').value),
            rpe: row.querySelector('.exercise-rpe').value ? parseInt(row.querySelector('.exercise-rpe').value) : null
        };
        exercises.push(exercise);
    });
    
    const session = {
        id: Date.now(),
        date: date,
        type: type,
        exercises: exercises,
        notes: notes,
        mood: selectedMood
    };
    
    if (!sessions[currentClient]) {
        sessions[currentClient] = [];
    }
    
    sessions[currentClient].push(session);
    
    // Sort by date
    sessions[currentClient].sort((a, b) => new Date(a.date) - new Date(b.date));
    
    saveData();
    
    // Reset form
    clearForm();
    
    // Update UI
    updateClientStats();
    renderClientHistory();
    updateDashboard();
    
    showToast('Séance enregistrée avec succès !', 'success');
}

function renderProgressChart() {
    const container = document.getElementById('progressChart');
    const clientSessions = sessions[currentClient] || [];
    
    if (clientSessions.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📈</div>
                <p>Aucune donnée de progression</p>
                <small>Ajoutez des séances pour voir la progression</small>
            </div>
        `;
        return;
    }
    
    // Calculate volume progression
    const timeFilter = document.getElementById('progressTimeFilter').value;
    const days = parseInt(timeFilter);
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    
    const filteredSessions = clientSessions.filter(s => new Date(s.date) >= cutoffDate);
    
    if (filteredSessions.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📈</div>
                <p>Aucune séance sur cette période</p>
                <small>Sélectionnez une période plus longue</small>
            </div>
        `;
        return;
    }
    
    // Group by date and calculate volume
    const volumeByDate = {};
    filteredSessions.forEach(session => {
        const date = session.date;
        const volume = calculateSessionVolume(session);
        volumeByDate[date] = (volumeByDate[date] || 0) + volume;
    });
    
    // Sort dates
    const sortedDates = Object.keys(volumeByDate).sort();
    const volumes = sortedDates.map(date => volumeByDate[date]);
    
    // Find max for scaling
    const maxVolume = Math.max(...volumes, 1);
    
    // Create simple bar chart
    let chartHTML = '<div class="simple-chart">';
    sortedDates.forEach((date, index) => {
        const volume = volumeByDate[date];
        const height = (volume / maxVolume) * 100;
        const shortDate = formatDate(date);
        
        chartHTML += `
            <div class="chart-bar-wrapper">
                <div class="chart-bar" style="height: ${height}%;" title="${volume} kg - ${shortDate}"></div>
                <div class="chart-label">${shortDate}</div>
            </div>
        `;
    });
    chartHTML += '</div>';
    
    container.innerHTML = chartHTML;
}

function renderClientHistory() {
    const container = document.getElementById('clientHistory');
    const clientSessions = sessions[currentClient] || [];
    
    if (clientSessions.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📋</div>
                <p>Aucune séance enregistrée</p>
                <small>Commencez par ajouter une séance</small>
            </div>
        `;
        return;
    }
    
    // Show most recent first
    const sortedSessions = [...clientSessions].reverse();

    container.innerHTML = sortedSessions.map(session => `
        <div class="session-card">
            <div class="session-card-header">
                <span class="session-card-date">${formatDate(session.date)}</span>
                <span class="session-card-type">${TYPE_LABELS[session.type] || session.type}</span>
            </div>
            <div class="session-exercises">
                ${(session.exercises || []).map(ex => `
                    <div class="session-exercise">
                        <span class="session-exercise-name">${ex.name || 'Exercice'}</span>
                        <span class="session-exercise-details">${ex.weight || 0}kg × ${ex.reps || 0} × ${ex.sets || 0}</span>
                        ${ex.rpe ? `<span class="rpe-badge">RPE: ${ex.rpe}</span>` : ''}
                    </div>
                `).join('')}
            </div>
            ${session.notes ? `<div class="session-notes">Notes: ${session.notes}</div>` : ''}
            ${session.mood ? `<div class="session-mood">Humeur: ${MOOD_EMOJIS[session.mood] || ''}</div>` : ''}
            <div class="session-card-actions">
                <button class="session-export-btn" data-export-session="${session.id}">📤 PNG</button>
                <button class="session-delete-btn" data-delete-session="${session.id}">🗑️ Supprimer</button>
            </div>
        </div>
    `).join('');

    // Bind export / delete actions
    container.querySelectorAll('.session-export-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            exportSessionPNG(parseInt(btn.dataset.exportSession));
        });
    });
    container.querySelectorAll('.session-delete-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            deleteSession(parseInt(btn.dataset.deleteSession));
        });
    });

    setupTilt();
}

function deleteSession(sessionId) {
    if (confirm('Êtes-vous sûr de vouloir supprimer cette séance ?')) {
        sessions[currentClient] = sessions[currentClient].filter(s => s.id !== sessionId);
        saveData();
        updateClientStats();
        renderClientHistory();
        updateDashboard();
        showToast('Séance supprimée', 'success');
    }
}

// ==================== ANNOTATIONS ====================
function setupAnnotations() {
    document.getElementById('saveAnnotationsBtn').addEventListener('click', () => {
        if (currentClient) {
            annotations[currentClient] = document.getElementById('clientAnnotations').value;
            saveData();
            showToast('Annotations enregistrées !', 'success');
        }
    });
}

function loadClientAnnotations() {
    const textarea = document.getElementById('clientAnnotations');
    if (textarea) {
        textarea.value = annotations[currentClient] || '';
    }
}

// ==================== DASHBOARD ====================
function updateDashboard() {
    const totalClients = clients.length;
    let monthlySessions = 0;
    let totalVolume = 0;
    
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    
    clients.forEach(client => {
        const clientSessions = sessions[client.name] || [];
        clientSessions.forEach(session => {
            const sessionDate = new Date(session.date);
            if (sessionDate.getMonth() === currentMonth && sessionDate.getFullYear() === currentYear) {
                monthlySessions++;
            }
            totalVolume += calculateSessionVolume(session);
        });
    });
    
    document.getElementById('totalClients').textContent = totalClients;
    document.getElementById('monthlySessions').textContent = monthlySessions;
    document.getElementById('totalVolume').textContent = `${totalVolume} kg`;
    
    updateRecentActivity();
}

function updateRecentActivity() {
    const container = document.getElementById('recentActivity');
    const allSessions = [];
    
    clients.forEach(client => {
        const clientSessions = sessions[client.name] || [];
        clientSessions.forEach(session => {
            allSessions.push({
                client: client.name,
                ...session
            });
        });
    });
    
    // Sort by date, most recent first
    allSessions.sort((a, b) => new Date(b.date) - new Date(a.date));
    
    const recentSessions = allSessions.slice(0, 5);
    
    if (recentSessions.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📭</div>
                <p>Aucune activité récente</p>
                <small>Commencez par ajouter des clients et des séances</small>
            </div>
        `;
        return;
    }
    
    container.innerHTML = recentSessions.map(session => `
        <div class="activity-item">
            <div class="activity-icon">🏋️</div>
            <div class="activity-content">
                <div class="activity-title">${session.client} - ${(session.exercises || []).length} exercices</div>
                <div class="activity-time">${formatDate(session.date)}</div>
            </div>
        </div>
    `).join('');
}

// ==================== SEARCH AND FILTER ====================
function setupSearchAndFilter() {
    const searchInput = document.getElementById('clientSearch');
    const filterButtons = document.querySelectorAll('.filter-btn');
    
    let currentFilter = 'all';
    let currentSearch = '';
    
    searchInput.addEventListener('input', (e) => {
        currentSearch = e.target.value;
        renderClients(currentFilter, currentSearch);
    });
    
    filterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            filterButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.filter;
            renderClients(currentFilter, currentSearch);
        });
    });
}

// ==================== QUICK ACTIONS ====================
function setupQuickActions() {
    document.getElementById('quickSessionBtn').addEventListener('click', () => {
        if (clients.length === 0) {
            showToast('Ajoutez d\'abord un client', 'warning');
            return;
        }
        
        // Open first client or ask to select
        if (clients.length === 1) {
            openClientDetail(clients[0].name);
        } else {
            navigateTo('clients');
            showToast('Sélectionnez un client', 'info');
        }
    });
}

// ==================== NOTIFICATIONS ====================
function setupNotifications() {
    const notificationsBtn = document.getElementById('notificationsBtn');
    
    notificationsBtn.addEventListener('click', showNotificationsPanel);
    
    // Update notification count
    updateNotificationCount();
}

function showNotificationsPanel() {
    const inactiveClients = clients.filter(c => {
        const clientSessions = sessions[c.name] || [];
        if (clientSessions.length === 0) return true;
        
        const lastSession = new Date(clientSessions[clientSessions.length - 1].date);
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        
        return lastSession < weekAgo;
    });
    
    if (inactiveClients.length === 0) {
        showToast('Tous vos clients sont actifs ! 🎉', 'success');
        return;
    }
    
    let message = `Clients inactifs depuis 7+ jours :\n`;
    inactiveClients.forEach(c => {
        const clientSessions = sessions[c.name] || [];
        const lastSession = clientSessions.length > 0 
            ? formatDate(clientSessions[clientSessions.length - 1].date)
            : 'Jamais';
        message += `• ${c.name} (dernière séance: ${lastSession})\n`;
    });
    
    alert(message);
}

function updateNotificationCount() {
    const badge = document.getElementById('notificationsBtn').querySelector('.badge');
    const count = clients.filter(c => {
        const clientSessions = sessions[c.name] || [];
        if (clientSessions.length === 0) return true;
        
        const lastSession = new Date(clientSessions[clientSessions.length - 1].date);
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        
        return lastSession < weekAgo;
    }).length;
    
    badge.textContent = count;
    badge.classList.toggle('hidden', count === 0);
}

// ==================== TOAST NOTIFICATIONS ====================
function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icons = {
        'success': '✅',
        'error': '❌',
        'warning': '⚠️',
        'info': 'ℹ️'
    };
    
    toast.innerHTML = `
        <span class="toast-icon">${icons[type]}</span>
        <span class="toast-message">${message}</span>
        <button class="toast-close">×</button>
    `;
    
    toast.querySelector('.toast-close').addEventListener('click', () => {
        toast.style.animation = 'slideOut 0.3s ease forwards';
        setTimeout(() => toast.remove(), 300);
    });
    
    container.appendChild(toast);
    
    // Auto remove after 4 seconds
    setTimeout(() => {
        if (toast.parentElement) {
            toast.style.animation = 'slideOut 0.3s ease forwards';
            setTimeout(() => toast.remove(), 300);
        }
    }, 4000);
}

// ==================== EXPORT CLIENT SESSIONS (PNG) ====================
function exportClientSessions(clientName) {
    const clientSessions = sessions[clientName] || [];
    if (clientSessions.length === 0) {
        showToast('Aucune séance à exporter pour ce client', 'warning');
        return;
    }
    const canvas = buildClientReportCanvas(clientName);
    const filename = `rapport_${clientName.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.png`;
    downloadCanvas(canvas, filename);
    showToast('Rapport exporté en PNG ! 📸', 'success');
}

function exportSessionPNG(sessionId) {
    const clientSessions = sessions[currentClient] || [];
    const session = clientSessions.find(s => s.id === sessionId);
    if (!session) return;

    const canvas = buildSessionCanvas(session, currentClient);
    const filename = `seance_${currentClient.replace(/\s+/g, '_')}_${session.date}.png`;
    downloadCanvas(canvas, filename);
    showToast('Séance exportée en PNG ! 📸', 'success');
}

function downloadCanvas(canvas, filename) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    link.click();
}

// ---- Canvas drawing helpers ----
function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function truncateText(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let truncated = text;
    while (truncated.length > 1 && ctx.measureText(truncated + '…').width > maxWidth) {
        truncated = truncated.slice(0, -1);
    }
    return truncated + '…';
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    let currentY = y;
    const lines = [];
    for (const word of words) {
        const test = line ? line + ' ' + word : word;
        if (ctx.measureText(test).width > maxWidth && line) {
            lines.push(line);
            line = word;
        } else {
            line = test;
        }
    }
    if (line) lines.push(line);
    return lines;
}

const TYPE_LABELS = {
    'force': 'Force',
    'hypertrophie': 'Hypertrophie',
    'endurance': 'Endurance',
    'cardio': 'Cardio'
};

const MOOD_EMOJIS = {
    'great': '😄',
    'good': '🙂',
    'neutral': '😐',
    'bad': '😕',
    'terrible': '😢'
};

const TYPE_COLORS = {
    'force': '#722F37',
    'hypertrophie': '#E91E63',
    'endurance': '#2196F3',
    'cardio': '#FF9800'
};

function drawReportBackground(ctx, W, H) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#170b10');
    bg.addColorStop(0.45, '#2e1520');
    bg.addColorStop(1, '#1c0f16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Decorative glows
    const glow1 = ctx.createRadialGradient(W * 0.85, H * 0.1, 0, W * 0.85, H * 0.1, 320);
    glow1.addColorStop(0, 'rgba(233, 30, 99, 0.28)');
    glow1.addColorStop(1, 'rgba(233, 30, 99, 0)');
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, W, H);

    const glow2 = ctx.createRadialGradient(W * 0.08, H * 0.95, 0, W * 0.08, H * 0.95, 340);
    glow2.addColorStop(0, 'rgba(114, 47, 55, 0.35)');
    glow2.addColorStop(1, 'rgba(114, 47, 55, 0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, W, H);
}

function drawReportHeader(ctx, W, clientName, session, goal, volume) {
    const pad = 80;
    // Logo
    ctx.fillStyle = '#fff';
    ctx.font = '800 44px -apple-system, "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('YujiroGrind', pad, 110);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '600 15px -apple-system, "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('PREMIUM COACHING', pad, 136);

    // Badge date (top right)
    ctx.font = '600 17px -apple-system, "Helvetica Neue", Arial, sans-serif';
    const dateText = formatDate(session.date);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(dateText, W - pad, 110);
    ctx.textAlign = 'left';

    // Divider
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(pad, 165, W - pad * 2, 2);

    // Client name + goal
    ctx.fillStyle = '#fff';
    ctx.font = '800 52px -apple-system, "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(clientName, pad, 240);

    const goalLabels = {
        'force': 'Prise de force',
        'hypertrophie': 'Hypertrophie',
        'mass': 'Prise de masse',
        'seche': 'Sèche',
        'perte': 'Perte de poids',
        'sante': 'Santé et forme'
    };
    if (goal) {
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.font = '600 18px -apple-system, "Helvetica Neue", Arial, sans-serif';
        ctx.fillText('Objectif : ' + truncateText(ctx, goalLabels[goal] || goal, 500), pad, 278);
    }

    // Info chips row
    let chipX = pad;
    const chips = [
        { icon: '🏋️', text: TYPE_LABELS[session.type] || session.type },
        { icon: '⚡', text: `${volume.toLocaleString('fr-FR')} kg` },
        { icon: '📋', text: `${(session.exercises || []).length} exercices` }
    ];
    if (session.mood) {
        chips.push({ icon: MOOD_EMOJIS[session.mood] || '😐', text: 'Humeur' });
    }
    chips.forEach(chip => {
        ctx.font = '600 16px -apple-system, "Helvetica Neue", Arial, sans-serif';
        const iconW = ctx.measureText(chip.icon).width;
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fillText(chip.icon, chipX, 336);
        const textW = ctx.measureText(chip.text).width;
        const chipW = iconW + textW + 60;
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 1.5;
        roundRect(ctx, chipX - 18, 306, chipW + 24, 46, 23);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillText(chip.text, chipX + iconW + 22, 336);
        chipX += chipW + 34;
    });
}

function drawExerciseTable(ctx, W, session) {
    const pad = 80;
    let y = 400;

    // Table header
    ctx.fillStyle = '#722F37';
    roundRect(ctx, pad, y, W - pad * 2, 56, 14);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 16px -apple-system, "Helvetica Neue", Arial, sans-serif';
    const cols = [
        { label: 'EXERCICE', x: pad + 28, w: 420 },
        { label: 'SÉRIES', x: pad + 448, w: 90 },
        { label: 'REPS', x: pad + 538, w: 90 },
        { label: 'POIDS', x: pad + 628, w: 110 },
        { label: 'RPE', x: pad + 738, w: 80 },
        { label: 'VOLUME', x: pad + 818, w: 160 }
    ];
    cols.forEach(c => {
        ctx.fillText(c.label, c.x, y + 36);
    });
    y += 56;

    // Rows
    (session.exercises || []).forEach((ex, i) => {
        if (i % 2 === 1) {
            ctx.fillStyle = 'rgba(255,255,255,0.05)';
            roundRect(ctx, pad, y, W - pad * 2, 78, 10);
            ctx.fill();
        }
        ctx.fillStyle = '#fff';
        ctx.font = '600 20px -apple-system, "Helvetica Neue", Arial, sans-serif';
        const exVolume = (ex.weight * ex.reps * ex.sets);
        ctx.fillText(truncateText(ctx, ex.name, 400), cols[0].x, y + 46);
        ctx.font = '500 18px -apple-system, "Helvetica Neue", Arial, sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillText(String(ex.sets), cols[1].x, y + 46);
        ctx.fillText(String(ex.reps), cols[2].x, y + 46);
        ctx.fillText(ex.weight + ' kg', cols[3].x, y + 46);
        ctx.fillText(ex.rpe ? String(ex.rpe) : '—', cols[4].x, y + 46);
        ctx.fillStyle = '#F48FB1';
        ctx.font = '700 19px -apple-system, "Helvetica Neue", Arial, sans-serif';
        ctx.fillText(exVolume.toLocaleString('fr-FR') + ' kg', cols[5].x, y + 46);
        y += 78;
    });

    return y;
}

function drawVolumeBar(ctx, W, y, volume) {
    const pad = 80;
    const gradient = ctx.createLinearGradient(pad, 0, W - pad, 0);
    gradient.addColorStop(0, '#722F37');
    gradient.addColorStop(1, '#E91E63');
    ctx.fillStyle = gradient;
    roundRect(ctx, pad, y, W - pad * 2, 96, 18);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '600 16px -apple-system, "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('VOLUME TOTAL DE LA SÉANCE', pad + 28, y + 34);
    ctx.fillStyle = '#fff';
    ctx.font = '800 40px -apple-system, "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(volume.toLocaleString('fr-FR') + ' kg', pad + 28, y + 76);
    ctx.textAlign = 'right';
    ctx.font = '800 64px -apple-system, "Helvetica Neue", Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillText('⚡', W - pad - 24, y + 78);
    ctx.textAlign = 'left';
}

function buildSessionCanvas(session, clientName) {
    const W = 1080;
    const pad = 80;
    const client = clients.find(c => c.name === clientName);
    const volume = calculateSessionVolume(session);

    let H = 620; // header + chips
    H += 56 + (session.exercises || []).length * 78; // table
    H += 40 + 96; // volume bar
    if (session.notes) {
        H += 40 + 70; // notes panel (reserve; lines drawn clipped)
    }
    H += 150; // footer
    H = Math.max(1150, H);

    const scale = H > 5000 ? 1.5 : 2;
    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = H * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    drawReportBackground(ctx, W, H);
    drawReportHeader(ctx, W, clientName, session, client ? client.goal : '', volume);

    let y = drawExerciseTable(ctx, W, session);
    y += 40;
    drawVolumeBar(ctx, W, y, volume);
    y += 96 + 40;

    if (session.notes) {
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        roundRect(ctx, pad, y, W - pad * 2, 140, 14);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.font = '600 14px -apple-system, "Helvetica Neue", Arial, sans-serif';
        ctx.fillText('NOTES DU COACH', pad + 26, y + 34);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '400 18px -apple-system, "Helvetica Neue", Arial, sans-serif';
        const lines = wrapText(ctx, session.notes, pad + 26, y + 74, W - pad * 2 - 52, 28);
        const visible = lines.slice(0, 3);
        visible.forEach((line, i) => {
            const isLast = i === visible.length - 1;
            ctx.fillText(isLast && lines.length > visible.length ? line + ' …' : line, pad + 26, y + 74 + i * 28);
        });
        y += 140 + 40;
    }

    // Footer
    const now = new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.font = '500 15px -apple-system, "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(`Généré le ${now} — YujiroGrind Premium Coaching`, pad, H - 56);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillText('💪', W - pad, H - 56);
    ctx.textAlign = 'left';

    return canvas;
}

function buildClientReportCanvas(clientName) {
    const W = 1080;
    const pad = 80;
    const client = clients.find(c => c.name === clientName);
    const clientSessions = (sessions[clientName] || []).slice().sort((a, b) => new Date(a.date) - new Date(b.date));
    const shown = clientSessions.slice(-30);
    const truncated = clientSessions.length > shown.length;
    const totalVolume = calculateTotalVolume(clientSessions);

    // Height estimation
    let H = 380;
    shown.forEach(s => {
        H += 210 + s.exercises.length * 44;
        if (s.notes) H += 30;
    });
    if (truncated) H += 70;
    H += 170;

    const scale = H > 8000 ? 1 : H > 5000 ? 1.5 : 2;
    const canvas = document.createElement('canvas');
    canvas.width = W * scale;
    canvas.height = H * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    drawReportBackground(ctx, W, H);

    // Report header
    ctx.fillStyle = '#fff';
    ctx.font = '800 44px -apple-system, "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('YujiroGrind', pad, 100);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '600 15px -apple-system, "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('RAPPORT DE PROGRESSION', pad, 126);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '600 17px -apple-system, "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(new Date().toLocaleDateString('fr-FR'), W - pad, 100);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(pad, 150, W - pad * 2, 2);

    // Client identity + key numbers
    ctx.fillStyle = '#fff';
    ctx.font = '800 48px -apple-system, "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(clientName, pad, 220);
    const goalLabels = {
        'force': 'Prise de force',
        'hypertrophie': 'Hypertrophie',
        'mass': 'Prise de masse',
        'seche': 'Sèche',
        'perte': 'Perte de poids',
        'sante': 'Santé et forme'
    };
    if (client && client.goal) {
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.font = '600 18px -apple-system, "Helvetica Neue", Arial, sans-serif';
        ctx.fillText('Objectif : ' + truncateText(ctx, goalLabels[client.goal] || client.goal, 500), pad, 254);
    }

    const streak = calculateStreak(clientSessions);
    const statsRow = [
        { label: 'SÉANCES', value: String(clientSessions.length) },
        { label: 'VOLUME TOTAL', value: totalVolume.toLocaleString('fr-FR') + ' kg' },
        { label: 'SÉRIE ACTUELLE', value: streak + ' j' }
    ];
    let sx = pad;
    statsRow.forEach(s => {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        roundRect(ctx, sx, 285, 250, 78, 14);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '800 24px -apple-system, "Helvetica Neue", Arial, sans-serif';
        ctx.fillText(s.value, sx + 20, 322);
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.font = '600 12px -apple-system, "Helvetica Neue", Arial, sans-serif';
        ctx.fillText(s.label, sx + 20, 346);
        sx += 274;
    });

    let y = 410;
    const firstShownIndex = clientSessions.length - shown.length + 1;
    shown.forEach((session, index) => {
        // Session block
        const exCount = (session.exercises || []).length;
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        roundRect(ctx, pad, y, W - pad * 2, 150 + exCount * 44, 16);
        ctx.fill();
        ctx.fillStyle = '#F48FB1';
        ctx.font = '800 20px -apple-system, "Helvetica Neue", Arial, sans-serif';
        ctx.fillText(`SÉANCE ${firstShownIndex + index}`, pad + 24, y + 38);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '600 17px -apple-system, "Helvetica Neue", Arial, sans-serif';
        const meta = [formatDate(session.date), TYPE_LABELS[session.type] || session.type];
        if (session.mood) meta.push(MOOD_EMOJIS[session.mood]);
        ctx.fillText(meta.join('  •  '), pad + 180, y + 38);
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillText(calculateSessionVolume(session).toLocaleString('fr-FR') + ' kg', W - pad - 24, y + 38);
        ctx.textAlign = 'left';

        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(pad + 24, y + 52, W - pad * 2 - 48, 1);

        let ey = y + 78;
        (session.exercises || []).forEach(ex => {
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.font = '500 17px -apple-system, "Helvetica Neue", Arial, sans-serif';
            ctx.fillText('• ' + truncateText(ctx, ex.name, 500), pad + 24, ey);
            ctx.textAlign = 'right';
            ctx.fillStyle = 'rgba(255,255,255,0.7)';
            let details = `${ex.weight} kg × ${ex.reps} × ${ex.sets}`;
            if (ex.rpe) details += `  (RPE ${ex.rpe})`;
            ctx.fillText(details, W - pad - 24, ey);
            ctx.textAlign = 'left';
            ey += 44;
        });

        if (session.notes) {
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.font = 'italic 500 15px -apple-system, "Helvetica Neue", Arial, sans-serif';
            ctx.fillText('“' + session.notes.slice(0, 90) + (session.notes.length > 90 ? '…' : '') + '”', pad + 24, ey + 6);
        }

        y += 150 + exCount * 44 + 26;
        if (session.notes) y += 30;
    });

    if (truncated) {
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.font = '600 15px -apple-system, "Helvetica Neue", Arial, sans-serif';
        ctx.fillText(`… et ${clientSessions.length - shown.length} autres séances (export limité aux 30 dernières)`, pad, y + 20);
        y += 40;
    }

    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.font = '500 15px -apple-system, "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(`Rapport complet généré par YujiroGrind Premium Coaching`, pad, y + 40);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillText('💪', W - pad, y + 40);
    ctx.textAlign = 'left';

    return canvas;
}

// ==================== STATS PAGE ====================
function renderStatsPage() {
    const selector = document.getElementById('statsClientSelector');
    const content = document.getElementById('statsContent');

    try {
        // Sanitize: keep only valid client records
        const validClients = clients.filter(c => c && typeof c === 'object');

        if (validClients.length === 0) {
            selector.innerHTML = '';
            content.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">📊</div>
                    <p>Aucune statistique à afficher</p>
                    <small>Ajoutez d'abord un client et des séances</small>
                </div>
            `;
            return;
        }

        if (!statsSelectedClient || !validClients.some(c => c.name === statsSelectedClient)) {
            statsSelectedClient = validClients[0].name || 'Client sans nom';
        }

        // Client chips
        selector.innerHTML = '';
        const chipsWrap = document.createElement('div');
        chipsWrap.className = 'stats-chips';
        validClients.forEach(client => {
            const name = client.name || 'Client sans nom';
            const chip = document.createElement('button');
            chip.className = 'stats-chip' + (name === statsSelectedClient ? ' active' : '');
            const initials = name.split(' ').map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() || '?';
            chip.innerHTML = `<span class="chip-avatar">${initials}</span><span>${escapeHtml(name)}</span>`;
            chip.addEventListener('click', () => {
                statsSelectedClient = name;
                renderStatsPage();
            });
            chipsWrap.appendChild(chip);
        });
        selector.appendChild(chipsWrap);

        content.innerHTML = buildStatsHTML(statsSelectedClient);
        drawVolumeChart(statsSelectedClient);
        drawTypeDonut(statsSelectedClient);
        animateCountUps(content);
        setupTilt();
    } catch (err) {
        console.error('Erreur page Stats:', err);
        content.innerHTML = `
            <div class="stats-error-banner">
                <div class="stats-error-icon">⚠️</div>
                <div>
                    <strong>Impossible d'afficher les statistiques</strong>
                    <div class="stats-error-msg">${escapeHtml(err.message)}</div>
                    <small>Vos données contiennent peut-être une entrée incomplète. Ajoutez un client ou une séance pour réparer.</small>
                </div>
            </div>
        `;
    }
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function computeClientStats(clientName) {
    const rawSessions = sessions[clientName];
    const clientSessions = (Array.isArray(rawSessions) ? rawSessions : []).slice().sort((a, b) => new Date(a.date) - new Date(b.date));
    const totalSessions = clientSessions.length;
    const totalVolume = calculateTotalVolume(clientSessions);
    const avgVolume = totalSessions > 0 ? Math.round(totalVolume / totalSessions) : 0;
    const streak = calculateStreak(clientSessions);

    let bestSession = null;
    let rpeSum = 0, rpeCount = 0;
    const typeCounts = {};
    const moodCounts = {};
    const prMap = {};
    const exerciseVolumeMap = {};

    clientSessions.forEach(session => {
        const vol = calculateSessionVolume(session);
        if (!bestSession || vol > bestSession.volume) {
            bestSession = { volume: vol, date: session.date, count: (session.exercises || []).length };
        }
        typeCounts[session.type] = (typeCounts[session.type] || 0) + 1;
        if (session.mood) moodCounts[session.mood] = (moodCounts[session.mood] || 0) + 1;

        (session.exercises || []).forEach(ex => {
            if (ex.rpe) {
                rpeSum += ex.rpe;
                rpeCount++;
            }
            if (!prMap[ex.name] || ex.weight > prMap[ex.name].weight) {
                prMap[ex.name] = { weight: ex.weight, date: session.date, reps: ex.reps };
            }
            const exVol = (ex.weight || 0) * (ex.reps || 0) * (ex.sets || 0);
            exerciseVolumeMap[ex.name] = (exerciseVolumeMap[ex.name] || 0) + exVol;
        });
    });

    const avgRpe = rpeCount > 0 ? (rpeSum / rpeCount) : null;

    // Frequency: sessions per week over the span
    let freqPerWeek = 0;
    if (totalSessions > 0) {
        const first = new Date(clientSessions[0].date);
        const last = new Date(clientSessions[totalSessions - 1].date);
        const days = Math.max(1, Math.round((last - first) / 86400000));
        freqPerWeek = Math.round((totalSessions / Math.max(1, days / 7)) * 10) / 10;
    }

    const prList = Object.entries(prMap)
        .map(([name, pr]) => ({ name, ...pr }))
        .sort((a, b) => b.weight - a.weight)
        .slice(0, 5);

    const topExercises = Object.entries(exerciseVolumeMap)
        .map(([name, volume]) => ({ name, volume }))
        .sort((a, b) => b.volume - a.volume)
        .slice(0, 5);

    const lastSessionDate = totalSessions > 0 ? clientSessions[totalSessions - 1].date : null;

    return {
        clientSessions, totalSessions, totalVolume, avgVolume, streak,
        bestSession, avgRpe, freqPerWeek, typeCounts, moodCounts,
        prList, topExercises, lastSessionDate
    };
}

function buildStatsHTML(clientName) {
    const s = computeClientStats(clientName);
    const bestSession = s.bestSession;

    if (s.totalSessions === 0) {
        return `
            <div class="empty-state">
                <div class="empty-icon">📈</div>
                <p>Aucune séance pour ${clientName}</p>
                <small>Ajoutez des séances pour générer des statistiques détaillées</small>
            </div>
        `;
    }

    const bestBlock = bestSession ? `
        <div class="stats-best-session">
            <h4>🏆 Meilleure séance</h4>
            <p><strong>${bestSession.volume.toLocaleString('fr-FR')} kg</strong> le ${formatDate(bestSession.date)} · ${bestSession.count} exercices</p>
        </div>
    ` : '';

    return `
        <div class="stats-overview-grid">
            <div class="stats-stat-card tilt-3d">
                <div class="stat-icon">🏋️</div>
                <div class="stats-stat-value count-up" data-target="${s.totalSessions}"></div>
                <div class="stats-stat-label">Séances totales</div>
            </div>
            <div class="stats-stat-card tilt-3d">
                <div class="stat-icon">⚡</div>
                <div class="stats-stat-value count-up" data-target="${s.totalVolume}" data-suffix=" kg"></div>
                <div class="stats-stat-label">Volume total</div>
            </div>
            <div class="stats-stat-card tilt-3d">
                <div class="stat-icon">📊</div>
                <div class="stats-stat-value count-up" data-target="${s.avgVolume}" data-suffix=" kg"></div>
                <div class="stats-stat-label">Volume moyen / séance</div>
            </div>
            <div class="stats-stat-card tilt-3d">
                <div class="stat-icon">🔥</div>
                <div class="stats-stat-value count-up" data-target="${s.streak}" data-suffix=" j"></div>
                <div class="stats-stat-label">Série actuelle</div>
            </div>
            <div class="stats-stat-card tilt-3d">
                <div class="stat-icon">🎯</div>
                <div class="stats-stat-value count-up" data-target="${s.avgRpe || 0}" data-decimals="1"></div>
                <div class="stats-stat-label">RPE moyen</div>
            </div>
            <div class="stats-stat-card tilt-3d">
                <div class="stat-icon">📅</div>
                <div class="stats-stat-value count-up" data-target="${s.freqPerWeek}" data-decimals="1" data-suffix="/sem"></div>
                <div class="stats-stat-label">Fréquence d'entraînement</div>
                <div class="stats-stat-sub">dernière séance : ${formatDate(s.lastSessionDate)}</div>
            </div>
        </div>

        ${bestBlock}

        <div class="stats-charts-grid">
            <div class="chart-card">
                <h3>📈 Volume par séance</h3>
                <div class="chart-canvas-wrap"><canvas id="volumeChart"></canvas></div>
            </div>
            <div class="chart-card">
                <h3>🍩 Répartition des types</h3>
                <div class="donut-wrap">
                    <canvas id="typeDonut"></canvas>
                    <div class="donut-legend" id="typeLegend"></div>
                </div>
            </div>
        </div>

        <div class="stats-lists-grid">
            <div class="chart-card">
                <h3>🏆 Records personnels</h3>
                <div class="pr-list">
                    ${s.prList.length ? s.prList.map((pr, i) => `
                        <div class="pr-row">
                            <div class="pr-rank">${i + 1}</div>
                            <div class="pr-name">${pr.name}</div>
                            <div class="pr-weight">${pr.weight} kg</div>
                            <div class="pr-date">${formatDate(pr.date)}</div>
                        </div>
                    `).join('') : `<div class="empty-state" style="padding: 1rem;"><small>Aucun exercice enregistré</small></div>`}
                </div>
            </div>
            <div class="chart-card">
                <h3>💪 Top exercices (volume)</h3>
                ${s.topExercises.length ? s.topExercises.map(ex => {
                    const maxVol = s.topExercises[0].volume;
                    const pct = Math.max(4, Math.round((ex.volume / maxVol) * 100));
                    return `
                        <div class="ex-bar-row">
                            <span class="ex-bar-name">${ex.name}</span>
                            <div class="ex-bar-track"><div class="ex-bar-fill" data-pct="${pct}"></div></div>
                            <span class="ex-bar-val">${ex.volume.toLocaleString('fr-FR')} kg</span>
                        </div>
                    `;
                }).join('') : `<div class="empty-state" style="padding: 1rem;"><small>Aucune donnée</small></div>`}
            </div>
            <div class="chart-card">
                <h3>😊 Humeur moyenne</h3>
                <div class="mood-stats">
                    ${['great', 'good', 'neutral', 'bad', 'terrible'].map(m => {
                        const count = s.moodCounts[m] || 0;
                        const pct = s.totalSessions > 0 ? Math.round((count / s.totalSessions) * 100) : 0;
                        return `
                            <div class="mood-row">
                                <span class="mood-emoji">${MOOD_EMOJIS[m]}</span>
                                <span class="mood-label">${moodLabel(m)}</span>
                                <div class="ex-bar-track" style="flex:1;"><div class="ex-bar-fill mood" data-pct="${pct}" style="background: linear-gradient(90deg, var(--accent-light), var(--accent));"></div></div>
                                <span class="mood-count">${count}</span>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        </div>
    `;
}

function moodLabel(mood) {
    const labels = {
        'great': 'Excellent',
        'good': 'Bien',
        'neutral': 'Neutre',
        'bad': 'Difficile',
        'terrible': 'Très dur'
    };
    return labels[mood] || mood;
}

function animateCountUps(container) {
    container.querySelectorAll('.count-up').forEach(el => {
        const target = parseFloat(el.dataset.target);
        const suffix = el.dataset.suffix || '';
        const decimals = el.dataset.decimals ? parseInt(el.dataset.decimals) : 0;
        const duration = 900;
        const start = performance.now();
        function tick(now) {
            const p = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - p, 3);
            const value = target * eased;
            el.textContent = value.toLocaleString('fr-FR', { maximumFractionDigits: decimals }) + suffix;
            if (p < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
    });

    // Animate exercise bars
    requestAnimationFrame(() => {
        container.querySelectorAll('.ex-bar-fill[data-pct]').forEach(bar => {
            bar.style.width = bar.dataset.pct + '%';
        });
    });
}

// ---- Charts ----
function getCanvasCtx(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = rect.width > 0 ? rect.width : 300;
    const h = rect.height > 0 ? rect.height : 200;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    return { ctx, w, h };
}

function drawVolumeChart(clientName) {
    const canvas = document.getElementById('volumeChart');
    if (!canvas) return;
    const rawSessions = sessions[clientName];
    const clientSessions = (Array.isArray(rawSessions) ? rawSessions : []).slice().sort((a, b) => new Date(a.date) - new Date(b.date));
    const { ctx, w, h } = getCanvasCtx(canvas);
    const pad = { l: 56, r: 16, t: 16, b: 36 };
    const plotW = w - pad.l - pad.r;
    const plotH = h - pad.t - pad.b;

    ctx.clearRect(0, 0, w, h);

    if (clientSessions.length === 0) {
        ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--text-tertiary') || '#999';
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Aucune donnée', w / 2, h / 2);
        ctx.textAlign = 'left';
        return;
    }

    const volumes = clientSessions.map(calculateSessionVolume);
    const maxVol = Math.max(...volumes, 1);
    const niceMax = Math.ceil(maxVol / 1000) * 1000 || maxVol;

    const textColor = getComputedStyle(document.body).getPropertyValue('--text-secondary').trim() || '#666';
    const primaryColor = getComputedStyle(document.body).getPropertyValue('--primary').trim() || '#722F37';
    const accentColor = getComputedStyle(document.body).getPropertyValue('--accent').trim() || '#E91E63';

    // Grid + Y labels
    ctx.font = '11px sans-serif';
    ctx.fillStyle = textColor;
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
        const y = pad.t + plotH - (i / 4) * plotH;
        const val = Math.round((niceMax * i) / 4);
        ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue('--border').trim() || '#e0e0e0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad.l, y);
        ctx.lineTo(w - pad.r, y);
        ctx.stroke();
        ctx.fillText(val.toLocaleString('fr-FR'), pad.l - 8, y + 4);
    }
    ctx.textAlign = 'left';

    // Area + line
    const points = volumes.map((v, i) => ({
        x: pad.l + (i / Math.max(1, volumes.length - 1)) * plotW,
        y: pad.t + plotH - (v / niceMax) * plotH
    }));

    if (points.length > 1) {
        const gradient = ctx.createLinearGradient(0, pad.t, 0, pad.t + plotH);
        gradient.addColorStop(0, primaryColor + '55');
        gradient.addColorStop(1, primaryColor + '00');
        ctx.beginPath();
        ctx.moveTo(points[0].x, pad.t + plotH);
        points.forEach(p => ctx.lineTo(p.x, p.y));
        ctx.lineTo(points[points.length - 1].x, pad.t + plotH);
        ctx.closePath();
        ctx.fillStyle = gradient;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        points.forEach(p => ctx.lineTo(p.x, p.y));
        ctx.strokeStyle = primaryColor;
        ctx.lineWidth = 2.5;
        ctx.lineJoin = 'round';
        ctx.stroke();

        // Points
        points.forEach((p, i) => {
            ctx.beginPath();
            ctx.arc(p.x, p.y, i === points.length - 1 ? 5 : 3.5, 0, Math.PI * 2);
            ctx.fillStyle = i === points.length - 1 ? accentColor : primaryColor;
            ctx.fill();
        });

        // X labels (sparse)
        ctx.font = '11px sans-serif';
        ctx.fillStyle = textColor;
        const step = Math.max(1, Math.ceil(points.length / 6));
        points.forEach((p, i) => {
            if (i % step === 0 || i === points.length - 1) {
                ctx.textAlign = 'center';
                ctx.fillText(formatDate(clientSessions[i].date), p.x, h - 12);
                ctx.textAlign = 'left';
            }
        });
    } else {
        // Single point: draw a bar
        ctx.fillStyle = primaryColor;
        roundRect(ctx, points[0].x - 10, points[0].y, 20, pad.t + plotH - points[0].y, 6);
        ctx.fill();
    }
}

function drawTypeDonut(clientName) {
    const canvas = document.getElementById('typeDonut');
    if (!canvas) return;
    const s = computeClientStats(clientName);
    const { ctx, w, h } = getCanvasCtx(canvas);

    ctx.clearRect(0, 0, w, h);

    const entries = Object.entries(s.typeCounts).filter(([, count]) => count > 0);
    const total = entries.reduce((sum, [, count]) => sum + count, 0);

    const legend = document.getElementById('typeLegend');

    if (entries.length === 0) {
        legend.innerHTML = '<div class="empty-state" style="padding: 0.5rem;"><small>Aucune donnée</small></div>';
        return;
    }

    const cx = w / 2, cy = h / 2;
    const radius = Math.min(w, h) / 2 - 8;
    const thickness = Math.max(24, Math.min(radius * 0.55, radius * 0.85));
    const textColor = getComputedStyle(document.body).getPropertyValue('--text-secondary').trim() || '#666';
    const borderColor = getComputedStyle(document.body).getPropertyValue('--border').trim() || '#e0e0e0';

    if (radius - thickness < 4) {
        ctx.fillStyle = textColor;
        ctx.font = '13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Espace insuffisant', cx, cy);
        ctx.textAlign = 'left';
        return;
    }

    let angle = -Math.PI / 2;
    entries.forEach(([type, count]) => {
        const slice = (count / total) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, angle, angle + slice);
        ctx.arc(cx, cy, radius - thickness, angle + slice, angle, true);
        ctx.closePath();
        ctx.fillStyle = TYPE_COLORS[type] || '#722F37';
        ctx.fill();
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = 1;
        ctx.stroke();
        angle += slice;
    });

    // Center text
    ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--text-primary').trim() || '#1a1a1a';
    ctx.font = '800 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(total), cx, cy - 2);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = textColor;
    ctx.fillText('séances', cx, cy + 16);
    ctx.textAlign = 'left';

    legend.innerHTML = entries.map(([type, count]) => `
        <div class="legend-row">
            <span class="legend-dot" style="background: ${TYPE_COLORS[type] || '#722F37'};"></span>
            <span class="legend-name">${TYPE_LABELS[type] || type}</span>
            <span class="legend-count">${count}</span>
        </div>
    `).join('');
}

// ==================== 3D TILT EFFECT ====================
function setupTilt() {
    document.querySelectorAll('.tilt-3d:not([data-tilt-bound])').forEach(card => {
        card.dataset.tiltBound = 'true';
        card.addEventListener('mousemove', (e) => {
            const rect = card.getBoundingClientRect();
            const x = (e.clientX - rect.left) / rect.width - 0.5;
            const y = (e.clientY - rect.top) / rect.height - 0.5;
            card.style.transform = `perspective(900px) rotateY(${(x * 10).toFixed(2)}deg) rotateX(${(-y * 10).toFixed(2)}deg) translateY(-3px)`;
        });
        card.addEventListener('mouseleave', () => {
            card.style.transform = '';
        });
    });
}

// ==================== UTILITY FUNCTIONS ====================
function calculateSessionVolume(session) {
    if (!session || !Array.isArray(session.exercises)) return 0;
    return session.exercises.reduce((total, ex) => {
        return total + ((ex.weight || 0) * (ex.reps || 0) * (ex.sets || 0));
    }, 0);
}

function calculateTotalVolume(clientSessions) {
    return clientSessions.reduce((total, session) => {
        return total + calculateSessionVolume(session);
    }, 0);
}

function formatDate(dateString) {
    const options = { day: '2-digit', month: '2-digit', year: 'numeric' };
    return new Date(dateString).toLocaleDateString('fr-FR', options);
}

function toLocalDateString(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function setDefaultDate() {
    const today = toLocalDateString(new Date());
    const dateInput = document.getElementById('sessionDate');
    if (dateInput) {
        dateInput.value = today;
    }
}

function saveData() {
    localStorage.setItem('yujirogrind_clients', JSON.stringify(clients));
    localStorage.setItem('yujirogrind_sessions', JSON.stringify(sessions));
    localStorage.setItem('yujirogrind_annotations', JSON.stringify(annotations));
    updateNotificationCount();
}