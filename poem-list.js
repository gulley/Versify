// Versify - Poem List Module
class PoemList {
    constructor() {
        this.poems = [];
        this.filteredPoems = [];
        this.currentSort = StorageService.getSetting('sortPreference', 'alpha-asc');
        this.currentView = StorageService.getSetting('viewPreference', 'grid');
        this.searchTerm = '';
        this.initializeElements();
        this.restoreSortPreference();
        this.applyView(this.currentView);
        this.bindEvents();
        this.loadPoems();
    }

    initializeElements() {
        this.poemsGrid = document.getElementById('poems-grid');
        this.poemsContainer = document.getElementById('poems-container');
        this.emptyState = document.getElementById('empty-state');
        this.poemCount = document.getElementById('poem-count');
        this.searchInput = document.getElementById('search-input');
        this.clearSearchBtn = document.getElementById('clear-search');
        this.sortSelect = document.getElementById('sort-select');
        this.loadingIndicator = document.getElementById('loading-indicator');
        this.errorMessage = document.getElementById('error-message');
        this.viewToggleBtns = document.querySelectorAll('.view-toggle-btn');
    }

    restoreSortPreference() {
        // Set the dropdown to match the saved preference
        this.sortSelect.value = this.currentSort;
    }

    applyView(view) {
        this.currentView = view === 'list' ? 'list' : 'grid';
        this.poemsGrid.classList.toggle('list-view', this.currentView === 'list');
        this.viewToggleBtns.forEach(btn => {
            const isActive = btn.dataset.view === this.currentView;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-pressed', isActive);
        });
    }

