package com.babyengineering.boq;

import static org.junit.Assert.*;
import org.junit.Test;

/** The seconds that a new version has for its start count only while the program is in front. */
public class WatchTest {
    @Test public void onlyTimeInFrontCounts() {
        Watch w = new Watch(45_000); assertFalse(w.due(999_999)); assertFalse(w.on());
        w.begin(1_000, true, 0); assertTrue(w.on()); assertFalse(w.due(45_999)); assertTrue(w.due(46_000));
        w.begin(0, true, 0); w.away(20_000); assertFalse(w.due(500_000)); assertEquals(20_000, w.spent(500_000));
        w.here(600_000); assertFalse(w.due(624_999)); assertTrue(w.due(625_000));
    }
    @Test public void timeOfAnEarlierStartGoesOn() { Watch w = new Watch(45_000); w.begin(0, true, 30_000); assertFalse(w.due(14_999)); assertTrue(w.due(15_000)); assertEquals(45_000, w.spent(15_000)); }
    @Test public void startedBehindOtherPrograms() { Watch w = new Watch(45_000); w.begin(0, false, 0); assertFalse(w.due(90_000)); w.here(100_000); w.here(130_000); assertTrue(w.due(145_000)); w.away(145_000); w.away(150_000); assertEquals(45_000, w.spent(160_000)); }
    @Test public void endedIsQuiet() { Watch w = new Watch(45_000); w.begin(0, true, 0); w.end(); assertFalse(w.on()); assertFalse(w.due(90_000)); }
}
