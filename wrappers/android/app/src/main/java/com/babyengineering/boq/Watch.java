// How long a new page has been standing in front without having said "started". Time behind other programs does not count.
// © 2026 Bawar Abbas — B.A.B.Y Engineering. All rights reserved.
package com.babyengineering.boq;

final class Watch {
    private final long most; private boolean on, here; private long had, since;
    Watch(long most) { this.most = most; }
    /** had: what earlier starts of the same page, which he ended himself, have already used. */
    void begin(long now, boolean here, long had) { on = true; this.here = here; this.had = had; since = now; }
    void end() { on = false; }
    boolean on() { return on; }
    void here(long now) { if (!on || here) return; here = true; since = now; }
    void away(long now) { if (!on || !here) return; had = spent(now); here = false; }
    long spent(long now) { return had + (here ? now - since : 0); }
    boolean due(long now) { return on && spent(now) >= most; }
}
