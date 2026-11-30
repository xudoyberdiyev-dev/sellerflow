package uz.sellerflow;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class SellerFlowApplicationTest {

    @Test
    void proxyBasicAuthAllowed_butExplicitJvmSettingKept() {
        String key = "jdk.http.auth.tunneling.disabledSchemes";
        String before = System.getProperty(key);
        try {
            System.clearProperty(key);
            SellerFlowApplication.allowProxyBasicAuth();
            assertThat(System.getProperty(key)).isEmpty();

            System.setProperty(key, "Basic");
            SellerFlowApplication.allowProxyBasicAuth();
            assertThat(System.getProperty(key)).isEqualTo("Basic");
        } finally {
            if (before == null) System.clearProperty(key); else System.setProperty(key, before);
        }
    }
}
