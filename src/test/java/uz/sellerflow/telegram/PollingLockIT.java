package uz.sellerflow.telegram;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.jdbc.DataSourceProperties;
import uz.sellerflow.support.IntegrationTest;

import static org.assertj.core.api.Assertions.assertThat;

/** LOW: ikkinchi nusxa polling lock'ni ola olmaydi; birinchisi bo'shatgach oladi. Lock Hikari pool'idan tashqarida. */
class PollingLockIT extends IntegrationTest {

    private static final String LOCK_HOLDERS = """
            select count(*) from pg_locks l join pg_stat_activity a on a.pid = l.pid
            where l.locktype = 'advisory' and l.granted and a.datname = current_database()
              and a.application_name = 'sellerflow-polling-lock'""";

    @Autowired DataSourceProperties dataSourceProperties;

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

    @Test
    void lockIsHeldOnDedicatedConnectionOutsideThePool() {
        PollingLock a = new PollingLock(dataSourceProperties);
        try {
            assertThat(a.ensureHeld()).isTrue();
            // Lock egasi — pool ulanishi emas, alohida ApplicationName'li drayver ulanishi
            assertThat(jdbc.queryForObject(LOCK_HOLDERS, Long.class)).isEqualTo(1L);
            a.close();
            assertThat(jdbc.queryForObject(LOCK_HOLDERS, Long.class)).isZero();
        } finally {
            a.close();
        }
    }

    @Test
    void reacquiresAfterConnectionDrops() {
        PollingLock a = new PollingLock(dataSourceProperties);
        PollingLock b = new PollingLock(dataSourceProperties);
        try {
            assertThat(a.ensureHeld()).isTrue();
            jdbc.queryForList("select pg_terminate_backend(pid) from pg_stat_activity "
                    + "where application_name = 'sellerflow-polling-lock' and datname = current_database()");
            awaitNoLockHolder(); // pg_terminate_backend asinxron — backend chiqib, lock bo'shashini kutamiz
            assertThat(a.ensureHeld()).isTrue();   // ulanish uzildi — yangisini ochib, lock'ni qayta oldi
            assertThat(b.ensureHeld()).isFalse();
            assertThat(jdbc.queryForObject(LOCK_HOLDERS, Long.class)).isEqualTo(1L);
        } finally {
            a.close();
            b.close();
        }
    }

    private void awaitNoLockHolder() {
        long deadline = System.currentTimeMillis() + 5_000;
        while (jdbc.queryForObject(LOCK_HOLDERS, Long.class) > 0) {
            if (System.currentTimeMillis() > deadline) throw new AssertionError("advisory lock was not released");
            try { Thread.sleep(50); } catch (InterruptedException e) { Thread.currentThread().interrupt(); return; }
        }
    }
}
