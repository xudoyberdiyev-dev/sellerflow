package uz.sellerflow.telegram;

import com.zaxxer.hikari.HikariDataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.jdbc.DataSourceProperties;
import uz.sellerflow.support.IntegrationTest;

import javax.sql.DataSource;
import java.sql.SQLException;

import static org.assertj.core.api.Assertions.assertThat;

/** LOW: ikkinchi nusxa polling lock'ni ola olmaydi; birinchisi bo'shatgach oladi. */
class PollingLockIT extends IntegrationTest {

    @Autowired DataSourceProperties dataSourceProperties;
    @Autowired DataSource dataSource;

    @Test
    void onlyOneInstanceHoldsTheLock() {
        PollingLock a = new PollingLock(dataSourceProperties);
        PollingLock b = new PollingLock(dataSourceProperties);
        try {
            assertThat(a.ensureHeld()).isTrue();
            assertThat(a.ensureHeld()).isTrue();   // qayta chaqirish — o'sha lock
            assertThat(b.ensureHeld()).isFalse();  // ikkinchi «nusxa»
            a.close();
            assertThat(b.ensureHeld()).isTrue();
        } finally {
            a.close();
            b.close();
        }
    }

    /** Lock ulanishi Hikari pool'idan joy olmaydi (aks holda «connection leak» ogohlantirishi va bitta kam ulanish). */
    @Test
    void lockConnectionDoesNotComeFromThePool() throws SQLException {
        HikariDataSource hikari = dataSource.unwrap(HikariDataSource.class);
        int activeBefore = hikari.getHikariPoolMXBean().getActiveConnections();
        PollingLock a = new PollingLock(dataSourceProperties);
        try {
            assertThat(a.ensureHeld()).isTrue();
            assertThat(hikari.getHikariPoolMXBean().getActiveConnections()).isEqualTo(activeBefore);
        } finally {
            a.close();
        }
    }

    /** Ulanib bo'lmasa — xato tashlamaydi, false qaytaradi (poller keyinroq qayta urinadi). */
    @Test
    void connectionFailure_returnsFalse() {
        PollingLock broken = new PollingLock(() -> { throw new SQLException("down"); });
        assertThat(broken.ensureHeld()).isFalse();
        broken.close();
    }
}