    bindEvents() {
        // Search input
        this.searchInput.addEventListener('input', (e) => {
            this.handleSearch(e.target.value);
        });

        // ESC key to clear search when search box has focus
        this.searchInput.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                this.clearSearch();
                this.searchInput.blur();
            }
        });

        // Clear search button
        this.clearSearchBtn.addEventListener('click', () => {
            this.clearSearch();
        });

        // Sort dropdown
        this.sortSelect.addEventListener('change', (e) => {
            this.currentSort = e.target.value;
            StorageService.setSetting('sortPreference', this.currentSort);
            this.filterAndRenderPoems();
        });

        // Grid/List view toggle
        this.viewToggleBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                this.applyView(btn.dataset.view);
                StorageService.setSetting('viewPreference', this.currentView);
            });
        });

        // Ctrl+F or Cmd+F to focus search
        document.addEventListener('keydown', (event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === 'f') {
                event.preventDefault();
                this.searchInput.focus();
                this.searchInput.select();
            }

            // Forward slash (/) to focus search (if not in an input field)
            if (event.key === '/') {
                // Check if we're already in an input, textarea, or contenteditable element
                const activeElement = document.activeElement;
                const isInInputField = activeElement && (
                    activeElement.tagName === 'INPUT' ||
                    activeElement.tagName === 'TEXTAREA' ||
                    activeElement.tagName === 'SELECT' ||
                    activeElement.isContentEditable
                );

                // Only focus search if we're not in an input field
                if (!isInInputField) {
                    event.preventDefault();
                    this.searchInput.focus();
                    this.searchInput.select();
                }
            }
        });
    }

    async loadPoems() {
        this.showLoading();
        try {
            // list.json holds each poem's metadata (see scripts/update-poem-list.js)
            const response = await fetch('poems/list.json');
            if (!response.ok) {
                throw new Error(`${response.status} ${response.statusText}`);
            }
            const poems = await response.json();

            this.poems = poems.map(poem => ({
                ...poem,
                lastPracticed: StorageService.getLastPracticed(poem.filename)
            }));

            this.filterAndRenderPoems();
        } catch (error) {
            console.error('Error loading poems:', error);
            this.showError('Error loading poems. Please try again.');
        }
    }

    handleSearch(searchTerm) {
        this.searchTerm = searchTerm.trim().toLowerCase();

        // Show/hide clear button
        if (this.searchTerm) {
            this.clearSearchBtn.classList.remove('hidden');
        } else {
            this.clearSearchBtn.classList.add('hidden');
        }

        this.filterAndRenderPoems();
    }

    clearSearch() {
        this.searchInput.value = '';
        this.handleSearch('');
    }

    filterAndRenderPoems() {
        let filtered = [...this.poems];

        // Apply search filter
        if (this.searchTerm) {
            filtered = filtered.filter(poem => {
                const titleMatch = poem.title.toLowerCase().includes(this.searchTerm);
                const authorMatch = poem.author.toLowerCase().includes(this.searchTerm);
                const previewMatch = poem.preview.toLowerCase().includes(this.searchTerm);
                return titleMatch || authorMatch || previewMatch;
            });
        }

        // Apply sorting
        filtered = this.sortPoems(filtered, this.currentSort);

        this.filteredPoems = filtered;
        this.renderPoems(filtered);
    }

    sortPoems(poems, sortType) {
        const sorted = [...poems];

        switch (sortType) {
            case 'alpha-asc':
                sorted.sort((a, b) => a.title.localeCompare(b.title));
                break;

            case 'alpha-desc':
                sorted.sort((a, b) => b.title.localeCompare(a.title));
                break;

            case 'author-asc':
                sorted.sort((a, b) => this.compareByAuthor(a, b, 1));
                break;

            case 'author-desc':
                sorted.sort((a, b) => this.compareByAuthor(a, b, -1));
                break;

            case 'length-asc':
                sorted.sort((a, b) => a.lineCount - b.lineCount);
                break;

            case 'length-desc':
                sorted.sort((a, b) => b.lineCount - a.lineCount);
                break;

            case 'recent':
                sorted.sort((a, b) => {
                    const timeA = a.lastPracticed || 0;
                    const timeB = b.lastPracticed || 0;
                    return timeB - timeA;
                });
                break;

            case 'random':
                // Fisher-Yates shuffle algorithm
                for (let i = sorted.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
                }
                break;

            default:
                sorted.sort((a, b) => a.title.localeCompare(b.title));
        }

        return sorted;
    }

    renderPoems(poems) {
        this.hideLoading();

        if (!poems || poems.length === 0) {
            this.showEmptyState();
            return;
        }

        this.hideEmptyState();

        // Update poem count
        const totalCount = this.poems.length;
        const displayCount = poems.length;

        if (this.searchTerm && displayCount !== totalCount) {
            this.poemCount.textContent = `Showing ${displayCount} of ${totalCount} poems`;
        } else {
            this.poemCount.textContent = `${displayCount} poem${displayCount !== 1 ? 's' : ''}`;
        }

        // Cards are plain links, so middle-click and "open in new tab" work
        this.poemsGrid.innerHTML = poems.map(poem => this.createPoemCard(poem)).join('');
    }

    createPoemCard(poem) {
        const href = `practice.html?poem=${encodeURIComponent(poem.filename)}`;

        return `
            <a class="poem-card" href="${escapeHtml(href)}">
                <div class="poem-info">
                    <h3 class="poem-title">${escapeHtml(poem.title)}</h3>
                    <p class="poem-author">${escapeHtml(poem.author)}</p>
                    <p class="poem-preview">${escapeHtml(poem.preview)}</p>
                    <div class="poem-metadata">
                        <span class="metadata-badge">${poem.lineCount} lines</span>
                    </div>
                </div>
            </a>
        `;
    }

    compareByAuthor(a, b, direction) {
        // Sort by last name; sources that aren't a "by ..." author
        // (e.g. "King James Version") go after all named authors
        const lastNameA = this.getLastName(a.author);
        const lastNameB = this.getLastName(b.author);

        if (lastNameA === null || lastNameB === null) {
            if (lastNameA !== lastNameB) {
                return lastNameA === null ? 1 : -1;
            }
            return a.author.localeCompare(b.author) || a.title.localeCompare(b.title);
        }

        return direction * lastNameA.localeCompare(lastNameB) || a.title.localeCompare(b.title);
    }

    getLastName(author) {
        // Extract last name from "by First Last" attributions
        // Returns null for attributions that don't name an author
        const match = author.trim().match(/^by\s+(.+)$/i);
        if (!match) {
            return null;
        }

        // Split by spaces and get the last word
        const parts = match[1].trim().split(/\s+/);
        return parts[parts.length - 1].toLowerCase();
    }

    showLoading() {
        this.loadingIndicator.classList.remove('hidden');
        this.poemsContainer.classList.add('hidden');
        this.emptyState.classList.add('hidden');
    }

    hideLoading() {
        this.loadingIndicator.classList.add('hidden');
        this.poemsContainer.classList.remove('hidden');
    }

    showEmptyState() {
        this.hideLoading();
        this.poemsContainer.classList.add('hidden');
        this.emptyState.classList.remove('hidden');
    }

    hideEmptyState() {
        this.emptyState.classList.add('hidden');
    }

    showError(message) {
        this.hideLoading();
        const errorElement = this.errorMessage.querySelector('p');
        if (errorElement) {
            errorElement.textContent = message;
        }
        this.errorMessage.classList.remove('hidden');
        setTimeout(() => {
            this.errorMessage.classList.add('hidden');
        }, 5000);
    }
}

// Initialize poem list when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new PoemList();
});
