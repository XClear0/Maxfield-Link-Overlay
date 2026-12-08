package io.github.xclear0.maxfieldoverlay;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class SharedPlanImportTest {
    @Test
    public void acceptsTxtAndCsvFileNames() {
        assertTrue(SharedPlanImport.isPlanFileName("agent_assignments.txt"));
        assertTrue(SharedPlanImport.isPlanFileName("agent_assignments.csv"));
        assertTrue(SharedPlanImport.isPlanFileName("规划.CSV"));
    }

    @Test
    public void rejectsMissingAndUnsupportedExtensions() {
        assertFalse(SharedPlanImport.isPlanFileName(null));
        assertFalse(SharedPlanImport.isPlanFileName(""));
        assertFalse(SharedPlanImport.isPlanFileName("agent_assignments"));
        assertFalse(SharedPlanImport.isPlanFileName("agent_assignments.txt.pdf"));
        assertFalse(SharedPlanImport.isPlanFileName("agent_assignments.csv.zip"));
    }
}
