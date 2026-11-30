package uz.sellerflow;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@ConfigurationPropertiesScan
@EnableScheduling
@EnableJpaRepositories(considerNestedRepositories = true)
public class SellerFlowApplication {
    public static void main(String[] args) {
        allowProxyBasicAuth();
        SpringApplication.run(SellerFlowApplication.class, args);
    }

    /**
     * JDK HTTPS proksi tunnelida (CONNECT) Basic auth'ni sukut bo'yicha o'chirib qo'ygan. Uzum proksisi
     * (UZUM_PROXY_URL) login/parol bilan ishlashi uchun bu cheklov olinadi. HttpClient klasslari yuklanishidan
     * oldin o'rnatilishi shart; JVM argumenti bilan aniq berilgan bo'lsa — o'zgartirilmaydi.
     */
    static void allowProxyBasicAuth() {
        if (System.getProperty("jdk.http.auth.tunneling.disabledSchemes") == null) {
            System.setProperty("jdk.http.auth.tunneling.disabledSchemes", "");
        }
    }
}
