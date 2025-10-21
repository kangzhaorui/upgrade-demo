import java.util.List;

/**
 * Java class generated from d:\\hsay-project\\hsayi-iot-client-electron\\docs\\MaintenanceEventGeneral.json
 * Flat top-level structure matching the example JSON.
 */
public class MaintenanceEventGeneral {
    private String type;
    private String timestamp;
    private List<String> maintenanceEventGeneralData;

    public MaintenanceEventGeneral() {}

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getTimestamp() { return timestamp; }
    public void setTimestamp(String timestamp) { this.timestamp = timestamp; }

    public List<String> getMaintenanceEventGeneralData() { return maintenanceEventGeneralData; }
    public void setMaintenanceEventGeneralData(List<String> maintenanceEventGeneralData) { this.maintenanceEventGeneralData = maintenanceEventGeneralData; }

    @Override
    public String toString() {
        return "MaintenanceEventGeneral{" +
                "type='" + type + '\'' +
                ", timestamp='" + timestamp + '\'' +
                ", maintenanceEventGeneralData=" + maintenanceEventGeneralData +
                '}';
    }
}