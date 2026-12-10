package io.github.xclear0.maxfieldoverlay;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class SharedPlanImportTest {
    @Test
    public void acceptsTxtAndCsvFileNames() {
        assertTrue(SharedPlanImport.isPlanFileName("agent_assignments.txt", false));
        assertTrue(SharedPlanImport.isPlanFileName("agent_assignments.csv", false));
        assertTrue(SharedPlanImport.isPlanFileName("规划.CSV", false));
    }

    @Test
    public void rejectsMissingAndUnsupportedExtensions() {
        assertFalse(SharedPlanImport.isPlanFileName(null, false));
        assertFalse(SharedPlanImport.isPlanFileName("", false));
        assertFalse(SharedPlanImport.isPlanFileName("agent_assignments", false));
        assertFalse(SharedPlanImport.isPlanFileName("agent_assignments.txt.pdf", false));
        assertFalse(SharedPlanImport.isPlanFileName("agent_assignments.csv.zip", false));
    }

    @Test
    public void openWithOnlyAcceptsTxtFiles() {
        assertTrue(SharedPlanImport.isPlanFileName("agent_assignments.txt", true));
        assertTrue(SharedPlanImport.isPlanFileName("规划.TXT", true));
        assertFalse(SharedPlanImport.isPlanFileName("agent_assignments.csv", true));
    }
}
