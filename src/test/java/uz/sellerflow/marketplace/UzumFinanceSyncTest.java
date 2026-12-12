package uz.sellerflow.marketplace;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

class UzumFinanceSyncTest {

    @Test
    void classify_byCode_cyrillicLatin_thenByName() {
        assertThat(UzumFinanceSync.classify("С000003", null)).isEqualTo("STORAGE");   // Kiril С
        assertThat(UzumFinanceSync.classify("C000004", null)).isEqualTo("RETURN_STORAGE");
        assertThat(UzumFinanceSync.classify("У000119", null)).isEqualTo("ADS");       // Kiril У
        assertThat(UzumFinanceSync.classify("FBS004", null)).isEqualTo("FINE");
        assertThat(UzumFinanceSync.classify("BALANCE_CORRECTION", null)).isEqualTo("TRANSFER");
        assertThat(UzumFinanceSync.classify("NEW1", "Штраф за опоздание")).isEqualTo("FINE");
        assertThat(UzumFinanceSync.classify(null, "Хранение возврата")).isEqualTo("RETURN_STORAGE");
        assertThat(UzumFinanceSync.classify("X", "Nimadir")).isEqualTo("OTHER");
    }

    @Test
    void instant_parsesMillisSecondsIsoAndLocal() throws Exception {
        var m = new ObjectMapper();
        assertThat(UzumFinanceSync.instant(m.readTree("{\"date\":1743465600000}"), "date")).isEqualTo(Instant.ofEpochMilli(1743465600000L));
        assertThat(UzumFinanceSync.instant(m.readTree("{\"date\":1743465600}"), "date")).isEqualTo(Instant.ofEpochSecond(1743465600L));
        assertThat(UzumFinanceSync.instant(m.readTree("{\"date\":\"2026-11-01T10:00:00Z\"}"), "date")).isEqualTo(Instant.parse("2026-11-01T10:00:00Z"));
        assertThat(UzumFinanceSync.instant(m.readTree("{\"x\":\"2026-11-01T15:00:00\"}"), "date", "x")).isEqualTo(Instant.parse("2026-11-01T10:00:00Z"));
        assertThat(UzumFinanceSync.instant(m.readTree("{\"date\":\"bad\"}"), "date")).isNull();
    }

    @Test
    void isDeep_firstSync_neverDeep_orMonthOld() {
        Instant now = Instant.parse("2026-12-12T00:00:00Z");
        Timestamp recent = Timestamp.from(now.minus(Duration.ofDays(1)));
        assertThat(UzumFinanceSync.isDeep(null, null, now)).isTrue();                     // birinchi sinxron
        assertThat(UzumFinanceSync.isDeep(recent, null, now)).isTrue();                   // chuqur o'qish bo'lmagan
        assertThat(UzumFinanceSync.isDeep(recent, recent, now)).isFalse();                // yaqinda bo'lgan — 35 kun
        assertThat(UzumFinanceSync.isDeep(recent, Timestamp.from(now.minus(Duration.ofDays(29))), now)).isFalse();
        assertThat(UzumFinanceSync.isDeep(recent, Timestamp.from(now.minus(Duration.ofDays(30))), now)).isTrue();
    }
}
