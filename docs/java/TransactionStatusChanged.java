/**
 * Java class generated from d:\\hsay-project\\hsayi-iot-client-electron\\docs\\TransactionStatusChanged.json
 * Flat top-level structure matching the example JSON.
 */
public class TransactionStatusChanged {
    private String type;
    private String timestampCreated;
    private String transactionId;
    private String productId;
    private String status;
    private String originator;
    private String scope;

    public TransactionStatusChanged() {}

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getTimestampCreated() { return timestampCreated; }
    public void setTimestampCreated(String timestampCreated) { this.timestampCreated = timestampCreated; }

    public String getTransactionId() { return transactionId; }
    public void setTransactionId(String transactionId) { this.transactionId = transactionId; }

    public String getProductId() { return productId; }
    public void setProductId(String productId) { this.productId = productId; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getOriginator() { return originator; }
    public void setOriginator(String originator) { this.originator = originator; }

    public String getScope() { return scope; }
    public void setScope(String scope) { this.scope = scope; }

    @Override
    public String toString() {
        return "TransactionStatusChanged{" +
                "type='" + type + '\'' +
                ", timestampCreated='" + timestampCreated + '\'' +
                ", transactionId='" + transactionId + '\'' +
                ", productId='" + productId + '\'' +
                ", status='" + status + '\'' +
                ", originator='" + originator + '\'' +
                ", scope='" + scope + '\'' +
                '}';
    }
}