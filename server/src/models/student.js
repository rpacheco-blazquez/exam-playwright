export class Student {
    constructor(id) {
        this.studentId = id;
        this.displayName = "";
        this.connected = true;
        this.lastActivity = new Date().toISOString();
        this.currentUrl = "";
        this.currentDomain = "";
        this.events = [];
        this.ws = null;
    }

    setDisplayName(name) {
        this.displayName = String(name).trim();
    }

    updateActivity() {
        this.lastActivity = new Date().toISOString();
    }

    setUrl(url) {
        this.currentUrl = url;
        try {
            this.currentDomain = new URL(url).hostname;
        } catch {
            this.currentDomain = url;
        }
        this.updateActivity();
    }

    addEvent(event) {
        this.events.push({
            ...event,
            receivedAt: new Date().toISOString(),
        });
        this.updateActivity();

        if (this.events.length > 500) {
            this.events = this.events.slice(-500);
        }
    }

    disconnect() {
        this.connected = false;
        this.ws = null;
    }

    connect(ws) {
        this.connected = true;
        this.ws = ws;
        this.updateActivity();
    }

    toJSON() {
        return {
            studentId: this.studentId,
            displayName: this.displayName || this.studentId,
            connected: this.connected,
            lastActivity: this.lastActivity,
            currentUrl: this.currentUrl,
            currentDomain: this.currentDomain,
            eventCount: this.events.length,
        };
    }
}
