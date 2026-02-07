class TaskManager {
    constructor() {
        this.tasks = this.loadTasks();
        this.draggedTask = null;
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.renderAllTasks();
        this.updateStats();
        this.loadTheme();
    }

    // Event Listeners
    setupEventListeners() {
        // Form submission
        const form = document.getElementById('addTaskForm');
        form.addEventListener('submit', (e) => this.handleAddTask(e));

        // Theme toggle
        const themeToggle = document.getElementById('themeToggle');
        themeToggle.addEventListener('click', () => this.toggleTheme());

        // Drag and drop for all task lists
        const taskLists = document.querySelectorAll('.task-list');
        taskLists.forEach(list => {
            list.addEventListener('dragover', (e) => this.handleDragOver(e));
            list.addEventListener('drop', (e) => this.handleDrop(e));
            list.addEventListener('dragleave', (e) => this.handleDragLeave(e));
        });
    }

    // Add new task
    handleAddTask(e) {
        e.preventDefault();
        
        const titleInput = document.getElementById('taskTitle');
        const prioritySelect = document.getElementById('taskPriority');
        
        const title = titleInput.value.trim();
        const priority = prioritySelect.value;

        if (!title) return;

        const task = {
            id: Date.now(),
            title: title,
            priority: priority,
            status: 'pending',
            createdAt: new Date().toISOString()
        };

        this.tasks.push(task);
        this.saveTasks();
        this.renderTask(task);
        this.updateStats();
        
        // Reset form
        titleInput.value = '';
        prioritySelect.value = 'medium';
        
        // Add pulse animation to stats
        this.pulseStats();
    }

    // Render single task
    renderTask(task) {
        const taskCard = document.createElement('div');
        taskCard.className = `task-card priority-${task.priority}`;
        taskCard.draggable = true;
        taskCard.dataset.taskId = task.id;

        const timeAgo = this.getTimeAgo(new Date(task.createdAt));

        taskCard.innerHTML = `
            <div class="task-header">
                <h4 class="task-title">${this.escapeHtml(task.title)}</h4>
                <div class="task-actions">
                    <button class="task-btn delete-btn" onclick="taskManager.deleteTask(${task.id})" title="Delete">
                        🗑️
                    </button>
                </div>
            </div>
            <div class="task-meta">
                <span class="task-priority ${task.priority}">
                    ${this.getPriorityLabel(task.priority)}
                </span>
                <span class="task-time">${timeAgo}</span>
            </div>
        `;

        // Drag events
        taskCard.addEventListener('dragstart', (e) => this.handleDragStart(e));
        taskCard.addEventListener('dragend', (e) => this.handleDragEnd(e));

        const listId = `${task.status}List`;
        const list = document.getElementById(listId);
        list.appendChild(taskCard);

        this.updateColumnCount(task.status);
    }

    // Render all tasks
    renderAllTasks() {
        // Clear all lists
        ['pending', 'progress', 'completed'].forEach(status => {
            const list = document.getElementById(`${status}List`);
            list.innerHTML = '';
        });

        // Render tasks
        this.tasks.forEach(task => this.renderTask(task));

        // Show empty states if needed
        this.updateEmptyStates();
    }

    // Delete task
    deleteTask(taskId) {
        const task = this.tasks.find(t => t.id === taskId);
        if (!task) return;

        // Add confirmation
        if (confirm('Are you sure you want to delete this task?')) {
            this.tasks = this.tasks.filter(t => t.id !== taskId);
            this.saveTasks();
            this.renderAllTasks();
            this.updateStats();
            this.pulseStats();
        }
    }

    // Drag and Drop handlers
    handleDragStart(e) {
        this.draggedTask = e.target;
        e.target.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
    }

    handleDragEnd(e) {
        e.target.classList.remove('dragging');
        
        // Remove drag-over class from all lists
        document.querySelectorAll('.task-list').forEach(list => {
            list.classList.remove('drag-over');
        });
    }

    handleDragOver(e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        
        const list = e.currentTarget;
        list.classList.add('drag-over');
    }

    handleDragLeave(e) {
        if (e.currentTarget === e.target) {
            e.currentTarget.classList.remove('drag-over');
        }
    }

    handleDrop(e) {
        e.preventDefault();
        
        const list = e.currentTarget;
        list.classList.remove('drag-over');
        
        if (!this.draggedTask) return;

        const taskId = parseInt(this.draggedTask.dataset.taskId);
        const newStatus = list.dataset.status;
        
        // Update task status
        const task = this.tasks.find(t => t.id === taskId);
        if (task && task.status !== newStatus) {
            const oldStatus = task.status;
            task.status = newStatus;
            this.saveTasks();
            
            // Move the element
            list.appendChild(this.draggedTask);
            
            // Update counts
            this.updateColumnCount(oldStatus);
            this.updateColumnCount(newStatus);
            this.updateStats();
            this.pulseStats();
        }
    }

    // Update column task count
    updateColumnCount(status) {
        const count = this.tasks.filter(t => t.status === status).length;
        const countElement = document.getElementById(`${status}Count`);
        if (countElement) {
            countElement.textContent = count;
        }
        
        this.updateEmptyState(status);
    }

    // Update empty state for a column
    updateEmptyState(status) {
        const list = document.getElementById(`${status}List`);
        const taskCards = list.querySelectorAll('.task-card');
        const existingEmpty = list.querySelector('.empty-state');
        
        if (taskCards.length === 0 && !existingEmpty) {
            const emptyState = document.createElement('div');
            emptyState.className = 'empty-state';
            emptyState.innerHTML = `
                <div class="empty-state-icon">📭</div>
                <p class="empty-state-text">No tasks here</p>
            `;
            list.appendChild(emptyState);
        } else if (taskCards.length > 0 && existingEmpty) {
            existingEmpty.remove();
        }
    }

    // Update all empty states
    updateEmptyStates() {
        ['pending', 'progress', 'completed'].forEach(status => {
            this.updateEmptyState(status);
        });
    }

    // Update statistics
    updateStats() {
        const total = this.tasks.length;
        const completed = this.tasks.filter(t => t.status === 'completed').length;
        const pending = this.tasks.filter(t => t.status === 'pending').length;
        const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

        document.getElementById('totalTasks').textContent = total;
        document.getElementById('completedTasks').textContent = completed;
        document.getElementById('pendingTasks').textContent = pending;
        document.getElementById('completionRate').textContent = `${completionRate}%`;
    }

    // Pulse animation for stats
    pulseStats() {
        const statCards = document.querySelectorAll('.stat-card');
        statCards.forEach(card => {
            card.classList.add('pulse');
            setTimeout(() => card.classList.remove('pulse'), 500);
        });
    }

    // Theme management
    toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
    }

    loadTheme() {
        const savedTheme = localStorage.getItem('theme') || 'light';
        document.documentElement.setAttribute('data-theme', savedTheme);
    }

    // Local Storage
    saveTasks() {
        localStorage.setItem('tasks', JSON.stringify(this.tasks));
    }

    loadTasks() {
        const saved = localStorage.getItem('tasks');
        return saved ? JSON.parse(saved) : this.getDefaultTasks();
    }

    // Default demo tasks
    getDefaultTasks() {
        return [
            {
                id: 1,
                title: 'Design new UI for the dashboard',
                priority: 'high',
                status: 'progress',
                createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
            },
            {
                id: 2,
                title: 'Implement REST API endpoints',
                priority: 'medium',
                status: 'pending',
                createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString()
            },
            {
                id: 3,
                title: 'Code review for the authentication module',
                priority: 'low',
                status: 'completed',
                createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
            },
            {
                id: 4,
                title: 'Optimize database queries',
                priority: 'high',
                status: 'pending',
                createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString()
            },
            {
                id: 5,
                title: 'Update API documentation',
                priority: 'medium',
                status: 'progress',
                createdAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString()
            }
        ];
    }

    // Utility functions
    getPriorityLabel(priority) {
        const labels = {
            low: 'Low',
            medium: 'Medium',
            high: 'High'
        };
        return labels[priority] || priority;
    }

    getTimeAgo(date) {
        const seconds = Math.floor((new Date() - date) / 1000);
        
        const intervals = {
            year: 31536000,
            month: 2592000,
            week: 604800,
            day: 86400,
            hour: 3600,
            minute: 60
        };

        for (const [name, secondsInInterval] of Object.entries(intervals)) {
            const interval = Math.floor(seconds / secondsInInterval);
            
            if (interval >= 1) {
                if (name === 'month' && interval > 1) {
                    return `ago ${interval} months`;
                } else if (name === 'day' && interval > 1) {
                    return `ago ${interval} days`;
                } else if (name === 'hour' && interval > 1) {
                    return `ago ${interval} hours`;
                } else if (name === 'minute' && interval > 1) {
                    return `ago ${interval} minutes`;
                }
                return `ago ${interval} ${name}`;
            }
        }
        
        return 'just now';
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Initialize 
let taskManager;

document.addEventListener('DOMContentLoaded', () => {
    taskManager = new TaskManager();
});

// effects on scroll
let lastScrollTop = 0;
window.addEventListener('scroll', () => {
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const header = document.querySelector('.header-content');
    
    if (scrollTop > lastScrollTop && scrollTop > 100) {
        header.style.transform = 'translateY(-100%)';
    } else {
        header.style.transform = 'translateY(0)';
    }
    
    lastScrollTop = scrollTop;
}, false);
