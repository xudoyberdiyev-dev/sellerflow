package uz.sellerflow.marketplace;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import uz.sellerflow.support.FakeTelegram;

import static org.assertj.core.api.Assertions.assertThat;

/** WAF bloki: operatorga maslahatli xabar (proksi bor/yo'q), soatiga ko'pi bilan bir marta. */
class UzumWafAlertTest {

    static UzumService service(String proxyUrl, FakeTelegram tg) {
        UzumClient client = new UzumClient("http://127.0.0.1:9/api", 0, proxyUrl, new ObjectMapper());
        UzumService s = new UzumService(null, null, client, null, null, null, true);
        s.setAlerts(tg, "-100500");
        return s;
    }

    @Test
    void noProxy_alertSaysProxyMissing_andIsRateLimited() {
        FakeTelegram tg = new FakeTelegram();
        UzumService s = service("", tg);
        s.alertWaf("Sotuvchi kalitni ulayotganda");
        s.alertWaf("Qo'lda sinxron paytida"); // bir soat ichida — takror yuborilmaydi
        assertThat(tg.forChat(-100500)).singleElement().satisfies(m -> {
            assertThat(m.text()).contains("Uzum WAF").contains("UZUM_PROXY_URL berilmagan").contains("docs/UZUM_PROXY.md");
            assertThat(m.text()).contains("Sotuvchi kalitni ulayotganda");
        });
    }

    @Test
    void withProxy_alertSaysCheckProxy_andHidesCredentials() {
        FakeTelegram tg = new FakeTelegram();
        UzumService s = service("http://user1:p%40ss@10.0.0.5:8000", tg);
        s.alertWaf("Qo'lda sinxron paytida");
        assertThat(tg.forChat(-100500)).singleElement().satisfies(m -> {
            assertThat(m.text()).contains("UZUM_PROXY_URL berilgan");
            assertThat(m.text()).doesNotContain("user1").doesNotContain("p@ss").doesNotContain("10.0.0.5");
        });
    }

    @Test
    void noAlertChat_noFailure() {
        UzumClient client = new UzumClient("http://127.0.0.1:9/api", 0, "", new ObjectMapper());
        UzumService s = new UzumService(null, null, client, null, null, null, true);
        s.alertWaf("x"); // alerts sozlanmagan — jim o'tadi
    }
}
