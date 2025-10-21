import java.util.List;

/**
 * Java class generated from d:\\hsay-project\\hsayi-iot-client-electron\\docs\\StatusChanged.json
 * Structure follows the flat top-level JSON (no nested payload),
 * with fields matching the example provided.
 */
public class StatusChanged {
    /** Message type, fixed to "StatusChanged" in this example */
    private String type;

    /** Device status, e.g., "Ready" */
    private String status;

    /** Active error codes */
    private List<Integer> activeErrors;

    /** Outlets rinsing states */
    private OutletsRinsing outletsRinsing;

    /** Resource state summary */
    private ResourceState resourceState;

    /** Locked resources state */
    private ResourcesLocked resourcesLocked;

    public StatusChanged() {}

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public List<Integer> getActiveErrors() { return activeErrors; }
    public void setActiveErrors(List<Integer> activeErrors) { this.activeErrors = activeErrors; }

    public OutletsRinsing getOutletsRinsing() { return outletsRinsing; }
    public void setOutletsRinsing(OutletsRinsing outletsRinsing) { this.outletsRinsing = outletsRinsing; }

    public ResourceState getResourceState() { return resourceState; }
    public void setResourceState(ResourceState resourceState) { this.resourceState = resourceState; }

    public ResourcesLocked getResourcesLocked() { return resourcesLocked; }
    public void setResourcesLocked(ResourcesLocked resourcesLocked) { this.resourcesLocked = resourcesLocked; }

    @Override
    public String toString() {
        return "StatusChanged{" +
                "type='" + type + '\'' +
                ", status='" + status + '\'' +
                ", activeErrors=" + activeErrors +
                ", outletsRinsing=" + outletsRinsing +
                ", resourceState=" + resourceState +
                ", resourcesLocked=" + resourcesLocked +
                '}';
    }

    /**
     * OutletsRinsing - rinsing states for multiple outlets
     */
    public static class OutletsRinsing {
        private boolean coffee;
        private boolean coldMedia;
        private boolean instant;
        private boolean media;
        private boolean milk;
        private boolean steam;

        public OutletsRinsing() {}

        public boolean isCoffee() { return coffee; }
        public void setCoffee(boolean coffee) { this.coffee = coffee; }

        public boolean isColdMedia() { return coldMedia; }
        public void setColdMedia(boolean coldMedia) { this.coldMedia = coldMedia; }

        public boolean isInstant() { return instant; }
        public void setInstant(boolean instant) { this.instant = instant; }

        public boolean isMedia() { return media; }
        public void setMedia(boolean media) { this.media = media; }

        public boolean isMilk() { return milk; }
        public void setMilk(boolean milk) { this.milk = milk; }

        public boolean isSteam() { return steam; }
        public void setSteam(boolean steam) { this.steam = steam; }

        @Override
        public String toString() {
            return "OutletsRinsing{" +
                    "coffee=" + coffee +
                    ", coldMedia=" + coldMedia +
                    ", instant=" + instant +
                    ", media=" + media +
                    ", milk=" + milk +
                    ", steam=" + steam +
                    '}';
        }
    }

    /**
     * ResourceState - selected resource state fields as per example JSON
     */
    public static class ResourceState {
        private String containerCoffeeGrounds;
        private String grinderPos1;
        private String grinderPos2;
        private String insertionFlap;

        public ResourceState() {}

        public String getContainerCoffeeGrounds() { return containerCoffeeGrounds; }
        public void setContainerCoffeeGrounds(String containerCoffeeGrounds) { this.containerCoffeeGrounds = containerCoffeeGrounds; }

        public String getGrinderPos1() { return grinderPos1; }
        public void setGrinderPos1(String grinderPos1) { this.grinderPos1 = grinderPos1; }

        public String getGrinderPos2() { return grinderPos2; }
        public void setGrinderPos2(String grinderPos2) { this.grinderPos2 = grinderPos2; }

        public String getInsertionFlap() { return insertionFlap; }
        public void setInsertionFlap(String insertionFlap) { this.insertionFlap = insertionFlap; }

        @Override
        public String toString() {
            return "ResourceState{" +
                    "containerCoffeeGrounds='" + containerCoffeeGrounds + '\'' +
                    ", grinderPos1='" + grinderPos1 + '\'' +
                    ", grinderPos2='" + grinderPos2 + '\'' +
                    ", insertionFlap='" + insertionFlap + '\'' +
                    '}';
        }
    }

    /**
     * ResourcesLocked - selected locked resources as per example JSON
     */
    public static class ResourcesLocked {
        private boolean coffee;
        private boolean container1;
        private boolean container2;
        private boolean containerCoffeeGround;
        private boolean door;
        private boolean steam;
        private boolean water;

        public ResourcesLocked() {}

        public boolean isCoffee() { return coffee; }
        public void setCoffee(boolean coffee) { this.coffee = coffee; }

        public boolean isContainer1() { return container1; }
        public void setContainer1(boolean container1) { this.container1 = container1; }

        public boolean isContainer2() { return container2; }
        public void setContainer2(boolean container2) { this.container2 = container2; }

        public boolean isContainerCoffeeGround() { return containerCoffeeGround; }
        public void setContainerCoffeeGround(boolean containerCoffeeGround) { this.containerCoffeeGround = containerCoffeeGround; }

        public boolean isDoor() { return door; }
        public void setDoor(boolean door) { this.door = door; }

        public boolean isSteam() { return steam; }
        public void setSteam(boolean steam) { this.steam = steam; }

        public boolean isWater() { return water; }
        public void setWater(boolean water) { this.water = water; }

        @Override
        public String toString() {
            return "ResourcesLocked{" +
                    "coffee=" + coffee +
                    ", container1=" + container1 +
                    ", container2=" + container2 +
                    ", containerCoffeeGround=" + containerCoffeeGround +
                    ", door=" + door +
                    ", steam=" + steam +
                    ", water=" + water +
                    '}';
        }
    }
}