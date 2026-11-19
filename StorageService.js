/**
 * StorageService - Centralized localStorage operations
 *
 * All keys get the `versify_` prefix. Every call fails quietly (returning
 * null or false) when localStorage is unavailable, e.g. in a private window
 * or with site data blocked.
 */
class StorageService {
    static KEY_PREFIX = 'versify_';

    static KEYS = {
        PRACTICED: 'practiced',
        SETTINGS: 'settings'
    };

    /**
     * Build a full storage key with prefix, e.g. versify_practiced_Ozymandias.txt
     * @param {string} key - The key identifier
     * @param {string} [id] - Optional ID to append to key
     * @returns {string}
     */
    static buildKey(key, id = null) {
        return id ? `${this.KEY_PREFIX}${key}_${id}` : `${this.KEY_PREFIX}${key}`;
    }

    /**
     * @param {string} key
     * @param {string} [id]
     * @returns {string|null} The stored value, or null if missing or unavailable
     */
    static get(key, id = null) {
        try {
            return localStorage.getItem(this.buildKey(key, id));
        } catch (error) {
            console.warn(`Could not read ${key} from localStorage:`, error.message);
            return null;
        }
    }

    /**
     * @param {string} key
     * @param {string} value
     * @param {string} [id]
     * @returns {boolean} True if the value was stored
     */
    static set(key, value, id = null) {
        try {
            localStorage.setItem(this.buildKey(key, id), value);
            return true;
        } catch (error) {
            console.warn(`Could not write ${key} to localStorage:`, error.message);
            return false;
        }
    }

    /**
     * @param {string} filename - The poem filename
     * @returns {number|null} Timestamp in milliseconds, or null
     */
    static getLastPracticed(filename) {
        const timestamp = parseInt(this.get(this.KEYS.PRACTICED, filename), 10);
        return isNaN(timestamp) ? null : timestamp;
    }

    /**
     * @param {string} filename - The poem filename
     * @param {number} [timestamp] - Milliseconds; defaults to now
     * @returns {boolean} True if stored
     */
    static setLastPracticed(filename, timestamp = Date.now()) {
        return this.set(this.KEYS.PRACTICED, String(timestamp), filename);
    }

    /**
     * @param {string} settingName
     * @param {*} defaultValue - Returned when the setting isn't stored
     * @returns {*}
     */
    static getSetting(settingName, defaultValue = null) {
        const value = this.get(this.KEYS.SETTINGS, settingName);
        return value !== null ? value : defaultValue;
    }

    /**
     * @param {string} settingName
     * @param {string} value
     * @returns {boolean} True if stored
     */
    static setSetting(settingName, value) {
        return this.set(this.KEYS.SETTINGS, value, settingName);
    }
}
