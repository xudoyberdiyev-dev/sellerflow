package uz.sellerflow.marketplace;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** UZUM_PROXY_URL: Uzum so'rovlari proksi orqali, proksi login/paroli faqat proksiga beriladi. */
class UzumClientProxyTest {

    HttpServer proxy;
    final List<String> seen = new CopyOnWriteArrayList<>();

    @BeforeEach
    void start() throws Exception {
        proxy = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        proxy.createContext("/", ex -> {
            String pa = ex.getRequestHeaders().getFirst("Proxy-Authorization");
            seen.add(ex.getRequestURI() + " | proxyAuth=" + pa + " | auth=" + ex.getRequestHeaders().getFirst("Authorization"));
            String expected = "Basic " + Base64.getEncoder().encodeToString("sf:p@ss:w0rd".getBytes(StandardCharsets.UTF_8));
            if (!expected.equals(pa)) {
                ex.getResponseHeaders().add("Proxy-Authenticate", "Basic realm=\"uz\"");
                ex.sendResponseHeaders(407, -1);
                ex.close();
                return;
            }
            byte[] b = "[{\"id\":7,\"name\":\"Do'kon\"}]".getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(200, b.length);
            ex.getResponseBody().write(b);
            ex.close();
        });
        proxy.start();
    }

    @AfterEach
    void stop() { proxy.stop(0); }

    @Test
    void requestsGoThroughAuthenticatedProxy() {
        String proxyUrl = "http://sf:p%40ss%3Aw0rd@127.0.0.1:" + proxy.getAddress().getPort();
        // uzum.invalid — DNS'da yo'q: javob faqat proksi orqali kelishi mumkin
        UzumClient c = new UzumClient("http://uzum.invalid/api/seller-openapi", 0, proxyUrl, new ObjectMapper());

        assertThat(c.shops("tok_abc")).singleElement().satisfies(s -> assertThat(s.id()).isEqualTo(7L));
        assertThat(seen).last().satisfies(l -> {
            assertThat(l).startsWith("http://uzum.invalid/api/seller-openapi/v1/shops");
            assertThat(l).contains("auth=tok_abc");
        });
    }

    @Test
    void invalidProxyUrl_failsFastWithoutEchoingSecret() {
        assertThatThrownBy(() -> new UzumClient("http://x", 0, "socks5://u:secretpw@h:1", new ObjectMapper()))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageNotContaining("secretpw");
        assertThatThrownBy(() -> new UzumClient("http://x", 0, "http://u:secretpw@hostonly", new ObjectMapper()))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageNotContaining("secretpw");
    }
}
